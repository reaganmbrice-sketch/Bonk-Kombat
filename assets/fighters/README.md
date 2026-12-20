# Fighter Assets

Drop your custom fighter images here in a folder named after the fighter `id` (for example `assets/fighters/viper/` or `assets/fighters/kodiak/`).

## Quickest way (single image per fighter)
Drop `idle.png` (transparent PNG recommended, facing right) and `portrait.png` into `assets/fighters/<id>/`.
The engine automatically falls back to `idle.png` for any missing pose and applies dynamic lunge, crouch, hit-flash, and facing flips.

## Multi-pose images (classic MK digitized look)
Add any of these transparent PNGs to `assets/fighters/<id>/`:
- `portrait.png` (character select & HUD)
- `idle.png`, `walk.png`, `crouch.png`, `jump.png`, `block.png`
- `punch.png`, `kick.png`, `uppercut.png`, `sweep.png`, `special.png`
- `hit.png`, `ko.png`

You can also add brand-new fighters in `data/fighters.js`!
