"""
Drop-in Voice Pack Processor for Bonk Kombat.
Scans _source_assets/voices/{male,female,dog}/ for any .wav or .mp3 files,
strips leading/trailing silence, normalizes loudness, caps max length by clip type
(hit/attack: 0.55s, heavy: 0.75s, ko: 1.10s), and outputs clean mono 44.1kHz MP3s
into assets/audio/voices/{pack}/.
"""
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC_ROOT = ROOT / "_source_assets" / "voices"
DST_ROOT = ROOT / "assets" / "audio" / "voices"

PACKS = ("male", "female", "dog")
EXTS = {".wav", ".mp3", ".ogg", ".flac", ".m4a"}


def max_duration_for(stem: str) -> float:
    low = stem.lower()
    if low.startswith("ko"):
        return 1.10
    if low.startswith("heavy"):
        return 0.75
    return 0.55


def process_clip(src: Path, dst: Path) -> None:
    max_sec = max_duration_for(src.stem)
    fade_start = max(0.05, max_sec - 0.08)
    af = (
        "silenceremove=start_periods=1:start_duration=0.005:start_threshold=-38dB,"
        "areverse,silenceremove=start_periods=1:start_duration=0.01:start_threshold=-42dB,areverse,"
        f"atrim=0:{max_sec:.2f},afade=t=out:st={fade_start:.2f}:d=0.08,"
        "loudnorm=I=-14:TP=-1.5:LRA=11"
    )
    dst.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg", "-y", "-loglevel", "error",
        "-i", str(src),
        "-af", af,
        "-ac", "1", "-ar", "44100", "-b:a", "112k",
        str(dst),
    ]
    subprocess.run(cmd, check=True)


def main() -> None:
    processed = 0
    for pack in PACKS:
        src_dir = SRC_ROOT / pack
        dst_dir = DST_ROOT / pack
        dst_dir.mkdir(parents=True, exist_ok=True)
        if not src_dir.exists():
            continue
        for src in sorted(src_dir.iterdir()):
            if src.is_file() and src.suffix.lower() in EXTS and not src.name.lower().startswith("bbc_"):
                dst = dst_dir / f"{src.stem}.mp3"
                process_clip(src, dst)
                print(f"OK: {src.relative_to(ROOT)} -> {dst.relative_to(ROOT)} ({dst.stat().st_size / 1024:.1f} KB)")
                processed += 1
    print(f"Done. Processed {processed} voice clip(s).")


if __name__ == "__main__":
    main()
