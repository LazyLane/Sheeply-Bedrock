import { system, world, WeatherType } from "@minecraft/server";
import { ModalFormData } from "@minecraft/server-ui";

const DISABLED = {
  waterSplash: "sheeply:disable_water_splash",
  waterMovement: "sheeply:disable_water_movement",
  rainSplash: "sheeply:disable_rain_splash"
};
const TICK_INTERVAL = 5;
const RAIN_SAMPLE_INTERVAL = 20;
const states = new Map();
let raining = false;
let ticks = 0;

function enabled(player, setting) {
  return !player.hasTag(DISABLED[setting]);
}

function toggleTag(player, tag, isEnabled) {
  if (isEnabled) {
    if (player.hasTag(tag)) player.removeTag(tag);
  } else if (!player.hasTag(tag)) {
    player.addTag(tag);
  }
}

async function showSettings(player) {
  const form = new ModalFormData()
    .title("Sheeply Settings")
    .toggle("Water-entry splashes", enabled(player, "waterSplash"))
    .toggle("Underwater movement bubbles", enabled(player, "waterMovement"))
    .toggle("Rain splashes", enabled(player, "rainSplash"));

  try {
    const response = await form.show(player);
    if (response.canceled || !Array.isArray(response.formValues)) return;
    const [waterSplash, waterMovement, rainSplash] = response.formValues;
    toggleTag(player, DISABLED.waterSplash, waterSplash === true);
    toggleTag(player, DISABLED.waterMovement, waterMovement === true);
    toggleTag(player, DISABLED.rainSplash, rainSplash === true);
    player.sendMessage("§aSheeply settings saved.");
  } catch (error) {
    console.warn(`Sheeply settings form failed: ${error}`);
    player.sendMessage("§cSheeply could not open or save its settings form.");
  }
}

world.afterEvents.scriptEventReceive.subscribe((event) => {
  if (event.id !== "sheeply:settings") return;
  const player = event.sourceEntity;
  if (!player || player.typeId !== "minecraft:player") {
    console.warn("Sheeply settings must be opened by a player.");
    return;
  }
  void showSettings(player);
});

world.afterEvents.weatherChange.subscribe((event) => {
  raining = event.newWeather === WeatherType.Rain || event.newWeather === WeatherType.Thunder;
});

world.afterEvents.playerLeave.subscribe((event) => {
  states.delete(event.playerId);
});

system.runInterval(() => {
  ticks += TICK_INTERVAL;
  for (const player of world.getPlayers()) {
    const location = player.location;
    const wet = player.isInWater;
    const previous = states.get(player.id);
    const sameDimension = previous && previous.dimensionId === player.dimension.id;

    if (wet && !previous?.inWater && enabled(player, "waterSplash")) {
      player.dimension.spawnParticle("minecraft:water_splash_particle", {
        x: location.x,
        y: location.y + 0.25,
        z: location.z
      });
    }

    if (wet && enabled(player, "waterMovement") && sameDimension) {
      const dx = location.x - previous.x;
      const dy = location.y - previous.y;
      const dz = location.z - previous.z;
      if (dx * dx + dy * dy + dz * dz > 0.0025) {
        player.dimension.spawnParticle("minecraft:basic_bubble_particle", {
          x: location.x,
          y: location.y - 0.45,
          z: location.z
        });
      }
    }

    states.set(player.id, {
      x: location.x,
      y: location.y,
      z: location.z,
      inWater: wet,
      dimensionId: player.dimension.id
    });

    if (ticks % RAIN_SAMPLE_INTERVAL === 0 && raining && enabled(player, "rainSplash")) {
      const x = Math.floor(location.x + (Math.random() * 6 - 3));
      const z = Math.floor(location.z + (Math.random() * 6 - 3));
      const y = Math.floor(location.y) - 1;
      const floor = player.dimension.getBlock({ x, y, z });
      if (floor && !floor.isAir && !floor.isLiquid) {
        player.dimension.spawnParticle("minecraft:water_splash_particle", {
          x: x + 0.5,
          y: y + 1.02,
          z: z + 0.5
        });
      }
    }
  }
}, TICK_INTERVAL);
