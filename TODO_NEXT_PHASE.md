# Bonk Kombat — Pending Next-Phase Tasks

## Completed in `v1.2.0`
- [x] **Phase 4 — Fighter Archetypes & Command Normals:** Wired all 12 fighters' archetypes, deterministic passives, `moveOverrides`, `Fwd+HP`/`Fwd+HK`, `Fwd+Special`/`Back+Special`, rollback snapshot fields, and removed the final 2 live `ctx.filter` calls.
- [x] **Phase 5 — Sheet E Animation Upgrade:** Sliced and wired 72 new transparent WebP frames (`walk_4..6`, `idle_3..4`, `cmd_pose`) for 6-frame walks, 4-frame stepped arcade idles, and signature Phase 4 poses.
- [x] **Phase 7 — Official 1994 Instruction Booklet (`manual.html`):** Wired 5 custom art assets, fixed Bella unlock key, added live Phase 4 fighter data, fixed Page 12 footer spacing, added Title Screen `📖 MANUAL` button, and cached offline in `sw.js`.
- [x] **Phase 8 — Story Mode Illustrated Vignettes:** Converted 18 painted WebP vignettes (`assets/story/`) loaded on demand, with a once-per-run Painted Intro page and per-stage arena backdrop cards.

## Upcoming Roadmap
- [ ] **Phase 6 — Replayability & Showroom Rivalry:** "The Overtime Shift" Endless Survival Mode (+ Google Sheets Survival tab), Secret Fighter #2, Champion Crowns, Daily Shift Roster, and Title Screen Champion ticker.
- [ ] **Matchup Banter:** Per-fighter pre-fight / post-fight dialogue lines.

## Completed in `v1.1.10`
- [x] **`assets/audio/announcer/bonktastic.wav`** — Trimmed, loudness-normalized (`-14 LUFS`), and wired into `_optionalAnnouncerClips` + `sound.playBonktastic()`.
- [x] **`assets/audio/announcer/counter.wav`** — Trimmed, loudness-normalized, and wired to `COUNTER!` interrupts.
- [x] **`assets/audio/announcer/wall_bounce.wav`** — Lowercased, trimmed, loudness-normalized, and wired to Corner `WALL BOUNCE!`.
- [x] **`assets/audio/announcer/anti_air.wav`** — Trimmed, loudness-normalized, and wired to `ANTI-AIR!` uppercuts.
