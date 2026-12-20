# Kombat Framework

A lightweight, modular 2D Mortal Kombat-style fighting game framework built in plain HTML5/JS—designed for **zero build setup**, **instant custom image drops**, and **clean portability to Godot**.

## How to Run
Just open `index.html` directly in Chrome, Edge, or Firefox (no server or build step required!).

## Project Layout (Godot-Ready Separation)
- `data/` — Pure JSON-compatible definitions (`moves.js`, `fighters.js`, `stages.js`) for frame data, hitboxes, stats, specials, fatalities, and asset paths.
- `engine/` — Pure 60 FPS combat simulation (`input.js`, `fighter.js`, `ai.js`, `game.js`) with zero rendering code.
- `view/` — Browser presentation layer (`assets.js`, `renderer.js`, `audio.js`, `main.js`). This is the only layer replaced when porting to Godot.
- `assets/` — Drop-in folders for your character sprites (`assets/fighters/<id>/`) and stage backgrounds (`assets/stages/`).

## Adding Your Own Characters & Backgrounds
1. **Quick browser test:** On the Fighter Select screen, click **+ Upload P1 Image**, **+ Upload P2 Image**, or **+ Upload Stage Background** to preview any image live.
2. **Permanent assets:** Drop images into `assets/fighters/<id>/` (e.g. `idle.png`, `punch.png`, `kick.png`, `portrait.png`) or `assets/stages/` and register them in `data/fighters.js` and `data/stages.js`.

## Controls (Player 1)
- **Move / Jump / Crouch:** `W A S D`
- **Block:** `Left Shift` or `H`
- **High / Low Punch:** `U` / `J`
- **High / Low Kick:** `I` / `K`
- **Uppercut:** `S + U` &nbsp;|&nbsp; **Sweep:** `S + K` &nbsp;|&nbsp; **Throw:** `P`
- **Special 1 (Projectile):** `O` (or `↓ → + J`)
- **Special 2 (25% Meter):** `L` (or `↓ ← + K`)
- **Fatality:** Press `O` or `L` during **FINISH HIM!**
- **Debug Hitboxes:** `F2`
