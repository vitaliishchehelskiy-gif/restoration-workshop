"""Builds playgama/sounds from real recordings. Needs numpy and ffmpeg.

Usage: python3 tools/build-sounds.py <clone of github.com/facebookincubator/meta-open-sound>

Effects: Oculus Audio Pack 01 (CC BY 4.0). Notes and music: Meta Piano and Meta Nylon Guitar (CC0).
"""
import pathlib
import subprocess
import sys

import numpy as np

SRC = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(__file__).resolve().parent.parent / 'playgama' / 'sounds'
FX = SRC / 'corpora/oculus-audio-pack/ogg'
PIANO = SRC / 'systems/instruments/meta-piano/ogg'
GUITAR = SRC / 'systems/instruments/meta-nylon-guitar/ogg'
RATE = 44100
# Silence-free margin around every loop: the player loops between the margins, so MP3 padding is never heard.
MARGIN = 0.2
rng = np.random.default_rng(1907)


def read(path, channels=1, filters=None):
    extra = ['-af', filters] if filters else []
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), *extra, '-ac', str(channels), '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    data = np.frombuffer(raw, np.float32).astype(np.float64)
    return data if channels == 1 else data.reshape(-1, channels)


def write(name, data, bitrate='80k', peak=0.8):
    data = data * (peak / np.abs(data).max())
    channels = 1 if data.ndim == 1 else data.shape[1]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', str(channels), '-i', '-', '-map_metadata', '-1', '-b:a', bitrate, str(OUT / f'{name}.mp3')],
                   input=data.astype(np.float32).tobytes(), check=True)


def cut(source, length, start=0.0, filters=None, threshold=0.12):
    """The sound from its first loud moment after `start`."""
    data = read(FX / f'{source}.ogg', filters=filters)[int(start * RATE):]
    onset = max(0, int(np.argmax(np.abs(data) > threshold * np.abs(data).max())) - int(0.002 * RATE))
    data = data[onset:onset + int(length * RATE)].copy()
    fade = int(min(0.3, length * 0.4) * RATE)
    data[-fade:] *= np.linspace(1, 0, fade) ** 2
    data[:32] *= np.linspace(0, 1, 32)
    return data


def texture(sources, seconds=2.4, grain=0.16, keep=0.45, filters=None):
    """Even endless rubbing out of short strokes: many overlapping pieces of the loud parts."""
    size = int(grain * RATE)
    pieces = []
    for source in sources:
        data = read(FX / f'{source}.ogg', filters=filters)
        for at in range(0, len(data) - size, size // 8):
            piece = data[at:at + size]
            pieces.append((np.sqrt(np.mean(piece ** 2)), piece))
    pieces.sort(key=lambda p: -p[0])
    pieces = pieces[:max(12, int(len(pieces) * keep))]
    total = int(seconds * RATE)
    out = np.zeros(total)
    window = np.hanning(size)
    for at in range(0, total, size // 5):
        level, piece = pieces[rng.integers(len(pieces))]
        out[(at + np.arange(size)) % total] += piece * window / level
    return out


def loop(data):
    n = int(MARGIN * RATE)
    return np.concatenate([data[-n:], data, data[:n]])


def crossfaded(data, seconds, fade=0.4):
    n, f = int(seconds * RATE), int(fade * RATE)
    ramp = np.linspace(0, 1, f)
    out = data[:n].copy()
    out[:f] = out[:f] * np.sqrt(ramp) + data[n:n + f] * np.sqrt(1 - ramp)
    return out


# ---------------------------------------------------------------- notes

NAMES = {'C': 0, 'Cs': 1, 'D': 2, 'Ds': 3, 'E': 4, 'F': 5, 'Fs': 6, 'G': 7, 'Gs': 8, 'A': 9, 'As': 10, 'B': 11}


def midi(name):
    return NAMES[name[:-1]] + 12 * (int(name[-1]) + 1)


NOTE_OF = {midi(f'{n}{o}'): f'{n}{o}' for n in NAMES for o in range(9)}


def piano(note, velocity):
    return read(PIANO / f'INSPiano_Vel0{velocity}_{NOTE_OF[note]}_01.ogg', 2)


def guitar(note):
    found = sorted(GUITAR.glob(f'*Finger_{NOTE_OF[note]}_01.ogg'))
    return read(found[0], 2)


CHORDS = {'C': (48, (0, 7, 12, 16)), 'G/B': (47, (0, 8, 12, 15)), 'Am': (45, (0, 7, 12, 15)), 'Em': (40, (0, 7, 12, 15)), 'F': (41, (0, 7, 12, 16)),
          'C/E': (40, (0, 8, 15, 20)), 'Dm': (50, (0, 7, 12, 15)), 'G': (43, (0, 7, 12, 16))}
# An own tune for the workshop: a slow waltz of 32 bars; every bar has a chord and notes as (name, beat, beats).
SONG = [
    ('C', 'E5 0 2, G5 2 1'), ('G/B', 'D5 0 3'), ('Am', 'C5 0 2, E5 2 1'), ('Em', 'B4 0 3'),
    ('F', 'A4 0 1, C5 1 1, F5 2 1'), ('C/E', 'E5 0 2, C5 2 1'), ('Dm', 'D5 0 1, E5 1 1, F5 2 1'), ('G', 'D5 0 3'),
    ('C', 'E5 0 2, G5 2 1'), ('G/B', 'D5 0 2, G5 2 1'), ('Am', 'E5 0 2, C5 2 1'), ('Em', 'B4 0 2, G4 2 1'),
    ('F', 'A4 0 1, C5 1 1, F5 2 1'), ('G', 'D5 0 2, B4 2 1'), ('C', 'C5 0 3'), ('C', ''),
    ('Am', 'A5 0 2, G5 2 1'), ('Em', 'G5 0 2, E5 2 1'), ('F', 'F5 0 1, A5 1 1, G5 2 1'), ('C', 'E5 0 3'),
    ('Dm', 'F5 0 2, E5 2 1'), ('Am', 'C5 0 2, E5 2 1'), ('F', 'D5 0 1, C5 1 1, A4 2 1'), ('G', 'B4 0 3'),
    ('Am', 'A5 0 2, G5 2 1'), ('Em', 'G5 0 2, E5 2 1'), ('F', 'F5 0 1, A5 1 1, C6 2 1'), ('C', 'G5 0 3'),
    ('F', 'A5 0 1, G5 1 1, F5 2 1'), ('G', 'D5 0 1, E5 1 1, D5 2 1'), ('C', 'C5 0 3'), ('G', ''),
]
BEAT = 60 / 80


def music():
    total = int(len(SONG) * 3 * BEAT * RATE)
    out = np.zeros((total, 2))

    def put(sound, at, seconds, level):
        n = min(len(sound), int(seconds * RATE))
        body = sound[:n] * level
        fade = min(n, int(0.35 * RATE))
        body[-fade:] *= np.linspace(1, 0, fade)[:, None] ** 2
        # Tails run over the end into the beginning.
        out[(int(at * RATE) + np.arange(n)) % total] += body

    for bar, (chord, tune) in enumerate(SONG):
        start = bar * 3 * BEAT
        root, steps = CHORDS[chord]
        for i, step in enumerate((0, 1, 2, 3, 2, 1)):
            late = rng.uniform(0, 0.012)
            put(guitar(root + steps[step]), start + i * BEAT / 2 + late, 2.6 if i == 0 else 1.7, (0.85 if i == 0 else 0.55) * rng.uniform(0.9, 1.05))
        for item in filter(None, tune.split(', ')):
            name, beat, beats = item.split()
            put(piano(midi(name), 2), start + float(beat) * BEAT + rng.uniform(0, 0.015), float(beats) * BEAT + 1.1, 1.3)
    return out


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    shots = {
        'tap': cut('UIClick_WoodBack_OS_01', 0.16),
        'pickup': cut('UIClick_MetalBack_OS_01', 0.3),
        'ratchet': cut('MECHSwtch_SwitchSmallOff_OS_01', 0.09),
        'crack1': cut('BLLTShel_ShellCasingGrass_OS_01', 0.09),
        'crack2': cut('BLLTShel_ShellCasingGrass_OS_02', 0.09),
        'crack3': cut('FEETHmn_ShoeSnowWalk_OS_01', 0.09),
        'pop': cut('UIClick_CasualPopsBack_OS_01', 0.28),
        'snap': cut('UIClick_WoodClose_OS_01', 0.34),
        'boing': cut('TOONBoing_BounceCartoony_OS_03', 0.55),
        'whoosh1': cut('SWSH_Swoosh_OS_01', 0.45, threshold=0.05),
        'whoosh2': cut('SWSH_Swoosh_OS_05', 0.45, threshold=0.05),
        'clink1': cut('METLImpt_MetalObjDrop_OS_02', 0.5),
        'clink2': cut('FOODTware_SpoonDrop_OS_01', 0.5),
        'clink3': cut('OBJCoin_CoinDrop_OS_01', 0.6),
        'bubble1': cut('WATRBubl_WaterBubbles_LOOP_01', 0.2, 2.0),
        'bubble2': cut('WATRBubl_WaterBubbles_LOOP_01', 0.2, 9.0),
        'bubble3': cut('WATRBubl_WaterBubbles_LOOP_01', 0.2, 17.0),
        'tick': cut('CLOCKTick_ClockCreepy_OS_01', 0.12),
        'clang': cut('METLImpt_HammerAnvil_OS_01', 0.9),
        'thump': cut('FGHTImpt_PunchRegular_OS_01', 0.3, filters='lowpass=f=140,lowpass=f=140'),
        'coins': cut('OBJCoin_CoinsUI_LOOP_01', 0.6),
        'puff': cut('SWSH_Swoosh_OS_04', 0.5, threshold=0.05, filters='lowpass=f=1800'),
        'done': cut('MUSCStngr_LevelUpMallet_OS_01', 2.9),
    }
    for name, data in shots.items():
        write(name, data)

    loops = {
        'cloth': texture([f'CLOTHMvmt_ClothingMovement_OS_0{i}' for i in range(1, 5)]),
        'brush': texture(['VEGELeaf_MovementThroughBushes_OS_02', 'VEGELeaf_MovementThroughBushes_OS_03'], keep=0.2),
        'scraper': texture(['TOOLHand_WoodCutSaw_OS_01'], keep=0.3, filters='highpass=f=500'),
        'polish': texture(['OBJBag_KnapsackLeatherOpen_OS_01', 'OBJBag_KnapsackLeatherClose_OS_01', 'CLOTHMvmt_ClothingMovement_OS_04'], keep=0.3),
        'paint': texture(['PAPRHndl_BookPageTurns_OS_01'], keep=0.3),
        'static': crossfaded(read(FX / 'RAINInt_ForestCabinRain_LOOP_01.ogg')[5 * RATE:], 3),
        'motor': texture(['TOOLPowr_PowerTool_OS_04'], grain=0.25, keep=0.5),
        'purr': crossfaded(read(FX / 'VEHCar_CarEngineSlow_LOOP_01.ogg', filters='lowpass=f=500'), 2.5),
    }
    for name, data in loops.items():
        write(name, loop(data), peak=0.7)

    # Every fourth semitone; the notes between are bent by the player.
    for note in range(48, 101, 4):
        data = piano(note, 3).mean(axis=1)
        onset = max(0, int(np.argmax(np.abs(data) > 0.05 * np.abs(data).max())) - 60)
        data = data[onset:onset + int(2.2 * RATE)].copy()
        fade = int(0.8 * RATE)
        data[-fade:] *= np.linspace(1, 0, fade) ** 2
        write(f'note{note}', data)

    write('music', loop(music()), '112k', 0.75)


main()
