# Bonk Kombat — Pending Next-Phase Tasks

## Deferred Gemini TTS Announcer Clips (`assets/audio/announcer/`)
Once Gemini TTS quota resets, generate the following 4 clips, trim leading/trailing silence with `ffmpeg` (`silenceremove`), save into `assets/audio/announcer/`, and add their clip names to `this._optionalAnnouncerClips` in `view/audio.js`:

1. **`bonktastic.wav`** — High-energy cheeky arcade cameo shout (`"BONKTASTIC!"`) using **Puck** or **Fenrir** voice (replaces the Web Audio chirp+chime fallback in `sound.playBonktastic()`).
2. **`counter.wav`** — Punchy announcer callout (`"COUNTER!"`) using **Algenib** or **Orus** voice.
3. **`wall_bounce.wav`** — Impactful announcer callout (`"WALL BOUNCE!"`) using **Algenib** or **Orus** voice.
4. **`anti_air.wav`** — Crisp announcer callout (`"ANTI-AIR!"`) using **Algenib** or **Orus** voice.

### Quick Trim Command (Example)
```powershell
ffmpeg -y -i raw_bonktastic.wav -af "silenceremove=start_periods=1:start_silence=0.02:start_threshold=-45dB,loudnorm=I=-14:TP=-1.5:LRA=11" -ac 1 -ar 44100 assets/audio/announcer/bonktastic.wav
```
