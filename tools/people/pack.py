"""Packs the people that tools/people/finish.py made into assets/people: people.bin (three shapes of each) and two pictures.

python3 tools/people/pack.py <folder with out_*.npz and bake_*.npy> name ...
"""
import json
import sys
from pathlib import Path
import numpy as np
from PIL import Image

raw, names = Path(sys.argv[1]), sys.argv[2:]
out = Path('assets/people')
out.mkdir(parents=True, exist_ok=True)
ACROSS = 4
size = np.load(raw / f'bake_{names[0]}_col.npy').shape[0]
down = -(-len(names) // ACROSS)
sheets = {k: np.zeros((down * size, ACROSS * size, 3), 'f4') for k in ('col', 'nor')}
parts, head, at = [], {'names': names, 'scale': 1 / 12000, 'shapes': {}}, 0

def add(a):
    """Adds numbers to the file and says where they start."""
    global at
    b = a.tobytes()
    b += b'\0' * (-len(b) % 4)
    parts.append(b)
    here, at = at, at + len(b)
    return here

turn = np.array([-1, 1, -1])            # the game's people look to -z
for i, n in enumerate(names):
    col, row = i % ACROSS, i // ACROSS
    for k in sheets:
        sheets[k][row * size:(row + 1) * size, col * size:(col + 1) * size] = np.load(raw / f'bake_{n}_{k}.npy')
    d = np.load(raw / f'out_{n}.npz')
    for lod in ('near', 'mid', 'far'):
        p, b, t = (np.round(d[f'{lod}_{k}'] * turn * 12000).clip(-32767, 32767).astype('<i2') for k in 'pbt')
        four = lambda a: np.c_[a, np.zeros(len(a), a.dtype)]
        uv = (d[f'{lod}_uv'].clip(0, 1) * [1, -1] + [0, 1] + [col, row]) / [ACROSS, down]
        head['shapes'][f'{n} {lod}'] = dict(
            points=len(p), corners=int(d[f'{lod}_i'].size), position=add(four(p)), other=add(four(b)), third=add(four(t)),
            normal=add(four(np.round(d[f'{lod}_n'] * turn * 127).astype('i1'))), uv=add(np.round(uv * 65535).astype('<u2')),
            kind=add(d[f'{lod}_k']), index=add(d[f'{lod}_i'].astype('<u2').ravel()))
text = json.dumps(head, separators=(',', ':')).encode()
text += b' ' * (-len(text) % 4)
(out / 'people.bin').write_bytes(len(text).to_bytes(4, 'little') + text + b''.join(parts))
srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055)
Image.fromarray((srgb(sheets['col'].clip(0, 1)) * 255 + .5).astype('u1')).save(out / 'people.webp', quality=86, method=6)
Image.fromarray((sheets['nor'].clip(0, 1) * 255 + .5).astype('u1')).save(out / 'people_bump.webp', quality=82, method=6)
print({f.name: f.stat().st_size // 1024 for f in out.iterdir()}, 'KB')
