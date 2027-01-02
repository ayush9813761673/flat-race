"""Cuts the game's sounds of places and people from recordings on freesound.org (all CC0, see CREDITS.md).

python3 tools/sound/make.py <folder with <number>.mp3>      writes assets/sound
Loops have a tenth of a second more at each end, so that the gap an mp3 begins with is never heard.
"""
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np

raw, out, RATE, MORE = Path(sys.argv[1]), Path('assets/sound'), 44100, 0.1
# name: seconds, loudness, [(recording, from second, part of the whole, lowest pitch)]
LOOPS = {
    'roar': (12, -17, [(130568, 2, 1, 90), (397434, 2, .8, 90)]),
    'crowd': (20, -22, [(834339, 4, 1, 130), (741283, 10, .9, 130), (634880, 5, .7, 130)]),
    'woods': (26, -25, [(427769, 30, 1, 260), (832629, 10, .45, 130)]),
    'sea': (26, -23, [(518637, 20, 1, 60), (462462, 2, .5, 300)]),
    'crickets': (18, -28, [(440574, 20, 1, 400), (425425, 20, .7, 400)]),
    'winter': (26, -25, [(574284, 15, 1, 90), (117136, 8, .55, 60)]),
    'desert': (22, -26, [(457159, 20, 1, 70), (515055, 0, .16, 500)]),
    'bells': (26, -24, [(253317, 8, 1, 150), (679753, 2, .5, 120)]),
    'city': (26, -25, [(330427, 20, 1, 50), (197211, 20, .7, 50)]),
    'docks': (26, -25, [(501340, 54, 1, 60), (648656, 20, .7, 80)]),
    'rain': (18, -24, [(688197, 20, 1, 150)]),
}
# name: recording, from, to, loudness of its loudest half second, lowest pitch
CALLS = {
    'shout1': (32260, 0, 4.6, -17, 150), 'shout2': (365132, .4, 7, -17, 150), 'shout3': (221567, 0, 6.5, -17, 120), 'shout4': (346689, 4.2, 10, -17, 120),
    'raven': (527814, 31, 36.5, -20, 300), 'crow': (406818, 3.4, 7.6, -21, 400), 'owl': (465697, 0, 4.3, -21, 150), 'gull': (462462, 1, 8, -21, 400),
    'horn': (507471, 1, 8, -19, 40), 'siren': (658724, 0, 15, -24, 250), 'thunder': (572432, 24.5, 35, -17, 30),
}

def read(n, start, long, low):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(start), '-i', raw / f'{n}.mp3', '-t', str(long), '-af', f'highpass=f={low},highpass=f={low}', '-ac', '2', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    a = np.frombuffer(b, '<f4').reshape(-1, 2)
    assert len(a) >= (long - .1) * RATE, (n, start, long, len(a) / RATE)
    return np.pad(a, ((0, max(0, int(long * RATE) - len(a))), (0, 0)))[:int(long * RATE)]
level = lambda a: np.sqrt((a ** 2).mean())
def write(name, a, rate):
    a = np.tanh(a * 1.1) / 1.1             # the loudest peaks become round
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', str(a.shape[1]), '-i', '-', '-c:a', 'libmp3lame', '-b:a', rate, '-map_metadata', '-1', out / f'{name}.mp3'], input=a.astype('<f4').tobytes(), check=True)
    return f'{name} {len(a) / RATE:.1f} s, {20 * np.log10(level(a)):.0f} dB, peak {np.abs(a).max():.2f}, {(out / f"{name}.mp3").stat().st_size // 1024} KB'

def loop(name):
    long, loud, layers = LOOPS[name]; mix, n, x = 0, int(long * RATE), int(2 * RATE)
    for number, start, part, low in layers:
        a = read(number, start, long + 2, low); k = np.linspace(0, np.pi / 2, x)[:, None]; b = a[:n].copy(); b[:x] = a[:x] * np.sin(k) + a[n:n + x] * np.cos(k)       # the end flows into the beginning
        mix = mix + b / level(b) * part
    mix *= 10 ** (loud / 20) / level(mix); m = int(MORE * RATE)
    return write(name, np.concatenate([mix[-m:], mix, mix[:m]]), '80k')
def call(name):
    number, a, b, loud, low = CALLS[name]; x = read(number, a, b - a, low).mean(1, keepdims=True); h = RATE // 2
    x = x * 10 ** (loud / 20) / max(level(x[i:i + h]) for i in range(0, len(x) - h, h // 2)); f = np.minimum(1, np.arange(len(x)) / (.03 * RATE)) * np.minimum(1, np.arange(len(x))[::-1] / (min(1.2, (b - a) * .3) * RATE))
    return write(name, x * f[:, None], '64k')
out.mkdir(parents=True, exist_ok=True)
with ThreadPoolExecutor(4) as ex: print(*ex.map(lambda n: loop(n) if n in LOOPS else call(n), [*LOOPS, *CALLS]), sep='\n')
