"""Packs the rocks that tools/rocks.html thinned out into assets/plants: two shapes each, and the pictures of the scans.

python3 tools/rocks.py <folder with rock_*.json> <folder with the models of Poly Haven>
"""
import json
import sys
from pathlib import Path
import numpy as np
from PIL import Image

raw, models = map(Path, sys.argv[1:3])
out = Path('assets/plants')
for kind, sheet in (('a', None), ('b', None), ('c', None), ('m1', 'm'), ('m2', 'm'), ('m4', 'm')):
    o = json.loads((raw / f'rock_{kind}.json').read_text())
    for way in ('near', 'far'):
        m = o[way]
        pos, nor, uv = np.array(m['pos'], 'f4').reshape(-1, 3), np.array(m['nor'], 'f4').reshape(-1, 3), np.array(m['uv'], 'f4').reshape(-1, 2)
        pos[:, 1] -= o['high'] * 0.45
        size = float(np.abs(pos).max())
        vert = np.zeros(len(pos), [('p', '<i2', 4), ('n', 'i1', 4), ('t', '<u2', 2), ('r', '<u2', 2)])
        vert['p'][:, :3] = np.round(pos / size * 32767)
        vert['n'][:, :3] = np.round(nor / np.maximum(np.linalg.norm(nor, axis=1, keepdims=True), 1e-6) * 127)
        vert['t'] = np.round(np.mod(uv, 1.00001) * 65535)
        head = np.array([len(pos), len(m['idx']), size, 1, 1, 1, 0, 0, 0, 0, 0, 0], '<f4')
        (out / f'rock_{kind}{"_far" if way == "far" else ""}.bin').write_bytes(head.tobytes() + vert.tobytes() + np.array(m['idx'], '<u2').tobytes())
for name, model, size in (('a', 'namaqualand_boulder_02', 512), ('b', 'namaqualand_boulder_03', 512), ('c', 'namaqualand_boulder_04', 512), ('m', 'rock_moss_set_01', 1024)):
    for end, to, q in (('diff', '', 76), ('nor_gl', '_bump', 80)):
        f = next((models / model / 'textures').glob(f'*_{end}_1k.jpg'))
        Image.open(f).convert('RGB').resize((size, size), Image.LANCZOS).save(out / f'rock_{name}{to}.webp', quality=q, method=6)
print({p.name: p.stat().st_size // 1024 for p in sorted(out.glob('rock_*'))})
