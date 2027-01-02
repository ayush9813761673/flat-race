"""Cuts the sounds of the engines from recordings on freesound.org (all CC0, see CREDITS.md).

python3 tools/sound/engines.py <folder with <number>.mp3>      writes assets/sound/engine_*.mp3 and src/audio/tapes.js
A recording of an engine that revs up is followed turn by turn and played back at a few steady speeds, each a loop of whole
cycles. The game blends the two loops nearest to the speed of the engine. All loops start at the same point of the cycle.
A click at the start of every file tells the game where the sound begins: each decoder adds its own short silence.
"""
import json
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np

R, CLICK, FIRST, MORE = 44100, 2205, 6615, 1323
# fires: how often the tracked note sounds in one cycle of four strokes (two turns).
# note: how much of what every cycle has in common is added: it lifts the engine out of the noise of the hall. bright: where the hiss above it gets softer, in Hz
# parts: [recording, from, to, lowest and highest note, where the note roughly is at some seconds, harmonics to follow it by, [speeds in turns a minute]]
ENGINES = {
    'flat4': (4, 1.1, 1800, [(162506, 0, 1.8, 36, 54, [(0, 44), (1.8, 44)], (1, 2, 4), [1300]), (183654, 4, 23.2, 50, 262, [(0, 64), (8.8, 130), (13.9, 196), (19.2, 246)], (1, 2, 3), [2050, 2450, 2950, 3500, 4200, 5000, 5900, 6900])]),
    'six': (6, .5, 4000, [(185151, 22.6, 25.2, 44, 70, [(0, 54), (2.6, 57)], (1, 2, 3), [1110]), (496171, 1.9, 4.15, 92, 225, [(0, 103), (.6, 118), (.8, 114), (1.24, 140), (2.25, 212)], (1, 2), [2250, 2700]),
        (496171, 11, 25.4, 130, 440, [(0, 153), (7.2, 180), (14.4, 414)], (1, 2, 3), [3150, 3700, 4400, 5200, 6100, 7100, 8000])]),
    'eight': (8, .4, 6000, [(113204, 0, 4.8, 38, 52, [(0, 45), (4.8, 44.5)], (1, 2, 3, 4), [680]),  (113204, 24.4, 27.4, 60, 280, [(0, 260), (1.2, 180), (1.8, 145), (2.45, 115), (3, 80)], (1,), [1700, 2100]), (113204, 28.3, 33.2, 100, 300, [(0, 100), (.55, 222), (1.25, 178), (2, 178), (2.35, 250), (2.8, 252), (3.4, 207), (4, 258), (4.7, 265), (4.9, 255)], (1,), [2670, 3150, 3900]),
        (177184, 97.6, 104.1, 280, 560, [(0, 320), (6.5, 515)], (1,), [5050, 5650, 6300, 7000, 7600])]),
    'ten': (5, .2, 9000, [(457560, 0, 3.5, 44, 340, [(0, 50), (.66, 50), (.85, 70), (1.77, 152), (3.5, 316)], (1, 2, 3), [1230, 1850, 2500, 3200, 4000, 4950]), (457560, 3.95, 5.7, 200, 345, [(0, 232), (1.75, 324)], (1, 2, 3), [5850, 6600, 7300])]),
}

def read(path, a, b):
    x = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ss', str(a), '-to', str(b), '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(x, '<f4').astype('f8')
def track(y, lo, hi, where, harm):
    """The note every 10 ms: the best path through how loud each note and its harmonics are."""
    hop, N = 441, 4096
    pad, w, n = np.pad(y, (N // 2, N // 2)), np.hanning(N), len(y) // hop
    S = np.abs(np.fft.rfft(np.stack([pad[i * hop:i * hop + N] * w for i in range(n)]), 4 * N))
    S = np.log1p(S / np.median(S, axis=1, keepdims=True) / 3)
    F = np.exp(np.arange(np.log(lo), np.log(hi), .004)); df = R / (4 * N)
    C = sum(S[:, (F * h / df).round().astype(int)] / np.sqrt(h) for h in harm)
    guide = np.interp(np.arange(n) / 100, *np.array(where).T)
    C -= np.maximum(0, np.abs(np.log(F[None] / guide[:, None])) - .14) * 60
    steps = np.arange(-7, 8); V = C[0].copy(); P = np.zeros(C.shape, int); every = np.arange(len(F))
    for i in range(1, n):
        T = np.full((len(steps), len(F)), -1e9)
        for j, o in enumerate(steps):
            a, b = max(0, -o), min(len(F), len(F) - o); T[j, a:b] = V[a + o:b + o] - abs(o) * .5
        k = T.argmax(0); P[i] = np.clip(every + steps[k], 0, len(F) - 1); V = T[k, every] + C[i]
    q = [V.argmax()]
    for i in range(n - 1, 0, -1): q.append(P[i][q[-1]])
    return F[np.array(q[::-1])]
def turns(y, f):
    """How often the note has sounded at every sample: the tracked note, then corrected by listening to the note itself."""
    k = np.hanning(17); smooth = np.convolve(np.pad(f, 8, 'edge'), k / k.sum(), 'valid')
    p = np.cumsum(np.interp(np.arange(len(y)) / 441, np.arange(len(smooth)), smooth)) / R
    for wide in (14, 14, 10):
        z = y * np.exp(-2j * np.pi * p); h = np.hanning(int(R / wide)); h /= h.sum(); n = 1 << int(np.ceil(np.log2(len(z) + len(h))))
        z = np.fft.ifft(np.fft.fft(z, n) * np.fft.fft(h, n))[len(h) // 2:len(h) // 2 + len(y)]
        p = p + np.unwrap(np.angle(z)) / 2 / np.pi
    return p
def highpass(y, f):
    F = np.fft.rfft(y); w = np.fft.rfftfreq(len(y), 1 / R); return np.fft.irfft(F * (w / f) ** 4 / (1 + (w / f) ** 4), len(y))
level = lambda a: np.sqrt((a ** 2).mean())

def make(job):
    (name, (fires, note, bright, parts)), raw, out = job; loops, last, told = [], None, []
    for n, a, b, lo, hi, where, harm, speeds in parts:
        y = highpass(read(raw / f'{n}.mp3', a, b), 32); p = turns(y, track(y, lo, hi, where, harm)) / fires; p -= p[0]
        k = int(.12 * R); rpm = np.convolve(np.gradient(p), np.ones(k) / k, 'same') * R * 120; rpm[:k] = rpm[k]; rpm[-k:] = rpm[-k - 1]
        if '-v' in sys.argv: told.append(' '.join(f'{v:.0f}' for v in rpm[::R // 2]))
        told.append(f'{n}: {rpm[k]:.0f} to {rpm[-k - 1]:.0f}')
        # Every sample of the cycle, whatever the speed was then.
        at = lambda c: np.interp(c, p, np.arange(len(p)))
        for r in speeds:
            mid = int(np.abs(rpm - r).argmin()); long = R * 120 / r
            for far in (.1, .15, .2, .26, .32):       # where the engine revs up fast, a wider piece
                near = np.abs(np.log(rpm / r)) < far; i = j = mid
                while i > 0 and near[i - 1] and mid - i < .62 * R: i -= 1
                while j < len(y) - 2 and near[j + 1] and j - mid < .62 * R: j += 1
                c0, c1 = int(np.ceil(p[i])), int(np.floor(p[j])); fade = max(1, round((c1 - c0) * .22)); M = c1 - c0 - fade
                if M >= 5 and M * long > .3 * R: break
            assert M >= 3, (name, r, M, rpm[::R // 4].round())
            t = at(c0 + np.arange(int((M + fade) * long)) / long); i0 = np.clip(t.astype(int), 1, len(y) - 3); u = t - i0
            A, B, C, D = y[i0 - 1], y[i0], y[i0 + 1], y[i0 + 2]
            x = B + .5 * u * (C - A + u * (2 * A - 5 * B + 4 * C - D + u * (3 * (B - C) + D - A)))
            size = M * long; whole = int(size); f = int(fade * long); k = np.linspace(0, 1, f, endpoint=False) ** .75, np.linspace(1, 0, f, endpoint=False) ** .75
            x = x / level(x); tail = np.interp(size + np.arange(f), np.arange(len(x)), x); x = x[:whole].copy(); x[:f] = x[:f] * k[0] + tail * k[1]
            s = np.arange(whole); one = np.mean([np.interp((c + np.arange(4096) / 4096) * long, s, x) for c in range(M)], 0); x = x + note * np.interp(s / long % 1, np.arange(4097) / 4096, np.append(one, one[0]))
            F = np.fft.rfft(x); w = np.fft.rfftfreq(len(x), 1 / R) / bright; x = np.fft.irfft(F / np.sqrt(1 + w ** 2), len(x))
            loops.append([r, x, M, size])
    # Parts of different recordings: turn each loop so that it fits the one before.
    one = lambda l: np.mean([np.interp((c + np.arange(1024) / 1024) * l[3] / l[2], np.arange(len(l[1])), l[1]) for c in range(l[2])], 0)
    for was, now in zip(loops, loops[1:]):
        a, b = np.fft.rfft(one(was)), np.fft.rfft(one(now)); a[40:] = b[40:] = 0; x = np.fft.irfft(a * b.conj()); best = x.argmax() / 1024; now.append(best)
        fit = x.max() / (level(np.fft.irfft(a)) * level(np.fft.irfft(b)) * 1024); told.append(f'{now[0]}: turned {best:.2f} fit {fit:.2f}')
        if best > .004 and best < .996:
            s = np.arange(len(now[1])) - best * now[3] / now[2]; now[1] = np.interp(s % now[3], np.arange(len(now[1]) + 1), np.append(now[1], now[1][0]))
    file = [np.zeros(FIRST)]; file[0][CLICK] = .9; table, start = [], FIRST
    for r, x, M, size, *_ in loops:
        x = x / level(x) * .16; peak = np.abs(x).max(); x = np.tanh(x * 1.2) / 1.2; s = np.arange(-MORE, int(size) + MORE) % size
        file.append(np.interp(s, np.arange(len(x) + 1), np.append(x, x[0]))); table.append([r, round((start + MORE - CLICK) / R, 6), M]); start += len(s); told.append(f'{r}: {M} cycles {size / R:.2f} s peak {peak:.2f}')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '112k', '-map_metadata', '-1', out / f'engine_{name}.mp3'], input=np.concatenate(file + [np.zeros(2205)]).astype('<f4').tobytes(), check=True)
    return name, table, told, (out / f'engine_{name}.mp3').stat().st_size

if __name__ == '__main__':
    raw, out = Path(sys.argv[1]), Path('assets/sound')
    with ProcessPoolExecutor(4) as ex: done = list(ex.map(make, [(e, raw, out) for e in ENGINES.items()]))
    for name, _, told, size in done: print(name, size // 1024, 'KB\n  ', '\n   '.join(told))
    Path('src/audio/tapes.js').write_text('// Made by tools/sound/engines.py: the loops in assets/sound/engine_*.mp3. [turns a minute, seconds after the click, cycles of four strokes]\nexport const TAPES = {\n' + ''.join(f'  {n}: {json.dumps(t)},\n' for n, t, *_ in done) + '};\n')
