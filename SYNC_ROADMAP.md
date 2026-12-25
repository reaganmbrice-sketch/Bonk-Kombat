# BONK KOMBAT — Gemini ↔ Antigravity Sync & Next Steps

> **LIVE VERSION:** `v1.4.0` (Jackbox-Style Party Mode TV Host + Phone Controllers & Crowd live)
> **LIVE URL:** https://tinyurl.com/Play-Bonk-Kombat (GitHub Pages: https://reaganmbrice-sketch.github.io/Bonk-Kombat/)
> **SYNC FILE:** `J:\My Drive\Bonk-Kombat\SYNC_ROADMAP.md`

---

## MASTER PROMPT (Read First — Rules for Both Gemini & Antigravity)

You are collaborating on **Bonk Kombat** (90s digitized arcade fighting game for Bonk & Co., Inverness). **Gemini** handles creative specs, JSON configs, writing/dialogue, Apps Script drafts, and art/sprite/audio generation into `J:\My Drive\Bonk-Kombat\_source_assets\`. **Antigravity** slices/converts assets, wires code into the repo, runs rollback/syntax tests locally at `http://localhost:8080`, and commits/pushes/mirrors **only when the user explicitly approves a release**.

### Hard Technical Rules (Never Break These)
1. **100% Online 2P GGPO Rollback Determinism:**
   - Never use `Math.random()` inside combat simulation (`engine/fighter.js`, `engine/game.js`) — always use `engine._rand()`.
   - Every new combat state field on `Fighter` or `FightEngine` MUST be added to `saveState()`/`loadState()` or `saveSnapshot()`/`loadSnapshot()`.
   - Fixed 60Hz simulation step.
2. **iOS Safari / Mobile / Tesla Performance:**
   - **Zero live `ctx.filter`** (`blur`, `drop-shadow`, `brightness`, `sepia`) in `view/renderer.js` — use pure 2D canvas / additive draws.
   - **On-demand asset loading only** on mobile/iOS (never preload full fighter pose packs or story vignettes at boot).
   - Export game sprites & illustrations to compact `.webp` (keeping sharp transparent alpha where needed).
3. **Sprite Sheet & Animation Rules (CRITICAL — Learned from Sheet E):**
   - **Format:** Native transparent RGBA PNG (`alpha = 0`), NO magenta `#FF00FF`, NO white boxes, NO baked drop shadows.
   - **Orientation:** All poses facing **RIGHT**, consistent ground baseline, generous inner cell padding (zero clipped limbs across cell boundaries).
   - **Single-Sheet Loop Rule:** Any **repeating animation loop** (e.g. a 6-frame walk cycle or 4-frame idle stance) MUST have **ALL frames of that loop generated together on ONE single sprite sheet**. Never generate half a walk/idle loop on a separate sheet — separate AI sessions drift in face, hair, lighting, and height.
   - **Outfit Lock Rule:** Always match the fighter's exact outfit from `assets/fighters/<id>/idle.webp` (e.g., Olaf = grey bib overalls + short-sleeve grey tee; Reagan = mid-blue jeans + brown shoes + long-sleeve plaid sleeves down; Bernie = grey plaid trousers + black flats; Bella = upright hind-legs boxing idle).
   - **Single-Shot Poses (Safe Standalone):** Special attacks, command normals (`cmd_pose`), throws, and victory/defeat poses work great as standalone cells because they don't loop against another sheet.
4. **Google Apps Script Leaderboard Rule:**
   - All browser `fetch` POSTs to `LEADERBOARD_URL` must use `Content-Type: text/plain;charset=utf-8` (no CORS preflight).
   - Stage ID for Bonk Forecourt is `bonk_front` (not `forecourt`).
   - Bella unlock localStorage key is `bonk_kombat_unlock_bella`.
5. **How to Update This File:**
   - When **Gemini** finishes generating assets or a JSON spec, tick `[x]` on that item, add the exact file path(s) in `_source_assets/...`, and add a dated line under **Sync Log**.
   - When **Antigravity** wires and ships an item, tick `[x]` on the Antigravity item and note the version/commit.

---

## CURRENT STATUS (Completed Through `v1.3.0`)
- [x] **Phase 1–3 (`v1.0.0`–`v1.1.15`):** 12 fighters, 6 arenas, Sheet A–D sprites, 12 Job Specials, 12 Ultimates, 24 Fatalities, Online 2P GGPO P2P, Hilti Van Bonus Stage, 4-tab Google Sheets Leaderboard, Studio Foley + Male/Female/Dog voices, 4 Gemini TTS callouts, iOS/Mobile hardening.
- [x] **Phase 4 (`v1.2.0`):** 12 Fighter Archetypes, deterministic passives, `Fwd+HP`/`Fwd+HK` Command Normals, `Fwd+Special`/`Back+Special` (25% meter), 0 rollback desyncs, 0 live `ctx.filter` calls.
- [x] **Phase 5A (`v1.2.0` / `v1.2.1`):** All 12 Sheet E `cmd_pose` signature poses + Bella's all-fours `walk_4..6` dash sprint wired; matched Sheet C `idle_2..3` and `walk_1..3` preserved cleanly.
- [x] **Phase 7 (`v1.2.0`):** Official 1994 Instruction Booklet (`manual.html`) + 5 art assets + Title Screen `📖 MANUAL` button.
- [x] **Phase 8 (`v1.2.0`):** 18 Painted Story Vignettes (`assets/story/*.webp`, on-demand) + once-per-run Painted Intro page + per-stage arena backdrop cards.
- [x] **#1 Matchup Banter (`v1.3.0`):** `banter_spec.json` wired via `data/banter.js`.
- [x] **#2 Phase 6 Replayability (`v1.3.0`):** Overtime Shift Survival, Daily Shift Roster + 6 mutators, Gold Champion Crowns, 16 HR File Achievements, Survival Leaderboard tab, and Showroom Champion ticker wired via `data/phase6.js`.

---

## NEXT STEPS QUEUE

### 1. Secret Fighter #2 (*The Postman*)
- [ ] **Gemini:** Generate art for **Secret Fighter #2** (*The Postman* from Bella's lore — portrait + Sheet A/B/C/D sprites + bio/moves spec in `_source_assets/secret_fighter_2/`).
- [ ] **Antigravity:** Wire Secret Fighter #2 once assets are ready.

---

### 2. Party Mode (Jackbox-Style TV Host + Phones as Controllers & Crowd)
*(Note: Seasonal/Christmas styling dropped by user request.)*
- [x] **Gemini:** Write `_source_assets/party_mode_spec.json` defining:
  - **TV Host (`index.html?mode=party`):** Fresh 4-char room code + scannable QR code on every load (stays in corner during fights), big P1/P2 `READY` lobby, scrolling `UP NEXT` Challenger Queue, 3s auto-countdown, autoplay audio prompt, and AFK skip.
  - **Phone Client (`party.html?room=CODE`):** Lightweight zero-engine controller page with Name entry (`localStorage`), Fighter Pick + `READY` button, **VIP Host Phone** controls (first player gets crown to Start/Skip without touching TV remote), 8-Way Touch Pad + Wake Lock for active P1/P2, and **Crowd / Spectator View** (live throttled HP bars, 4 floating reactions, 5s Pre-Fight Prediction Poll for Pint Points, optional soundboard).
  - **Formats:** `Winner Stays On (King of the Showroom)` & `Knockout Bracket (4/6/8)`.
  - **File:** `J:\My Drive\Bonk-Kombat\_source_assets\party_mode_spec.json`
- [x] **Antigravity:** Wire Party Mode host queue manager (`engine/party.js`: PeerJS multi-peer 2 active controllers + N spectators, Winner Stays On + Knockout Bracket, VIP controls, reactions, prediction polls) and lightweight `party.html`. *(Shipped in `v1.4.0`.)*

---

### 3. Phase 5B — True Single-Sheet 6-Frame Walk / 4-Frame Idle (Optional Polish)
*(Only tackle when ready — strictly follow the Single-Sheet Loop Rule above!)*
- [ ] **Gemini:** For any fighter we want to upgrade (start with 1 test fighter, e.g. `reagan` or `fraser`), generate a **single 2×3 sheet containing ALL 6 walk frames (`walk_1..walk_6`) together** in one generation so face, hair, lighting, and height are 100% locked across all 6 frames. Save to `_source_assets/sheet_f_walks/<id>_walk6.png`.
- [ ] **Antigravity:** Verify visually, slice to `assets/fighters/<id>/walk_1..6.webp`, and enable 6-frame walk per fighter once verified.

---

### 4. Phase 4B — AI Uses New Command Normals & Directional Specials (Optional)
- [ ] **Antigravity:** Teach `engine/ai.js` (tiers `tough`, `hard`, `boss`) to occasionally weave in `Fwd+HP`, `Fwd+HK`, `Fwd+Special`, and `Back+Special` (e.g., Reagan's CAD Blink, Bob's Powerbomb) while keeping Stage 1–3 accessible.

---

## SYNC LOG
- **2026-12-24 (Antigravity):** Created `SYNC_ROADMAP.md` after shipping `v1.2.0` (`fa514e5`) and staging `v1.2.1` locally (idle/walk fix + mobile `2P LOCAL` hidden). Ready for Gemini to pick up **#1 Matchup Banter** or **#2 Phase 6 Overtime Shift spec**.
- **2026-12-24 (Gemini):** Completed and uploaded `_source_assets/story/banter_spec.json` (#1 Matchup Banter) and `_source_assets/phase6_overtime_spec.json` (#2 Phase 6 Overtime Shift, Daily Shift Roster, 16 HR File achievements, and Survival leaderboard contract). Drafted full Google Apps Script `Code.gs` v3 with `Survival` tab support. Ready for Antigravity to wire in.
- **2026-12-24 (Antigravity):** Wired & shipped `v1.3.0` (Matchup Banter, Overtime Shift Survival, Daily Shift Roster + 6 mutators, Gold Champion Crowns, 16 HR File Achievements, and Showroom Champion ticker).
- **2026-12-25 (Gemini):** Removed Christmas/seasonal styling from active plans per user request. Created & uploaded `_source_assets/party_mode_spec.json` (Jackbox-style TV Host + Phone Controllers/Crowd, VIP Host phone controls, QR room codes, Winner Stays On & Knockout Bracket, reactions & prediction polls) and updated `SYNC_ROADMAP.md`. Ready for Antigravity to wire into `engine/netplay.js` + `party.html`.
- **2026-12-25 (Antigravity):** Built & shipped `v1.4.0` — Jackbox-style Party Mode (`engine/party.js`, `index.html?mode=party` TV Host, `party.html` phone client, cached in `sw.js`) + updated user-facing play link to `https://tinyurl.com/Play-Bonk-Kombat`.
