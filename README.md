[![make.fun · Make Minecraft](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/dengzy1998/seedspire-isles/rank.svg)](https://make.fun/leaderboard/make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/dengzy1998/seedspire-isles/reward.svg)](https://make.fun/bounty/make-minecraft-01)

# Seedspire

A first-person voxel garden on a floating island at dusk, built for make.fun's
[Make Minecraft (with a twist!)](https://make.fun/bounty/make-minecraft-01) bounty.

The island is made of loam, pale stone and umber rock, with emberstone veins catching the last
light. You dig it, stack it and walk its edges. The twist is what you plant in it: a seed placed
on open ground becomes a living spire, rising seed → stem → leaf stem → sunbloom in about five
seconds. Spires cannot grow through a solid block, so where you plant — and what you build above
and around them — decides what a good garden is.

## How to play

- **WASD** walk, **mouse** look (pointer lock), **Space** jump, **Shift** run.
- **Left click** mine a block or harvest a ripe bloom; **right click** plants a seed or places a block.
- **1** plant mode, **2** build mode, **mouse wheel** switches, **Esc** pauses, **R** restarts after a run.
- Start with **6 seeds** and **12 blocks**. Mining stone or loam returns a block; digging emberstone returns two.
- **Goal: 24 sunblooms before dusk falls at 3:00.** A sunbloom is +10 score and gives a seed back; a rare
  glistenbloom is +25 and gives two seeds.
- You lose when the dusk timer runs out, or when you step off the island and fall below the world.

Spires grow through each other's space, and a full-grown bloom is a real block you can build on,
mine or replant around. Blooming spires light the island as the sky deepens.

## Run it

```sh
node serve.ts          # serves game/ at http://localhost:8080
```

No install, no build step, no network requests at run time. three.js r128 is vendored at
`game/vendor/three.min.js`; every sound is synthesised with WebAudio.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` into the output directory and writes `dossier.json`
with `buildDossier` from `vendor/makefun-game.ts`. The four screenshots come from real renders of
the game's `?shot=start|play|build|end&seed=7` scenes.

## Layout

- `game/index.html` — the page, HUD, title, pause and end screens.
- `game/src/config.js` — block palette, island shape, player feel and the seedspire rules.
- `game/src/world.js` — the voxel grid and seeded island generation.
- `game/src/mesher.js` — merges the grid into one vertex-coloured mesh with bloom glows.
- `game/src/renderer.js` — three.js scene: dusk sky shader, stars, highlight, particles.
- `game/src/player.js` — per-axis AABB movement with one-block step-up, and voxel picking.
- `game/src/seeds.js` — planting, staged growth, blocked growth, harvesting.
- `game/src/game.js` — the run: timer, score, mining, building, win and lose.
- `game/src/hud.js`, `controls.js`, `audio.js`, `shots.js`, `main.js` — HUD, input, sound, scenes, boot.

---

Built with [Freebuff](https://freebuff.com/?ref=01wh7qnm) — free AI coding, and this whole island
was written in one recorded Freebuff session.
