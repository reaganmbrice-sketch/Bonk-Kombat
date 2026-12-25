# BONK KOMBAT — Changelog

## v1.4.0 (2026-12-25) — Jackbox-Style Party Mode (TV Host + Phone Controllers & Crowd)
- **Authoritative Party TV Host (`engine/party.js`, `index.html?mode=party`, `🎉 PARTY TV`):** Live 4-letter PeerJS room code + scannable QR code (shrinks to bottom-right corner during fights so latecomers can scan in), Winner Stays On & Knockout Bracket formats, 3-second auto-countdown, scrolling `UP NEXT` Challenger Queue, 5-second Pre-Fight Prediction Poll for Pint Points, floating Crowd Reactions (`🔥😂🔨🎂`), and Showroom Bell soundboard.
- **Lightweight Phone Client (`party.html`):** Zero-engine mobile controller loading thumbnails only — Name + Room Code join (`bonk_party_name`), Fighter Pick + `READY`, **VIP Host Crown** controls for the first connected phone, full-screen **8-Way Touch Controller + Wake Lock** + haptic vibrate when promoted to P1/P2, and live 4Hz **Crowd Spectator** view.
- **TinyURL:** Updated `manual.html` back cover and `SYNC_ROADMAP.md` to `https://tinyurl.com/Play-Bonk-Kombat`.

## v1.3.0 (2026-12-24) — Matchup Banter & Phase 6: Overtime Shift Survival, Daily Shift Roster, Champion Crowns & HR File
- **Matchup Banter & Post-Fight One-Liners (`data/banter.js`):** Wired custom office rivalry exchanges, hero openings, rival replies, Stage 6 Final Boss intros on the VS screen, and defeated-rival comebacks in `#post-match-bar`.
- **The Overtime Shift (Endless Survival Mode):** Added 1-round endless gauntlet (`🔥 OVERTIME SHIFT`) with HP & 50% meter carry-over, KO/Fatality/Flawless/Just-Parry heals, Hilti Van Bonus Stage every 5 wins (`+25%` heal), AI ramp (`novice → boss`), and a dedicated `🔥 OVERTIME` High Scores tab (`type: "survival"`).
- **Daily Shift Roster (`📅 DAILY SHIFT`):** Deterministic `YYYYMMDD` 5-stage daily ladder with 6 mutators (`TURBO METER`, `GLASS STOVES`, `NO BLOCKING`, `DOUBLE ESPRESSO`, `HIGHLAND GALE`, `POWER CUT`).
- **Gold Champion Crowns, HR File (16 Achievements) & Showroom Champion Ticker:** Persistent `👑` Story-clear crowns on Fighter Select, live `📋 HR FILE UNLOCKED` toasts + `📋 HR FILE` tab in High Scores, and upgraded Title Screen champion ticker.

## v1.2.1 (2026-12-24) — Hotfix: Sprite Loop Consistency, Mobile Battle Toggle & Sync Roadmap
- Restored matched Sheet C `idle_3.webp` for all 12 fighters and kept human walk/idle loops self-contained to matched sheets (eliminating cross-sheet stance, height, and hair/face flicker on Fraser, Reagan, and Bella while keeping all 12 `cmd_pose` signature moves + Bella's all-fours dash sprint).
- Hid `2P LOCAL` from the Battle Mode toggle on mobile devices (`FG.ENV.isMobile`).
- Added `SYNC_ROADMAP.md` for Gemini ↔ Antigravity collaboration.

## v1.2.0 (2026-12-24) — Phases 4, 5, 7 & 8: Fighter Archetypes, Sheet E Animation Upgrade, 1994 Manual & Story Vignettes
### Phase 4 — Fighter Archetypes, Passives & Command Normals
- Added `data/fighter_archetypes.js` giving all 12 fighters unique archetypes, deterministic passives, per-fighter `moveOverrides`, reclaimed `Fwd + HP` / `Fwd + HK` Command Normals, `Fwd + Special` (25% Dash Special), and `Back + Special` (25% Utility Special).
- Persisted all new deterministic fighter fields (`airJumpsUsed`, `backSpecialCooldown`, `burnDotFrames`, `burnDotTick`, `parryBonusWindow`) in `saveState()`/`loadState()` for 100% Online 2P GGPO rollback safety (0 desyncs verified across all 12 fighters).
- Replaced the final 2 live `ctx.filter` calls in `view/renderer.js` (`hitFlash` and Bella's Zoomie ghosts) with iOS/Tesla-safe additive draws.

### Phase 5 — Sheet E Animation Upgrade
- Sliced and normalized **72 new Sheet E transparent WebP sprites** (`walk_4`, `walk_5`, `walk_6`, `idle_3`, `idle_4`, `cmd_pose`) across all 12 fighters (loaded strictly on demand per active fighter to keep mobile/iOS RAM low).
- Upgraded fighter movement to a smooth **6-frame opposite-leg walk cycle**, replaced the 2-frame crossfade idle with a **4-frame stepped arcade stance**, and wired `cmd_pose` onto each fighter's signature Phase 4 move.

### Phase 7 — Official 1994 Instruction Booklet (`manual.html`)
- Added the 16-page print-ready retro manual (`manual.html`) with 5 optimized art assets in `assets/manual/`, live Phase 4 fighter cards, fixed Bella unlock key (`bonk_kombat_unlock_bella`), fixed Page 12 arena card spacing, a Title Screen `📖 MANUAL` button, and offline Service Worker caching.

### Phase 8 — Story Mode Illustrated Vignettes
- Converted 18 painted illustrations (12 fighter intros + 6 arena scenes) to `800×450` WebP in `assets/story/` loaded strictly on demand.
- Upgraded Story Mode flow: Fighter Select → full-screen Painted Chapter Intro (once per run) → Per-Stage Interaction Card over each stage's painted arena backdrop.

### Controller & Quality-of-Life Fixes
- Compacted connected gamepads in `InputManager.getConnectedGamepads()` so single controllers assigned to Windows hardware slot `idx=1/2/3` always map to Player 1 in menus and combat, plus added gamepad connect/disconnect logging to `F9` diagnostics.

## v1.1.0 (2026-12-22) — Phase 3: Fast Loading, Canvas Motion Juice, 8-Way Hybrid Pad & Mobile PWA
### Fast Character Select Loading & Asset Optimization
- **WebP Fighter Sprite Conversion:** Batch-converted all 372 fighter combat sprites (`assets/fighters/*/*.png`) to high-quality transparent `.webp`, cutting payload size by **78.6%** (`40.75 MB` → `8.73 MB`).
- **Two-Stage Preloading (`view/assets.js`):** Stage 1 immediately loads only the 12 portraits, 12 idle previews, and core blood decals so Title Screen and Fighter Select snap open instantly; Stage 2 priority-loads locked fighters/stage on demand and quietly trickles remaining assets via `requestIdleCallback`.

### Animation Smoothing & Canvas Motion Juice
- **Squash, Stretch & Kinetic Lean:** Added 5-frame foot-anchored vertical squash/horizontal stretch (4–6%) on jump landings and crouch transitions, plus subtle forward canvas skew (`ctx.transform`) on dashes, lunging strikes, and throws.
- **Arcade Afterimage Trails:** Upgraded lightweight 3-ghost tinted afterimage ring buffer for dashes, uppercuts, jump kicks, 50% Specials, Ultimates, and Bella's Zoomie Cross-Up.
- **Heavy-Hit Hitstop & Micro-Shake:** Crisp 3–5 frame impact freeze paired with struck-fighter micro-shake on heavy strikes, throws, specials, and counter parries.

### 8-Way Hybrid Mobile Movement Pad & Gamepad Dash Tuning
- **Unified 8-Way Hybrid Touch Pad:** Upgraded `#touch-dpad` with 4 cardinal arrows (`▲ ▼ ◀ ▶`), 4 diagonal pips (`↖ ↗ ↙ ↘`), active segment glow, direct perimeter tap-snap for effortless double-tap dashes, and smart arcade gate wedges (55° Left/Right, 36° Up to prevent accidental jumps).
- **Gamepad Dash Tuning:** Kept Left Stick + D-Pad active simultaneously, tuned analog stick neutral release (`|axisX| < 0.40`), widened the double-tap dash window (`~280ms`), and added a 1-button Dash Macro (`L3` or `Direction + LB/L1`).

### Mobile PWA Installation & Cache-First Service Worker
- Generated `192×192` and `512×512` standard + maskable PWA icons in `assets/ui/icons/`.
- Added `manifest.json` (`display: fullscreen`, `orientation: landscape`) and `sw.js` (`bonk-kombat-v1.1.0`: Cache-First for `assets/`, Network-First for HTML/JS/CSS).
- Added a subtle Title Screen `📲 INSTALL APP` button (Android native install prompt + iOS Safari Share tip, auto-hidden when installed).

## v1.0.0 (2026-12-22) — Phase 2: Combat Depth, Sheet D & Control Ergonomics
### Sheet D Animations & Assets
- Added **72 height-normalized Sheet D poses** (`grab`, `throw_hoist`, `throw_slam`, `grabbed`, `dizzy`, `parry`) for all 12 fighters.
- Added **Bella's `ultimate.png`** glowing golden super form (all 12 fighters now have custom Ultimates).
- Added 4 photorealistic Phase 2 props: `stove_rope_whip.png`, `spare_parts_barrage.png`, `overdue_stamp.png`, and `barcode_scanner.png`.

### Combat Feel & Choreographed Throws
- **100% Ultimates:** Added full startup invincibility (`invulnFrames = startup + 4`) while keeping Ultimates blockable so `SUPER GUARD!` rewards remain intact.
- **50% Medium Specials:** Added 1-hit Super Armor during startup (absorbs 1 hit at 50% damage with white armor flash & metallic thud without interrupting the move).
- **Choreographed 24-Frame Throws + Throw Tech:** Unblockable against standing/blocking opponents, whiffs over crouching (non-blocking) opponents for duck-punish Uppercuts, includes an **8-frame Throw Tech (`THROW BREAK!`) window**, and animates through `grab` → `throw_hoist` → `throw_slam` + `grabbed`.
- **Dedicated Dizzy & Parry Poses:** Wired `dizzy.png` during `FINISH HIM/HER!` and `parry.png` on Just-Parries and Deborah's Cushion Counter.

### 12 Job-Role-Specific 50% Specials
- **Neil:** *Stove Rope Whip* (braided rope lasso that yanks the opponent in stunned for a free uppercut).
- **Bernie:** *Spare Parts Barrage* (vermiculite firebrick + stove glass high/low arc shattering on impact).
- **Reagan:** *CAD Wireframe Lock* (mid-range cyan SketchUp bounding-box trap with electric zap).
- **Chris:** *Hera & Bear Sic 'Em!* (upgraded with dust trails, bark shockwave ring, and 1-hit armor).
- **Bob:** *Paslode Laser Burst* (3-nail burst with red laser sightline, muzzle flash, and ricochet sparks).
- **Deborah:** *Cushion Counter* (homewares auto-parry stance that blasts attackers back in feathers & cushions).
- **Alex:** *Ring-Light Flash* (close/mid-range blinding YouTube ring-light strobe stagger).
- **Fraser:** *Big Green Egg Eruption* (ground-level glowing green/orange BBQ coal column beneath the opponent).
- **Olaf:** *2-Metre Ruler Snap* (mechanical zigzag unfolding wooden ruler whip with yoghurt splat tip).
- **Andrew:** *Barcode Stun Beam* (sweeping red stock-scanner laser stamping `AUDITED` with stun).
- **Emma:** *Overdue Stamp Slam* (mid-range crimson stamp slam draining 15% opponent meter).
- **Bella:** *Zoomie Cross-Up* (lightning-fast low dash streaking *through* the opponent to switch sides).

### Controls, Ergonomics & Hygiene
- Re-engineered mobile touch layout: moved `GUARD / PARRY` to the lower-inner thumb slot beside `LP / LK`, moved `THROW` & `SPECIAL` to the upper arc, and added an optional **Hold Back to Auto-Block** toggle (`localStorage`).
- Added **Keyboard Control Presets** (`Classic PC` default for 1P/Story/Practice vs `Arcade WASD` default for 2P Local), switchable in the Controls modal with live-updated on-screen hints.
- Added `window.FightGame.VERSION = "v1.0.0"`, Title Screen version badge, F9 diagnostic version stamping, fixed `this.difficulty` logging and `M.jumpHighKick` typo, and removed duplicate/dead code.
