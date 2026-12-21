import base64
import math
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

from google import genai


ROOT = Path(__file__).resolve().parent.parent
ENV_PATH = ROOT / ".env"
OUT_OGG = ROOT / "site" / "besiktas-sokak-loop.ogg"
OUT_MP3 = ROOT / "site" / "besiktas-sokak-loop.mp3"

PROMPT = (
    "Instrumental only, no vocals, no lyrics. Create an irresistibly catchy, warm, hypnotic "
    "60-second seamlessly loopable cozy indie-game exploration groove at 104 BPM in D major "
    "inspired by a sunny morning stroll through Beşiktaş, Istanbul: crisp nylon acoustic guitar "
    "fingerpicking melody, warm Rhodes electric piano chords, playful marimba and wooden kalimba "
    "arpeggios, subtle Mediterranean oud harmonic sparkles, soft brushed acoustic snare and warm "
    "upright bass groove. Uplifting, whimsical Stardew-meets-Bosphorus-cafe charm, steady rhythmic "
    "pulse from start to finish with zero abrupt silence or fade-out."
)


def load_api_key() -> str:
    env_vals: dict[str, str] = {}
    if ENV_PATH.exists():
        for raw_line in ENV_PATH.read_text(encoding="utf-8", errors="ignore").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k = k.strip()
            v = v.strip().strip('"').strip("'")
            if k in ("GEMINI_API_KEY_PAID", "GEMINI_API_KEY") and v:
                env_vals[k] = v
    key = (
        os.environ.get("GEMINI_API_KEY_PAID")
        or env_vals.get("GEMINI_API_KEY_PAID")
        or os.environ.get("GEMINI_API_KEY")
        or env_vals.get("GEMINI_API_KEY")
        or ""
    )
    if not key:
        raise RuntimeError("Missing GEMINI_API_KEY_PAID / GEMINI_API_KEY in environment or .env")
    return key


def run_cmd(cmd: list[str], capture: bool = False) -> subprocess.CompletedProcess[str]:
    return subprocess.run(cmd, check=True, text=True, capture_output=capture)


def get_duration(path: Path) -> float:
    res = run_cmd(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        capture=True,
    )
    return float(res.stdout.strip())


def detect_volume(path: Path) -> tuple[str, str]:
    res = subprocess.run(
        ["ffmpeg", "-hide_banner", "-i", str(path), "-af", "volumedetect", "-f", "null", "-"],
        text=True,
        capture_output=True,
        check=True,
    )
    mean_m = re.search(r"mean_volume:\s*([-\d.]+ dB)", res.stderr)
    max_m = re.search(r"max_volume:\s*([-\d.]+ dB)", res.stderr)
    return (mean_m.group(1) if mean_m else "unknown", max_m.group(1) if max_m else "unknown")


def build_seamless_loop(raw_audio: Path, out_wav: Path) -> float:
    tmp_dir = out_wav.parent
    trimmed = tmp_dir / "trimmed.wav"
    # Trim leading/trailing near-silence and normalize to 48kHz 16-bit stereo PCM
    run_cmd(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(raw_audio),
            "-af",
            (
                "silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.05,"
                "areverse,"
                "silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.05,"
                "areverse"
            ),
            "-ar",
            "48000",
            "-ac",
            "2",
            "-c:a",
            "pcm_s16le",
            str(trimmed),
        ]
    )

    with wave.open(str(trimmed), "rb") as wf:
        sr = wf.getframerate()
        nch = wf.getnchannels()
        sw = wf.getsampwidth()
        total_frames = wf.getnframes()
        raw_bytes = wf.readframes(total_frames)

    if sw != 2 or nch != 2:
        raise RuntimeError(f"Expected 16-bit stereo PCM, got {sw * 8}-bit {nch}ch")

    total_sec = total_frames / sr
    bar_sec = 4.0 * 60.0 / 104.0  # 2.307692s per 4/4 bar at 104 BPM
    xfade_sec = 1.8

    # Skip a short lead-in so we grab the steady groove, avoid any end fade-out
    lead_skip_sec = 2.0 if total_sec >= 52.0 else (1.0 if total_sec >= 42.0 else 0.0)
    usable_sec = total_sec - lead_skip_sec - xfade_sec - 0.5

    # Pick clean bar-aligned loop duration >= 32s (prefer 20 bars ~46.15s, else 16 bars ~36.92s)
    chosen_bars = 0
    for bars in (20, 18, 16, 14):
        if bars * bar_sec <= usable_sec:
            chosen_bars = bars
            break
    if chosen_bars == 0:
        # Fallback: take maximum safe duration leaving xfade overlap
        loop_sec = max(24.0, total_sec - xfade_sec - 0.5)
    else:
        loop_sec = chosen_bars * bar_sec

    start_frame = int(round(lead_skip_sec * sr))
    loop_frames = int(round(loop_sec * sr))
    xfade_frames = int(round(xfade_sec * sr))

    # Ensure bounds
    if start_frame + loop_frames + xfade_frames > total_frames:
        start_frame = max(0, total_frames - loop_frames - xfade_frames)
    if loop_frames <= xfade_frames or start_frame + loop_frames + xfade_frames > total_frames:
        loop_frames = total_frames - xfade_frames

    samples = struct.unpack(f"<{total_frames * 2}h", raw_bytes)
    base = start_frame * 2
    out_samples = [0] * (loop_frames * 2)

    # Equal-power crossfade: tail [loop_frames .. loop_frames + xfade_frames]
    # blended onto head [0 .. xfade_frames]
    half_pi = math.pi * 0.5
    for i in range(xfade_frames):
        t = i / float(xfade_frames)
        w_head = math.sin(half_pi * t)
        w_tail = math.cos(half_pi * t)
        hi = base + i * 2
        ti = base + (loop_frames + i) * 2
        l_val = int(round(samples[hi] * w_head + samples[ti] * w_tail))
        r_val = int(round(samples[hi + 1] * w_head + samples[ti + 1] * w_tail))
        out_samples[i * 2] = max(-32768, min(32767, l_val))
        out_samples[i * 2 + 1] = max(-32768, min(32767, r_val))

    # Copy middle body verbatim
    body_start = base + xfade_frames * 2
    body_end = base + loop_frames * 2
    out_samples[xfade_frames * 2 :] = samples[body_start:body_end]

    with wave.open(str(out_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(struct.pack(f"<{len(out_samples)}h", *out_samples))

    return loop_frames / sr


def main() -> int:
    api_key = load_api_key()
    client = genai.Client(api_key=api_key, http_options={"api_version": "v1beta", "timeout": 300_000})

    print("Calling lyria-4 (v1beta)...")
    res = client.interactions.create(
        model="lyria-4",
        input=PROMPT,
        response_format={"type": "audio", "mime_type": "audio/wav"},
    )

    audio = getattr(res, "output_audio", None)
    if not audio or not getattr(audio, "data", None):
        raise RuntimeError(f"lyria-4 returned no output_audio (status={getattr(res, 'status', 'unknown')})")

    raw_bytes = base64.b64decode(audio.data) if isinstance(audio.data, str) else bytes(audio.data)
    mime = getattr(audio, "mime_type", "audio/wav") or "audio/wav"
    ext = ".mp3" if "mpeg" in mime or "mp3" in mime else ".wav"

    tmp_dir = Path(tempfile.mkdtemp(prefix="pinset-lyria4-"))
    try:
        raw_path = tmp_dir / f"raw{ext}"
        raw_path.write_bytes(raw_bytes)
        raw_dur = get_duration(raw_path)
        print(f"RAW_OK mime={mime} bytes={len(raw_bytes)} duration={raw_dur:.2f}s")

        loop_wav = tmp_dir / "loop.wav"
        loop_dur = build_seamless_loop(raw_path, loop_wav)
        print(f"SEAMLESS_LOOP_WAV duration={loop_dur:.2f}s (1.8s equal-power crossfade)")

        norm_wav = tmp_dir / "loop_norm.wav"
        run_cmd(
            [
                "ffmpeg",
                "-y",
                "-hide_banner",
                "-loglevel",
                "error",
                "-i",
                str(loop_wav),
                "-af",
                "loudnorm=I=-16:TP=-1.5:LRA=11",
                "-ar",
                "48000",
                "-ac",
                "2",
                "-c:a",
                "pcm_s16le",
                str(norm_wav),
            ]
        )

        OUT_OGG.parent.mkdir(parents=True, exist_ok=True)
        run_cmd(
            [
                "ffmpeg",
                "-y",
                "-hide_banner",
                "-loglevel",
                "error",
                "-i",
                str(norm_wav),
                "-c:a",
                "libvorbis",
                "-q:a",
                "5",
                "-ar",
                "48000",
                "-ac",
                "2",
                str(OUT_OGG),
            ]
        )
        run_cmd(
            [
                "ffmpeg",
                "-y",
                "-hide_banner",
                "-loglevel",
                "error",
                "-i",
                str(norm_wav),
                "-c:a",
                "libmp3lame",
                "-b:a",
                "128k",
                "-ar",
                "48000",
                "-ac",
                "2",
                str(OUT_MP3),
            ]
        )

        for p in (OUT_OGG, OUT_MP3):
            dur = get_duration(p)
            mean_v, max_v = detect_volume(p)
            sz = p.stat().st_size
            print(f"OUT {p.relative_to(ROOT)} duration={dur:.2f}s size={sz / 1024:.1f}KB ({sz}B) mean={mean_v} max={max_v}")
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)

    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:
        print(f"ERROR: {type(exc).__name__}: {exc}", file=sys.stderr)
        sys.exit(1)
