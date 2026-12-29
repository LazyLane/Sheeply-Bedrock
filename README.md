# Sheeply Bedrock

A Bedrock behavior-pack port of the visual-effects portion of [Sheeply for Java](https://github.com/LazyLaneXD/Sheeply-Mod). The supplied Sheeply artwork is represented by the project logo below.

![Sheeply logo](logo.svg)

## Included

- Water-entry splashes.
- Bubbles while moving underwater.
- Rain splashes on nearby solid ground.
- An in-game options form for those three effects, saved per player as tags.

This behavior pack uses the stable `@minecraft/server` and `@minecraft/server-ui` 2.0.0 modules and declares Minecraft Bedrock 1.21.80 as its minimum engine version. It is designed to work on newer Bedrock releases that retain those stable APIs; the minimum is not a claim that 1.21.80 is the newest release.

## Install

1. [Download Sheeply-Bedrock.mcaddon](https://raw.githubusercontent.com/LazyLane/Sheeply-Bedrock/main/Sheeply-Bedrock.mcaddon).
2. Open the `.mcaddon` file with Minecraft, then activate the Sheeply behavior pack in a world. Script API packs require cheats to be enabled in that world.
3. Run `/scriptevent sheeply:settings` in chat to open the settings form. You can also run `/function sheeply/settings` for the short help text.

To install from source, copy the `sheeply_bp` folder to the `development_behavior_packs` directory under `com.mojang`, then activate it in a world with cheats enabled.

## Bedrock differences

Bedrock behavior packs do not expose the Java mod's client-renderer hooks. Wet-ground sheen, sun rays, player breathing animation, and changing the attack cooldown are not included: they require client rendering or combat hooks that a normal Bedrock add-on cannot provide. The add-on does not change damage or combat rules.

## Build

The `.mcaddon` is a ZIP bundle containing the behavior pack as a nested `.mcpack`. From the repository root, build it with:

```sh
cd sheeply_bp
zip -qr ../Sheeply-Behavior.mcpack .
cd ..
zip -q Sheeply-Bedrock.mcaddon Sheeply-Behavior.mcpack
```
