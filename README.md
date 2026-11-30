<p align="center">
  <a href="https://make.fun/competitions/make-minecraft-01"><img src="https://make.fun/badge/make-minecraft-01.svg" alt="Make Minecraft, a make.fun bounty" height="40"></a>
  <a href="https://make.fun/competitions/make-minecraft-01"><img src="https://make.fun/badge/make-minecraft-01/dengzy1998/seedspire-isles/rank.svg" alt="Seedspire's make.fun rank" height="40"></a>
  <a href="https://make.fun/competitions/make-minecraft-01"><img src="https://make.fun/badge/make-minecraft-01/dengzy1998/seedspire-isles/reward.svg" alt="Seedspire's make.fun reward" height="40"></a>
</p>

# Seedspire

**A dusk voxel garden on a floating isle.** You are the gardener of the last lit island. Plant seeds in the mossbed and they grow, block by block, into glowing spires in real time. Harvest the blooms before the last light goes out.

Entered in make.fun's [**Make Minecraft (with a twist!)**](https://make.fun/competitions/make-minecraft-01) bounty.

## How to play

- **WASD** walk, **mouse** look, **Space** jump, **Shift** hurry
- **Left mouse** mines a block, or harvests a bloom for score and seeds
- **Right mouse** plants a seed on the mossbed, or places a hearthstone block anywhere else on the isle
- **Esc** pauses, **P** toggles pause, **R** restarts after a loss

A seed needs solid mossbed beneath it. It rises through three stages — nub, stem, tall stem, bloom — in a little over five seconds. A spire blocked by a solid block above it stops growing. A **sunbloom** gives **+10 score and 1 seed**; the rare pale **glisten bloom** gives **+25 score and 2 seeds**.

**Goal:** harvest 24 blooms (score 240) before the **3:00** dusk timer runs out. Step off the island edge, or let the light fade early, and the run ends.

The isle is small and the seeds are few: a spire needs an open column above it, so plan where each one rises and keep the harvest moving.

## Run it locally

The game is plain static files under `game/` — three.js r128 is vendored there, every sound is synthesised with WebAudio, and nothing touches the network.

```sh
node serve.ts          # http://localhost:8080
```

Take the four dossier scenes with `?shot=start`, `?shot=play`, `?shot=build` or `?shot=end`, each with `&seed=7`.

Hand the entry in with:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Repository

- `game/src/` — the game's own modules: world, mesher, player, seed growth, game rules, HUD, controls, audio, renderer and screenshot staging
- `game/vendor/three.min.js` — vendored three.js r128
- `screenshots/` — real renders of the game, first by name is the cover
- `main.ts` — copies the game and writes `dossier.json` with `vendor/makefun-game.ts`

---

Made for [make.fun](https://make.fun). Built with [Freebuff](https://freebuff.com/?ref=01wh7qnm) — free AI coding, ref **01wh7qnm**.
