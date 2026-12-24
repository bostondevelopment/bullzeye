#!/usr/bin/env python3
"""Cuts the game's sound clips from the CC0 recordings in sources/ (credits in sources/CREDITS.md).

    python3 -I scripts/sound/build-clips.py          the clips the game plays
    python3 -I scripts/sound/build-clips.py --lab    the candidates heard only at #sound-lab

Needs macOS (afconvert reads and writes the compressed audio), numpy and scipy. Each clip is a cut,
or a small mix of cuts, levelled by its loudest 50 ms so the game can balance clips by gain alone.
"""

import hashlib
import json
import subprocess
import sys
import tempfile
import warnings
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = ROOT / "src/client/sound/clips"
LAB = ROOT / "src/client/sound/lab"
# Untouched downloads, still being auditioned. One that is chosen moves to sources/, with its credit.
ORIGINALS = ROOT / "docs/BullzEye_Sound_Research/originals"
SR = 44100
warnings.filterwarnings("ignore", message="Chunk")  # afconvert adds a filler chunk that scipy does not know
TMP = Path(tempfile.mkdtemp())


def original(name):
    found = [
        *(HERE / "sources").glob(f"{name}.*"),
        *(HERE / "sources").glob(f"freesound_{name}.*"),
        *ORIGINALS.glob(f"{name}__*"),
        *ORIGINALS.glob(f"{name}.*"),
    ]
    if not found:
        raise SystemExit(f"No recording for {name}")
    return found[0]


def read(name):
    wav = TMP / f"{name}.wav"
    if not wav.exists():
        src = original(name)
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


def clips():
    made = {
        "creak": cut(F + "734609", 1.36, 1.95, rate=1.1, fade_in=0.05),
        "release-1": mix((cut(F + "394179", 0.09), 0, 1), (cut(F + "384918", 0.075, 0.5), 0, 0.5)),
        "release-2": mix((cut(F + "394179", 0.09, rate=0.92), 0, 0.6), (cut(F + "384918", 0.075, 0.5), 0, 0.9)),
        **{
            f"hit-{i + 1}": mix(
                (cut(F + "521242", a, b), 0, 0.8), (cut(F + "321129", 0.235, 0.8, rate=1 + 0.06 * i), 0, 0.9)
            )
            for i, (a, b) in enumerate(arrow)
        },
        "wings": cut(F + "543118", 0.19, 0.9, rate=1.1, low=150),
        "chirp": cut(F + "607242", 0.0, 0.7, rate=1.12, low=900),
    }
    for slot, letter in PICKED.items():
        source, spans, _ = CANDIDATES[slot]["abc".index(letter)]
        for i, (start, end) in enumerate(spans):
            made[f"{slot}-{i + 1}" if len(spans) > 1 else slot] = take(source, start, end)
    return made


def write(folder, name, x):
    wav = TMP / f"out-{name}.wav"
    wavfile.write(wav, SR, (x * 32767).astype("int16"))
    out = folder / f"{name}.m4a"
    subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b", "96000", wav, out], check=True)
    print(f"{name:12} {len(x) / SR:5.2f}s  peak {np.abs(x).max():.2f}  {out.stat().st_size / 1024:.0f} KB")
    return out


def empty(folder):
    folder.mkdir(parents=True, exist_ok=True)
    for old in folder.glob("*.m4a"):
        old.unlink()


def build_game():
    empty(OUT)
    for name, x in clips().items():
        if np.abs(x).max() > 0.95:
            x = np.tanh(x / 0.95) * 0.95  # round off a hard transient rather than turn the whole clip down
        write(OUT, name, x)


FREESOUND = {
    "388036": ("arrow whoosh", "saturdaysoundguy"),
    "384908": ("Arrow Whoosh 1", "Ali_6868"),
    "384910": ("Arrow Flying 2", "Ali_6868"),
    "395443": ("Cartoon Fall", "plasterbrain"),
    "534956": ("ARROW_WOOD_IMPACT_SINGLE_ARCHERY_01", "JoeDinesSound"),
    "380641": ("Thump 1", "jameswrowles"),
    "813383": ("Horse steps on grass", "Luisa_Sanchez"),
    "813621": ("Footsteps - Dirt, Grass, Ground, Nature", "SecureSubset"),
    "319216": ("Stick into soft dirt", "worthahep88"),
    "319214": ("Sticks in dirt 2", "worthahep88"),
    "233129": ("Cow - Moo 2", "JarredGibb"),
    "233134": ("Cow - Moo 5", "JarredGibb"),
    "233138": ("Cow - Breath 1", "JarredGibb"),
    "233141": ("Cow - Moan 1", "JarredGibb"),
    "233143": ("Cow - Breath Multiple 3", "JarredGibb"),
    "233144": ("Cow - Breath Multiple 2", "JarredGibb"),
    "233146": ("Cow - Moan 2", "JarredGibb"),
    "692828": ("Woodblock-soft", "hollandm"),
    "452371": ("Small Bell", "steffcaffrey"),
    "790019": ("Clock Old Tick Sequence", "Nox_Sound"),
    "403001": ("Clock Tick (Tik Tak) Loop", "KaosMakinesi"),
    "220196": ("Click - Wooden 2", "GameAudio"),
    "51133": ("Clack", "RutgerMuller"),
    "321083": ("Wooden Click", "BenjaminNelan"),
}

# What the owner chose by ear in the sound lab on 24 December 2026. The rest of the candidates are there to compare.
# "poor" is the same recording as "lose", so the game plays that clip for both.
PICKED = {
    "whoosh": "b",
    "over": "b",
    "fall": "a",
    "accent": "a",
    "stomp": "a",
    "dirt": "a",
    "bellow": "a",
    "snort": "a",
    "grunt": "b",
    "groan": "b",
    "sigh": "a",
    "win": "b",
    "nice": "a",
    "lose": "a",
    "warn": "a",
    "tick": "a",
    "timeup": "a",
    "lock": "a",
    "great": "b",
    "fine": "a",
}

# slot -> choices in order (A, B, C). Each is a source, its takes as (start, end) in the source's own seconds, and
# the gain it starts at in the game. Bounds were measured from each waveform.
CANDIDATES = {
    "whoosh": [
        ("388036", [(20.50, 20.80)], 0.5),
        ("388036", [(5.76, 6.04)], 0.5),
        ("384908", [(0.0, 0.34)], 0.5),
    ],
    "over": [("384910", [(0.10, 0.34)], 0.35), ("388036", [(14.88, 15.12)], 0.35)],
    "fall": [("395443", [(1.00, 1.24)], 0.5), ("384910", [(0.01, 0.25)], 0.5)],
    "accent": [("534956", [(0.105, 0.42)], 0.75), ("380641", [(0.015, 0.292)], 0.75)],
    "stomp": [
        ("813383", [(1.99, 2.33), (1.53, 1.87)], 0.8),
        ("813621", [(0.02, 0.32), (2.98, 3.34)], 0.8),
    ],
    "dirt": [("319216", [(1.265, 1.565)], 0.9), ("319214", [(5.47, 5.80)], 0.9)],
    "bellow": [("233129", [(0.05, 1.62)], 0.85), ("233134", [(0.74, 2.14)], 0.85)],
    "snort": [
        ("233144", [(0.60, 0.92), (2.16, 2.48)], 0.85),
        ("233143", [(1.46, 1.80), (2.14, 2.60)], 0.85),
    ],
    "grunt": [("233143", [(0.66, 0.96)], 0.7), ("233141", [(0.37, 0.75)], 0.7)],
    "groan": [("233141", [(0.36, 1.26)], 0.65), ("233146", [(0.42, 1.80)], 0.65)],
    "sigh": [("233138", [(0.30, 0.94)], 0.75), ("233144", [(1.20, 1.90)], 0.75)],
    "win": [("jingles_PIZZI10", [(0, None)], 0.8), ("jingles_STEEL10", [(0, None)], 0.8)],
    "nice": [("jingles_STEEL08", [(0, None)], 0.6)],
    "lose": [("jingles_STEEL07", [(0, None)], 0.5)],
    "warn": [("692828", [(0, 0.30)], 0.3), ("452371", [(0, 0.35)], 0.3)],
    "tick": [
        ("790019", [(0.005, 0.12), (1.075, 1.19)], 0.32),
        ("403001", [(0.005, 0.10), (1.005, 1.10)], 0.32),
        ("321083", [(0, None)], 0.32),
    ],
    "timeup": [("452371", [(0, 0.70)], 0.6), ("51133", [(0, None)], 0.6)],
    "lock": [("220196", [(0, 0.18)], 0.5), ("51133", [(0, 0.18)], 0.5), ("321083", [(0, None)], 0.5)],
    "great": [(f"jingles_{n}", [(0, None)], 0.6) for n in ("STEEL01", "STEEL02", "PIZZI03")],
    "fine": [(f"jingles_{n}", [(0, None)], 0.55) for n in ("STEEL06", "STEEL14", "PIZZI01")],
    "poor": [(f"jingles_{n}", [(0, None)], 0.45) for n in ("PIZZI07", "STEEL07", "PIZZI12")],
}


# Recorded too loud: the tops of the waves are cut flat in the source itself.
CLIPPED = {"233129", "233134", "380641"}


def credit(source):
    if source in FREESOUND:
        title, author = FREESOUND[source]
        return {"title": title, "author": author, "url": f"https://freesound.org/s/{source}/"}
    return {"title": source, "author": "Kenney", "url": "https://kenney.nl/assets/music-jingles"}


def take(source, start, end):
    length = len(read(source)) / SR
    stop = length if end is None else min(end, length)
    x = cut(source, start, stop, low=60, fade_in=0.002, fade_out=min(0.12, (stop - start) * 0.35))
    return x * min(1, 0.89 / np.abs(x).max())  # turned down, never squashed: these are heard as recorded


def build_lab():
    folder = LAB / "clips"
    empty(folder)
    listed = []
    for slot, choices in CANDIDATES.items():
        for letter, (source, spans, gain) in zip("abc", choices):
            takes = []
            for i, (start, end) in enumerate(spans):
                x = take(source, start, end)
                out = write(folder, f"{slot}-{letter}{i + 1}", x)
                takes.append(
                    {
                        "file": out.name,
                        "start": start,
                        "end": round(min(end or 1e9, len(read(source)) / SR), 3),
                        "seconds": round(len(x) / SR, 3),
                        "bytes": out.stat().st_size,
                    }
                )
            src = original(source)
            listed.append(
                {
                    "id": f"{slot}-{letter}",
                    "slot": slot,
                    "gain": gain,
                    **credit(source),
                    "license": "CC0 1.0",
                    "checked": "2026-12-24",
                    "original": src.name,
                    "sha256": hashlib.sha256(src.read_bytes()).hexdigest(),
                    "sourceSeconds": round(len(read(source)) / SR, 3),
                    "status": "in the game" if PICKED.get(slot) == letter or (slot, letter) == ("poor", "b") else "not chosen",
                    **({"note": "clipped in the source recording"} if source in CLIPPED else {}),
                    "takes": takes,
                }
            )
    (LAB / "candidates.json").write_text(json.dumps(listed, indent=2) + "\n")


if __name__ == "__main__":
    build_lab() if "--lab" in sys.argv else build_game()
