"""Packs the driver that tools/people/driver.py made into assets/people: driver.bin and two pictures each for the cockpit (cab) and the whole person (man).

python3 tools/people/pack_driver.py <folder with drv_*.np*>
"""
import json
import sys
from pathlib import Path
import numpy as np
from PIL import Image

raw, out = Path(sys.argv[1]), Path('assets/people')
head, parts, at = {'scale': 1.2, 'shapes': {}}, [], 0

def add(a):
    """Adds numbers to the file and says where they start."""
    global at
    b = a.tobytes()
    b += b'\0' * (-len(b) % 4)
    parts.append(b)
    here, at = at, at + len(b)
    return here

srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055)
four = lambda a: np.c_[a, np.zeros(len(a), a.dtype)]
def outward(p, n, tri):
    """Triangles are only seen from one side: turns those that look away from their points' normals."""
    face = np.cross(p[tri[:, 1]] - p[tri[:, 0]], p[tri[:, 2]] - p[tri[:, 0]])
    wrong = (face * n[tri].sum(1)).sum(1) < 0
    tri = tri.copy(); tri[wrong] = tri[wrong][:, [0, 2, 1]]
    if wrong.mean() > .02: print('turned', round(float(wrong.mean()), 2))
    return tri
# Everything looks to +z and the game to -z. Only the sleeve has its own axis.
# One mesh for what moves together.
SETS = {'bare': {'handL': ['hand']}, 'cab': {'gloveL': ['gloveL'], 'gloveR': ['gloveR'], 'sleeve': ['sleeve'], 'wheel': None}, 'man': {'man': ['gloveL', 'gloveR', 'suit', 'helmet', 'neck', 'wheel']}}
for q, sets in SETS.items():
    d = np.load(raw / f'drv_{q}.npz')
    names = [k[len(q) + 1:-2] for k in d.files if k.startswith(q + '_') and k.endswith('_i')]
    for name, of in sets.items():
        of = of or [n for n in names if n not in ('gloveL', 'gloveR', 'sleeve')]
        P, N, T, K, I, n0 = [], [], [], [], [], 0
        for n in of:
            turn = 1 if n == 'sleeve' else np.array([-1, 1, -1])
            p = d[f'{q}_{n}_p']
            P.append(p * turn); N.append(d[f'{q}_{n}_n'] * turn); T.append(d[f'{q}_{n}_uv'])
            K.append(np.tile(d[f'{q}_{n}_kind'], (len(p), 1))); I.append(outward(p, d[f'{q}_{n}_n'], d[f'{q}_{n}_i']) + n0); n0 += len(p)
        P, N, T, K, I = (np.concatenate(x) for x in (P, N, T, K, I))
        if q == 'man':
            P = P - d['eye'] * [-1, 1, -1]                 # the eyes are the middle
        head['shapes'][name] = dict(
            points=len(P), corners=int(I.size), position=add(four(np.round(P / 1.2 * 32767).astype('<i2'))), normal=add(four(np.round(N * 127).astype('i1'))),
            uv=add(np.round((T.clip(0, 1) * [1, -1] + [0, 1]) * 65535).astype('<u2')), kind=add(np.c_[K, 0 * K].astype('u1')), index=add(I.astype('<u2').ravel()))
    for k, file in (('col', q), ('nor', q + '_bump')):
        a = np.load(raw / f'drv_{q}_{k}.npy').astype('f4').clip(0, 1)
        if q == 'bare' and k == 'col':                     # how rough the skin is goes where others are see-through
            a = np.dstack([srgb(a), np.load(raw / 'drv_bare_rough.npy').astype('f4')[..., :1].clip(0, 1)])
        elif k == 'col':
            a = srgb(a)
        Image.fromarray((a * 255 + .5).astype('u1')).save(out / f'{file}.webp', quality=88, method=6, exact=True)
    if q == 'cab':
        head['wrist'] = (d['wrist'] * [-1, 1, -1]).round(4).tolist()
text = json.dumps(head, separators=(',', ':')).encode()
text += b' ' * (-len(text) % 4)
(out / 'driver.bin').write_bytes(len(text).to_bytes(4, 'little') + text + b''.join(parts))
print({f.name: f.stat().st_size // 1024 for f in out.iterdir()}, 'KB')
