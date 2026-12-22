"""
Auto-Slice & Pitch-Tune Bella's Dog Voice Pack for Bonk Kombat.
Analyzes RMS energy across _source_assets/voices/dog/bbc_dogs---dog_07020114.mp3,
filters out low-energy breathy sighs, and extracts 7 distinct vocal bursts into
assets/audio/voices/dog/ (hit_1..2, attack_1..2, heavy_1..2, ko_1) with a bright
+22% pitch lift, silence trimming, and -14 LUFS loudness normalization.
"""
import math
import struct
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "_source_assets" / "voices" / "dog" / "bbc_dogs---dog_07020114.mp3"
DST_DIR = ROOT / "assets" / "audio" / "voices" / "dog"

SAMPLE_RATE = 44100
WIN_MS = 20
WIN_SAMPLES = int(SAMPLE_RATE * WIN_MS / 1000)


def decode_mono_pcm(path: Path) -> list[int]:
    cmd = [
        "ffmpeg", "-v", "error",
        "-i", str(path),
        "-ac", "1", "-ar", str(SAMPLE_RATE),
        "-f", "s16le", "-",
    ]
    raw = subprocess.check_output(cmd)
    return list(struct.unpack(f"<{len(raw) // 2}h", raw))


def detect_bursts(samples: list[int]) -> list[dict]:
    # Compute 20ms RMS windows
    rms = []
    for i in range(0, len(samples) - WIN_SAMPLES, WIN_SAMPLES):
        seg = samples[i:i + WIN_SAMPLES]
        s2 = sum(x * x for x in seg) / WIN_SAMPLES
        rms.append(math.sqrt(s2))

    peak_rms = max(rms) if rms else 1.0
    # Threshold above breathy sighs (~14% of peak RMS)
    thresh = peak_rms * 0.14
    min_gap_wins = 4  # 80ms gap splits distinct vocal bursts

    bursts = []
    in_seg = False
    start_w = 0
    gap = 0
    for w, val in enumerate(rms):
        if val >= thresh:
            if not in_seg:
                in_seg = True
                start_w = w
            gap = 0
        elif in_seg:
            gap += 1
            if gap >= min_gap_wins:
                end_w = w - gap + 1
                bursts.append((start_w, end_w))
                in_seg = False
                gap = 0
    if in_seg:
        bursts.append((start_w, len(rms)))

    out = []
    for sw, ew in bursts:
        dur = (ew - sw) * (WIN_MS / 1000.0)
        seg_rms = rms[sw:ew]
        avg_e = sum(seg_rms) / max(1, len(seg_rms))
        max_e = max(seg_rms) if seg_rms else 0.0
        # Filter out tiny clicks (<0.12s) and weak breathy sighs (<22% peak)
        if dur < 0.12 or max_e < peak_rms * 0.22:
            continue
        out.append({
            "start": max(0.0, sw * (WIN_MS / 1000.0) - 0.02),
            "end": min(len(samples) / SAMPLE_RATE, ew * (WIN_MS / 1000.0) + 0.04),
            "dur": dur,
            "avg_e": avg_e,
            "max_e": max_e,
        })
    return out


def export_clip(src: Path, dst: Path, start: float, dur: float, max_out_sec: float) -> None:
    # Note: asetrate=44100*1.22 speeds up by 1.22x, so read slightly more source duration
    src_dur = min(dur, max_out_sec * 1.25)
    fade_start = max(0.06, min(src_dur / 1.22, max_out_sec) - 0.07)
    af = (
        "asetrate=44100*1.22,aresample=44100,"
        "silenceremove=start_periods=1:start_duration=0.005:start_threshold=-36dB,"
        "areverse,silenceremove=start_periods=1:start_duration=0.01:start_threshold=-40dB,areverse,"
        f"atrim=0:{max_out_sec:.2f},afade=t=out:st={fade_start:.2f}:d=0.07,"
        "loudnorm=I=-14:TP=-1.5:LRA=11"
    )
    DST_DIR.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg", "-y", "-loglevel", "error",
        "-ss", f"{start:.3f}", "-t", f"{src_dur:.3f}",
        "-i", str(src),
        "-af", af,
        "-ac", "1", "-ar", "44100", "-b:a", "112k",
        str(dst),
    ]
    subprocess.run(cmd, check=True)


def main() -> None:
    assert SRC.exists(), f"Missing dog source audio: {SRC}"
    samples = decode_mono_pcm(SRC)
    bursts = detect_bursts(samples)
    print(f"Detected {len(bursts)} energetic dog vocal bursts in {SRC.name}")

    # Pick 7 distinct bursts tailored by duration & energy:
    # 1) ko_1: longest energetic descending groan/howl (~0.80-1.05s post-pitch)
    used = set()
    def pick_best(filter_fn, score_fn):
        cands = [(i, b) for i, b in enumerate(bursts) if i not in used and filter_fn(b)]
        if not cands:
            cands = [(i, b) for i, b in enumerate(bursts) if i not in used]
        assert cands, "Not enough vocal bursts detected!"
        best_i, best_b = max(cands, key=lambda x: score_fn(x[1]))
        used.add(best_i)
        return best_b

    ko_1 = pick_best(lambda b: b["dur"] >= 0.75, lambda b: b["dur"] * b["avg_e"])
    # 2) heavy_1, heavy_2: punchier, louder yelps/growls (~0.40-0.85s raw -> 0.35-0.65s pitched)
    heavy_1 = pick_best(lambda b: 0.42 <= b["dur"] <= 0.90, lambda b: b["max_e"])
    heavy_2 = pick_best(lambda b: 0.42 <= b["dur"] <= 0.90, lambda b: b["max_e"])
    # 3) hit_1, hit_2: short, sharp yips/barks (~0.18-0.45s raw -> 0.18-0.35s pitched)
    hit_1 = pick_best(lambda b: 0.16 <= b["dur"] <= 0.48, lambda b: b["max_e"] / max(0.18, b["dur"]))
    hit_2 = pick_best(lambda b: 0.16 <= b["dur"] <= 0.48, lambda b: b["max_e"] / max(0.18, b["dur"]))
    # 4) attack_1, attack_2: snappy, energetic bark bursts (~0.22-0.52s raw -> 0.20-0.40s pitched)
    attack_1 = pick_best(lambda b: 0.20 <= b["dur"] <= 0.55, lambda b: b["avg_e"])
    attack_2 = pick_best(lambda b: 0.20 <= b["dur"] <= 0.55, lambda b: b["avg_e"])

    plan = [
        ("hit_1.mp3", hit_1, 0.35),
        ("hit_2.mp3", hit_2, 0.35),
        ("attack_1.mp3", attack_1, 0.40),
        ("attack_2.mp3", attack_2, 0.40),
        ("heavy_1.mp3", heavy_1, 0.65),
        ("heavy_2.mp3", heavy_2, 0.65),
        ("ko_1.mp3", ko_1, 1.05),
    ]
    for fname, b, max_s in plan:
        dst = DST_DIR / fname
        export_clip(SRC, dst, b["start"], b["end"] - b["start"], max_s)
        print(f"  {fname}: src {b['start']:.2f}s..{b['end']:.2f}s (dur {b['dur']:.2f}s) -> {dst.stat().st_size / 1024:.1f} KB")

    gitkeep = DST_DIR / ".gitkeep"
    if gitkeep.exists():
        gitkeep.unlink()
    print("DOG_VOICE_PACK_COMPLETE: 7/7 clips")


if __name__ == "__main__":
    main()
