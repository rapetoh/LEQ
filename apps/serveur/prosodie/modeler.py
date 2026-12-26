#!/usr/bin/env python3
"""Reshape a spoken line with Praat: narrow or widen its melody, slow it down.

Usage:
    python3 modeler.py --entree <in.wav> --sortie <out.wav> [--melodie 0.4] [--tempo 0.85]

« Le ton juste » plays one sentence in several registers that must measure apart (a flat one
under six semitones, a calm one slower than a conversation). The voice model is directed by
tags and follows them only so far, so a take that misses is reshaped here instead of being
said again and again: --melodie scales every pitch point's distance to the median, in
semitones (0.4 keeps 40 % of the movement, 1.3 widens it); --tempo scales the duration
(0.85 is 15 % slower). Overlap-add resynthesis, the voice's timbre unchanged.
"""

from __future__ import annotations

import argparse
import math
import sys

import parselmouth
from parselmouth.praat import call

F0_MIN_HZ = 60.0
F0_MAX_HZ = 500.0


def modeler(son: parselmouth.Sound, melodie: float, tempo: float) -> parselmouth.Sound:
    if son.n_channels > 1:
        son = son.convert_to_mono()
    manipulation = call(son, "To Manipulation", 0.01, F0_MIN_HZ, F0_MAX_HZ)
    if melodie != 1.0:
        tier = call(manipulation, "Extract pitch tier")
        n = call(tier, "Get number of points")
        points = [
            (call(tier, "Get time from index", i), call(tier, "Get value at index", i))
            for i in range(1, n + 1)
        ]
        valeurs = sorted(v for _, v in points if v > 0)
        if valeurs:
            mediane = valeurs[len(valeurs) // 2]
            nouveau = call(
                "Create PitchTier", "modele", son.xmin, son.xmax
            )
            for t, v in points:
                if v <= 0:
                    continue
                demi_tons = 12.0 * math.log2(v / mediane)
                call(nouveau, "Add point", t, mediane * 2.0 ** (demi_tons * melodie / 12.0))
            call([manipulation, nouveau], "Replace pitch tier")
    if tempo != 1.0:
        durees = call("Create DurationTier", "tempo", son.xmin, son.xmax)
        call(durees, "Add point", son.xmin, 1.0 / tempo)
        call([manipulation, durees], "Replace duration tier")
    return call(manipulation, "Get resynthesis (overlap-add)")


def principal(argv: list[str] | None = None) -> int:
    parseur = argparse.ArgumentParser(description="Mélodie et débit d'une réplique, avec Praat")
    parseur.add_argument("--entree", required=True)
    parseur.add_argument("--sortie", required=True)
    parseur.add_argument("--melodie", type=float, default=1.0)
    parseur.add_argument("--tempo", type=float, default=1.0)
    args = parseur.parse_args(argv)
    if not (0.0 <= args.melodie <= 2.0) or not (0.5 <= args.tempo <= 1.5):
        print("--melodie entre 0 et 2, --tempo entre 0,5 et 1,5", file=sys.stderr)
        return 2
    son = modeler(parselmouth.Sound(args.entree), args.melodie, args.tempo)
    son.save(args.sortie, "WAV")
    return 0


if __name__ == "__main__":
    sys.exit(principal())
