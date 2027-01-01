"""Packs what tools/plants.html photographed into assets/plants: <kind>.bin (the near shape) and pictures as WebP.

python3 tools/plants.py <folder with the raw pictures> [kind ...]
"""
import json
import sys
from pathlib import Path
import numpy as np
from PIL import Image

raw, kinds = Path(sys.argv[1]), sys.argv[2:] or list(json.load(open('tools/plants.json')))
out = Path('assets/plants')
out.mkdir(exist_ok=True)

def read(kind, name):
    w, h = map(int, (raw / f'{kind}_{name}.size').read_text().split())
    return np.frombuffer((raw / f'{kind}_{name}.raw').read_bytes(), 'uint8').reshape(h, w, 4).astype('f4')

def spread(a):
    """Colour flows over the edges of the leaves into the empty places, so that small copies of the picture have no dark seams."""
    c, w = a[..., :3] * a[..., 3:] / 255, a[..., 3:] / 255
    levels = [(c, w)]
    while min(levels[-1][0].shape[:2]) > 2 and not any(n % 2 for n in levels[-1][0].shape[:2]):
        levels.append(tuple(x.reshape(x.shape[0] // 2, 2, x.shape[1] // 2, 2, -1).sum((1, 3)) for x in levels[-1]))
    full = levels[-1][0] / np.maximum(levels[-1][1], 1e-6)
    for c, w in levels[-2::-1]:
        up = full.repeat(2, 0).repeat(2, 1)
        k = np.minimum(w, 1)
        full = np.where(w > 0, c / np.maximum(w, 1e-6), 0) * k + up * (1 - k)
    return full

for kind in kinds:
    o, sizes = json.loads((raw / f'{kind}.json').read_text()), {}
    for name in ('near', 'far'):
        a, n = read(kind, name), read(kind, name + '_n')
        if name == 'near':
            # Some scans are very dark. They are lifted to what a leaf in the sun gives back.
            mean = ((a[a[..., 3] > 127][:, :3] / 255) ** 2.2).mean(0)
            lift = max(1, 0.062 / float(mean @ [0.2126, 0.7152, 0.0722]))
            mean = mean * lift
        a[..., :3] = np.minimum(a[..., :3] * lift ** (1 / 2.2), 255)
        if kind in ('grass', 'meadow'):
            a[..., 3] = np.minimum(a[..., 3] * 1.35, 255)        # blades are thinner than a point of the picture
        rgb = np.concatenate([spread(a), a[..., 3:]], 2).round().clip(0, 255).astype('uint8')
        Image.fromarray(rgb).save(out / f'{kind}_{name}.webp', quality=78, alpha_quality=70, method=6)
        h, w = a.shape[:2]
        Image.fromarray(spread(n).round().clip(0, 255).astype('uint8')).resize((w // 2, h // 2), Image.LANCZOS).save(out / f'{kind}_{name}_bump.webp', quality=78, method=6)
    if o['barkPic'] is not None:
        Image.fromarray(read(kind, 'bark')[..., :3].astype('uint8')).save(out / f'{kind}_bark.webp', quality=75, method=6)
    m = o['mesh']
    pos, nor, uv, bark, idx = (np.array(m[k], 'f4') for k in ('pos', 'nor', 'uv', 'bark', 'idx'))
    pos, nor, uv = pos.reshape(-1, 3), nor.reshape(-1, 3), uv.reshape(-1, 2)
    nor /= np.maximum(np.linalg.norm(nor, axis=1, keepdims=True), 1e-6)
    size = float(np.abs(pos).max())
    wood = bark > 0.5
    rind = np.where(wood[:, None], uv, 0)
    if wood.any():
        rind[wood] -= np.floor(rind[wood].min(0))
    stretch = max(float(rind.max()), 1)
    leaf_uv = np.where(wood[:, None], 1 - 6 / o.get('sheet', 1024), uv)
    vert = np.zeros(len(pos), [('p', '<i2', 4), ('n', 'i1', 4), ('t', '<u2', 2), ('r', '<u2', 2)])
    vert['p'][:, :3] = np.round(pos / size * 32767)
    vert['p'][:, 3] = wood * 32767
    vert['n'][:, :3] = np.round(nor * 127)
    vert['t'] = np.round(leaf_uv.clip(0, 1) * 65535)
    vert['r'] = np.round(rind / stretch * 65535)
    head = np.array([len(pos), len(idx), size, stretch, *o['far'], *mean, 0, 0, 0], '<f4')
    (out / f'{kind}.bin').write_bytes(head.tobytes() + vert.tobytes() + idx.astype('<u2').tobytes())
    print(kind, 'lifted %.2f' % lift, len(pos), 'corners', len(idx) // 3, 'triangles', {p.name.replace(kind, ''): p.stat().st_size // 1024 for p in sorted(out.glob(f'{kind}[._]*'))})
