# Sheeply Bedrock

A Bedrock behavior-pack port of the visual-effects portion of [Sheeply for Java](https://github.com/LazyLaneXD/Sheeply-Mod). The supplied Sheeply artwork is represented by the project logo below.

![Sheeply logo](logo.svg)

## Included

- Original animated ripple rings and hand-drawn spray droplets on water entry.
- Custom rising bubbles while moving underwater, plus soft caustic glimmers as an extra.
- Original small ripple-and-spray impacts for rain hitting exposed ground (not vanilla rain particles).
- A damp-ground sheen that builds during rain and fades afterward.
- Subtle golden daylight shafts in the Overworld and soft breathing motes while idle.
- Per-player toggles and controls for effect density, wetting time, strengths, and animation speed.

This behavior pack uses the stable `@minecraft/server` and `@minecraft/server-ui` 2.0.0 modules and declares Minecraft Bedrock 1.21.80 as its minimum engine version. It is designed to work on newer Bedrock releases that retain those stable APIs; the minimum is not a claim that 1.21.80 is the newest release.

Sheeply uses a small companion resource pack solely for its custom particle definitions and textures. The `.mcaddon` imports both packs together.

## Install

1. [Download Sheeply-Bedrock.mcaddon](https://raw.githubusercontent.com/LazyLane/Sheeply-Bedrock/main/Sheeply-Bedrock.mcaddon).
2. Open the `.mcaddon` file with Minecraft, then activate both Sheeply packs in a world. Script API packs require cheats to be enabled in that world.
3. Run `/scriptevent sheeply:settings` in chat to open the settings form. You can also run `/function sheeply/settings` for the short help text.

To install from source, copy `sheeply_bp` to `development_behavior_packs` and `sheeply_rp` to `development_resource_packs` under `com.mojang`, then activate both in a world with cheats enabled.

## Bedrock differences

The wet-ground sheen and sun rays are custom particle approximations rather than Java's translucent world-renderer overlays. Breathing is represented by subtle custom motes instead of model-bone movement. Bedrock add-ons cannot change the engine's attack cooldown, so Sheeply leaves combat rules untouched.

## Build

The `.mcaddon` is a ZIP bundle containing separate behavior and resource `.mcpack` files. From the repository root, build it with:

```sh
(cd sheeply_bp && zip -qr ../Sheeply-Behavior.mcpack .)
(cd sheeply_rp && zip -qr ../Sheeply-Visuals.mcpack .)
zip -q Sheeply-Bedrock.mcaddon Sheeply-Behavior.mcpack Sheeply-Visuals.mcpack
```
