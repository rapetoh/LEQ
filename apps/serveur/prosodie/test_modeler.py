"""pytest for modeler.py: a gliding tone keeps its median and loses the asked share of its
movement, the tempo stretches the duration, and the CLI refuses factors out of range."""

import math
import subprocess
import sys
from pathlib import Path

import numpy as np
import parselmouth

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))

import modeler  # noqa: E402

FREQUENCE_HZ = 16000


def glissando(duree_s: float, debut_hz: float, fin_hz: float) -> parselmouth.Sound:
    """A tone rising from one pitch to another, with a few harmonics, like a voice."""
    t = np.arange(int(duree_s * FREQUENCE_HZ)) / FREQUENCE_HZ
    f = debut_hz * (fin_hz / debut_hz) ** (t / duree_s)
    phase = 2 * math.pi * np.cumsum(f) / FREQUENCE_HZ
    onde = sum(np.sin(k * phase) / k for k in range(1, 5))
    return parselmouth.Sound(0.3 * onde / np.max(np.abs(onde)), sampling_frequency=FREQUENCE_HZ)


def etendue_demi_tons(son: parselmouth.Sound) -> tuple[float, float]:
    """The 5th to 95th percentile range of the pitch, in semitones, and its median in Hz."""
    f0 = son.to_pitch(time_step=0.01, pitch_floor=60, pitch_ceiling=500).selected_array["frequency"]
    voisees = f0[f0 > 0]
    bas, haut = np.percentile(voisees, [5, 95])
    return 12 * math.log2(haut / bas), float(np.median(voisees))


def test_melody_is_narrowed_around_its_median() -> None:
    son = glissando(2.0, 150.0, 300.0)
    avant, mediane_avant = etendue_demi_tons(son)
    apres, mediane_apres = etendue_demi_tons(modeler.modeler(son, 0.4, 1.0))
    assert avant > 9.0
    assert abs(apres - 0.4 * avant) < 1.5
    assert abs(12 * math.log2(mediane_apres / mediane_avant)) < 1.0


def test_tempo_stretches_the_duration() -> None:
    son = glissando(2.0, 150.0, 200.0)
    lent = modeler.modeler(son, 1.0, 0.8)
    assert abs(lent.duration - 2.5) < 0.05


def test_cli_writes_a_wav_and_refuses_factors_out_of_range(tmp_path: Path) -> None:
    entree = tmp_path / "entree.wav"
    sortie = tmp_path / "sortie.wav"
    glissando(1.0, 150.0, 250.0).save(str(entree), "WAV")
    script = str(ICI / "modeler.py")
    ok = subprocess.run(
        [sys.executable, script, "--entree", str(entree), "--sortie", str(sortie), "--melodie", "0.5"],
        capture_output=True,
    )
    assert ok.returncode == 0
    assert parselmouth.Sound(str(sortie)).duration > 0.9
    refus = subprocess.run(
        [sys.executable, script, "--entree", str(entree), "--sortie", str(sortie), "--tempo", "3"],
        capture_output=True,
    )
    assert refus.returncode == 2
