#!/usr/bin/env python3
"""Cuts the game's sound clips from the CC0 recordings in sources/ (credits in sources/CREDITS.md).

    python3 -I scripts/sound/build-clips.py

Needs macOS (afconvert reads and writes the compressed audio), numpy and scipy. Each clip is a cut,
or a small mix of cuts, levelled by its loudest 50 ms so the game can balance clips by gain alone.
"""

import subprocess
import tempfile
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / "src/client/sound/clips"
SR = 44100
TMP = Path(tempfile.mkdtemp())


def read(name):
    wav = TMP / f"{name}.wav"
    if not wav.exists():
        src = next((HERE / "sources").glob(f"{name}.*"))
        subprocess.run(["afconvert", "-f", "WAVE", "-d", f"LEI16@{SR}", "-c", "1", src, wav], check=True)
    return wavfile.read(wav)[1].astype(float) / 32768


def cut(name, start=0.0, end=None, rate=1.0, rate_end=None, low=60, high=None, fade_in=0.004, fade_out=0.06):
    """A piece of a source, in seconds. `rate` changes pitch and speed together, gliding to `rate_end`."""
    x = read(name)[int(start * SR) : None if end is None else int(end * SR)]
    x = sosfilt(butter(2, low, "highpass", fs=SR, output="sos"), x)
    if high:
        x = sosfilt(butter(2, high, "lowpass", fs=SR, output="sos"), x)
    r1 = rate if rate_end is None else rate_end
    n = int(len(x) / ((rate + r1) / 2))
    x = np.interp(np.cumsum(np.linspace(rate, r1, n)) - rate, np.arange(len(x)), x)
    a, b = int(fade_in * SR), int(fade_out * SR)
    x[:a] *= np.linspace(0, 1, a)
    x[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** 2
    return level(x)


def level(x, target=0.22, drive=1.0):
    h = int(0.05 * SR)
    frames = np.pad(x, (0, h))[: (len(x) // h + 1) * h].reshape(-1, h)
    x = x * target / np.sqrt((frames**2).mean(1)).max()
    return np.tanh(x * drive) / drive if drive > 1 else x


def mix(*parts):
    """Parts are (clip, seconds in, gain)."""
    out = np.zeros(max(int(at * SR) + len(x) for x, at, _ in parts))
    for x, at, gain in parts:
        i = int(at * SR)
        out[i : i + len(x)] += x * gain
    return level(out)


F = "freesound_"
arrow = [(0.325, 0.75), (2.93, 3.35), (6.22, 6.65)]
moo = (8.45, 9.85)

clips = {
    "creak": cut(F + "734609", 1.36, 1.95, rate=1.1, fade_in=0.05),
    "release-1": mix((cut(F + "394179", 0.09), 0, 1), (cut(F + "384918", 0.075, 0.5), 0, 0.5)),
    "release-2": mix((cut(F + "394179", 0.09, rate=0.92), 0, 0.6), (cut(F + "384918", 0.075, 0.5), 0, 0.9)),
    "whoosh": cut(F + "420670", 0.05, rate=0.9, low=120),
    **{
        f"hit-{i + 1}": mix(
            (cut(F + "521242", a, b), 0, 0.8), (cut(F + "321129", 0.235, 0.8, rate=1 + 0.06 * i), 0, 0.9)
        )
        for i, (a, b) in enumerate(arrow)
    },
    "thump": cut("impactSoft_heavy_001"),
    "dirt": mix((cut("impactSoft_heavy_003"), 0, 1), (cut("footstep_grass_001"), 0.01, 0.7)),
    "wings": cut(F + "543118", 0.19, 0.9, rate=1.1, low=150),
    "chirp": cut(F + "607242", 0.0, 0.7, rate=1.12, low=900),
    # Bully. All cattle: a cow's puff, a bison's huff, a cross bull and a cow lowing.
    "snort-1": cut(F + "513560", 15.24, 15.85, low=140, high=6000, fade_in=0.02, fade_out=0.2),
    "snort-2": cut(F + "867549", 1.74, 2.12, low=180, fade_in=0.03, fade_out=0.12),
    "sigh": cut(F + "513560", 15.2, 15.95, rate=0.8, rate_end=0.55, low=140, high=4500, fade_in=0.08, fade_out=0.5),
    "grunt": cut(F + "610801", 0.3, 0.72, rate=1.25, rate_end=1.05, low=90, fade_in=0.03, fade_out=0.15),
    "groan": cut(F + "513560", *moo, rate=0.95, rate_end=0.68, low=120, high=3500, fade_in=0.05, fade_out=0.4),
    "bellow": level(
        cut(F + "610801", 0.08, 1.3, rate=1.12, rate_end=1.3, low=90, fade_in=0.05, fade_out=0.2), 0.3, drive=2.2
    ),
    # Rises D E F# G for a bullseye; D to E for close; and slides F E Eb D for a miss.
    "win": mix((cut("jingles_STEEL10"), 0, 0.8), (cut("jingles_PIZZI10"), 0, 0.8)),
    "nice": cut("jingles_PIZZI08"),
    "lose": cut("jingles_PIZZI07"),
}

OUT.mkdir(parents=True, exist_ok=True)
for old in OUT.glob("*.m4a"):
    old.unlink()
for name, x in clips.items():
    peak = np.abs(x).max()
    if peak > 0.95:
        x = np.tanh(x / 0.95) * 0.95  # round off a hard transient rather than turn the whole clip down
    wav = TMP / f"out-{name}.wav"
    wavfile.write(wav, SR, (x * 32767).astype("int16"))
    subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b", "96000", wav, OUT / f"{name}.m4a"], check=True)
    print(f"{name:10} {len(x) / SR:5.2f}s  peak {peak:.2f}  {(OUT / f'{name}.m4a').stat().st_size / 1024:.0f} KB")
