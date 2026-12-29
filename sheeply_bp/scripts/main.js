import { system, world, WeatherType } from "@minecraft/server";
import { ModalFormData } from "@minecraft/server-ui";

const DISABLED = {
  waterSplash: "sheeply:disable_water_splash",
  waterMovement: "sheeply:disable_water_movement",
  rainSplash: "sheeply:disable_rain_splash",
  wetGround: "sheeply:disable_wet_ground",
  sunRays: "sheeply:disable_sun_rays",
  breathing: "sheeply:disable_breathing",
  caustics: "sheeply:disable_caustics"
};
const states = new Map();
let raining = false;
let ticks = 0;

function numberSetting(player, key, fallback, min, max) {
  const value = player.getDynamicProperty(`sheeply.${key}`);
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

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
    .toggle("Custom rain splashes", enabled(player, "rainSplash"))
    .toggle("Wet-ground shimmer", enabled(player, "wetGround"))
    .toggle("Soft sun rays", enabled(player, "sunRays"))
    .toggle("Breathing motes", enabled(player, "breathing"))
    .toggle("Underwater caustics", enabled(player, "caustics"))
    .slider("Effect density", 1, 5, { valueStep: 1, defaultValue: numberSetting(player, "density", 3, 1, 5) })
    .slider("Wet-ground strength", 1, 5, { valueStep: 1, defaultValue: numberSetting(player, "wetGroundStrength", 3, 1, 5) })
    .slider("Sun-ray strength", 1, 5, { valueStep: 1, defaultValue: numberSetting(player, "sunRayStrength", 3, 1, 5) })
    .slider("Wetting time (seconds)", 5, 120, { valueStep: 5, defaultValue: numberSetting(player, "wettingSeconds", 35, 5, 120) })
    .slider("Breathing speed", 1, 5, { valueStep: 1, defaultValue: numberSetting(player, "animationSpeed", 3, 1, 5) })
    .slider("Particle speed", 1, 5, { valueStep: 1, defaultValue: numberSetting(player, "particleSpeed", 3, 1, 5) });

  try {
    const response = await form.show(player);
    if (response.canceled) return;
    if (!Array.isArray(response.formValues) || response.formValues.length !== 13) {
      throw new Error(`Expected 13 Sheeply settings, received ${response.formValues?.length ?? "no values"}`);
    }
    const values = response.formValues;
    const keys = ["waterSplash", "waterMovement", "rainSplash", "wetGround", "sunRays", "breathing", "caustics"];
    keys.forEach((key, index) => toggleTag(player, DISABLED[key], values[index] === true));
    const numericSettings = [
      ["density", 7, 1, 5],
      ["wetGroundStrength", 8, 1, 5],
      ["sunRayStrength", 9, 1, 5],
      ["wettingSeconds", 10, 5, 120],
      ["animationSpeed", 11, 1, 5],
      ["particleSpeed", 12, 1, 5]
    ];
    for (const [key, index, min, max] of numericSettings) {
      const value = values[index];
      if (typeof value === "number" && Number.isFinite(value)) {
        player.setDynamicProperty(`sheeply.${key}`, Math.max(min, Math.min(max, Math.round(value))));
      }
    }
    player.sendMessage("§aSheeply settings saved.");
  } catch (error) {
    console.warn(`Sheeply settings form failed: ${error}`);
    player.sendMessage("§cSheeply could not open or save its settings form.");
  }
}

function findSurface(dimension, x, z, centerY, verticalRange = 4) {
  const baseY = Math.floor(centerY);
  for (let y = baseY + verticalRange; y >= baseY - verticalRange; y--) {
    const floor = dimension.getBlock({ x, y, z });
    const above = dimension.getBlock({ x, y: y + 1, z });
    if (!floor || !above || floor.isAir || floor.isLiquid || !above.isAir) continue;

    let exposed = true;
    for (let checkY = y + 2; checkY <= y + 4; checkY++) {
      const cover = dimension.getBlock({ x, y: checkY, z });
      if (!cover || !cover.isAir) {
        exposed = false;
        break;
      }
    }
    if (exposed) return { x, y: y + 1.015, z };
  }
  return undefined;
}

function hasOpenSky(dimension, x, y, z) {
  for (let offset = 1; offset <= 8; offset++) {
    const block = dimension.getBlock({ x, y: y + offset, z });
    if (!block || !block.isAir) return false;
  }
  return true;
}

function waterSurfaceY(player, location) {
  const x = Math.floor(location.x);
  const z = Math.floor(location.z);
  const startY = Math.floor(location.y);
  for (let offset = 0; offset <= 5; offset++) {
    const y = startY + offset;
    const block = player.dimension.getBlock({ x, y, z });
    if (!block || !block.isLiquid || !block.typeId.includes("water")) continue;
    const above = player.dimension.getBlock({ x, y: y + 1, z });
    if (!above || !above.isLiquid || !above.typeId.includes("water")) return y + 0.96;
  }
  return location.y + 0.1;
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
  ticks++;
  for (const player of world.getPlayers()) {
    const location = player.location;
    const wet = player.isInWater;
    const density = numberSetting(player, "density", 3, 1, 5);
    const wettingSeconds = numberSetting(player, "wettingSeconds", 35, 5, 120);
    let state = states.get(player.id);
    if (!state || state.dimensionId !== player.dimension.id) {
      state = {
        x: location.x,
        y: location.y,
        z: location.z,
        inWater: wet,
        dimensionId: player.dimension.id,
        wetness: 0,
        wetSurfaces: new Map()
      };
      states.set(player.id, state);
    }

    const dx = location.x - state.x;
    const dy = location.y - state.y;
    const dz = location.z - state.z;
    const movement = dx * dx + dy * dy + dz * dz;
    const dimension = player.dimension;

    if (wet && !state.inWater && enabled(player, "waterSplash")) {
      const surfaceY = waterSurfaceY(player, location);
      const surface = { x: location.x, y: surfaceY, z: location.z };
      dimension.spawnParticle("sheeply:water_ripple", surface);
      dimension.spawnParticle("sheeply:water_spray", { ...surface, y: surfaceY + 0.04 });
    }

    if (wet && enabled(player, "waterMovement") && ticks % 4 === 0 && movement > 0.0025) {
      const bubbles = Math.max(1, Math.ceil(density * numberSetting(player, "particleSpeed", 3, 1, 5) / 5));
      for (let i = 0; i < bubbles; i++) {
        dimension.spawnParticle("sheeply:water_bubble", {
          x: location.x + (Math.random() - 0.5) * 0.7,
          y: location.y + 0.2,
          z: location.z + (Math.random() - 0.5) * 0.7
        });
      }
    }

    if (wet && enabled(player, "caustics") && ticks % 12 === 0) {
      dimension.spawnParticle("sheeply:caustic", {
        x: location.x + (Math.random() - 0.5) * 1.2,
        y: location.y - 0.15,
        z: location.z + (Math.random() - 0.5) * 1.2
      });
    }

    if (ticks % 8 === 0 && raining && enabled(player, "rainSplash")) {
      const radius = 4 + density;
      for (let i = 0; i < density * 2; i++) {
        const x = Math.floor(location.x + (Math.random() * 2 - 1) * radius);
        const z = Math.floor(location.z + (Math.random() * 2 - 1) * radius);
        const surface = findSurface(dimension, x, z, location.y, 3);
        if (!surface || Math.abs(surface.y - location.y) > 12) continue;
        dimension.spawnParticle("sheeply:rain_ripple", surface);
        if (i % 3 === 0) {
          dimension.spawnParticle("sheeply:rain_spray", { ...surface, y: surface.y + 0.02 });
        }
      }
    }

    if (enabled(player, "wetGround")) {
      state.wetness = Math.max(0, Math.min(1, state.wetness + (raining ? 1 : -1) / (20 * wettingSeconds)));
      if (raining && ticks % 20 === 0) {
        const radius = 3 + density;
        for (let i = 0; i < density * 3; i++) {
          const x = Math.floor(location.x + (Math.random() * 2 - 1) * radius);
          const z = Math.floor(location.z + (Math.random() * 2 - 1) * radius);
          const surface = findSurface(dimension, x, z, location.y, 4);
          if (!surface || Math.abs(surface.y - location.y) > 8) continue;
          state.wetSurfaces.set(`${x}:${Math.floor(surface.y)}:${z}`, surface);
        }
        while (state.wetSurfaces.size > 96) {
          state.wetSurfaces.delete(state.wetSurfaces.keys().next().value);
        }
      }

      if (state.wetness > 0.02 && state.wetSurfaces.size > 0 && ticks % 8 === 0) {
        const surfaces = Array.from(state.wetSurfaces.values());
        const strength = numberSetting(player, "wetGroundStrength", 3, 1, 5);
        const reflections = Math.max(1, Math.ceil(density * strength));
        for (let i = 0; i < reflections; i++) {
          if (Math.random() > state.wetness) continue;
          const surface = surfaces[Math.floor(Math.random() * surfaces.length)];
          dimension.spawnParticle("sheeply:wet_gloss", surface);
          if (Math.random() < 0.5) dimension.spawnParticle("sheeply:wet_glint", surface);
        }
      }
      if (state.wetness === 0) state.wetSurfaces.clear();
    } else {
      state.wetness = 0;
      state.wetSurfaces.clear();
    }

    if (enabled(player, "sunRays") && dimension.id === "minecraft:overworld" && !raining && ticks % 10 === 0) {
      const timeOfDay = world.getTimeOfDay();
      const daylight = Math.max(0, Math.cos(((timeOfDay - 6000) / 24000) * Math.PI * 2));
      if (daylight > 0.05) {
        const strength = numberSetting(player, "sunRayStrength", 3, 1, 5);
        const rayCount = Math.max(1, Math.round(density * strength * Math.min(1, daylight * 1.8) / 3));
        for (let i = 0; i < rayCount; i++) {
          const x = location.x + (Math.random() - 0.5) * 10;
          const z = location.z + (Math.random() - 0.5) * 10;
          if (!hasOpenSky(dimension, Math.floor(x), Math.floor(location.y), Math.floor(z))) continue;
          dimension.spawnParticle("sheeply:sun_ray", {
            x,
            y: location.y + 4 + Math.random() * 3,
            z
          });
        }
      }
    }

    const breathInterval = Math.round(240 / numberSetting(player, "animationSpeed", 3, 1, 5));
    if (enabled(player, "breathing") && !wet && movement < 0.0004 && ticks % breathInterval === 0) {
      dimension.spawnParticle("sheeply:breath_mote", {
        x: location.x + 0.08,
        y: location.y + 1.48,
        z: location.z + 0.12
      });
    }

    state.x = location.x;
    state.y = location.y;
    state.z = location.z;
    state.inWater = wet;
  }
}, 1);
