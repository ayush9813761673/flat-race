"""Makes the pictures in assets/land: the mountains that tools/mountains.mjs grew, and the rock on them.

python3 tools/land.py <folder with mountains_h.f32 and mountains_a.f32> <folder with textures of Poly Haven as <id>_d.jpg and <id>_n.jpg>
mountains.webp: height (green, the root of it: 1 is 900 m), rivers (red) and how open to the sky a place is (blue).
slopes.webp: how steep it is to the east (red) and to the south (green), from -2 to 2.
"""
import sys
import numpy as np
from PIL import Image

grown, pictures = sys.argv[1:3]
N, CELL = 1024, 7200 / 1024
h = np.maximum(np.fromfile(f'{grown}/mountains_h.f32', 'f4').reshape(N, N), 0)
area = np.fromfile(f'{grown}/mountains_a.f32', 'f4').reshape(N, N)
roll = lambda a, y, x: np.roll(a, (-y, -x), (0, 1))
east, south = (roll(h, 0, 1) - roll(h, 0, -1)) / 2 / CELL, (roll(h, 1, 0) - roll(h, -1, 0)) / 2 / CELL
code = lambda g: np.clip(0.5 + g / 4, 0, 1) * 255
Image.fromarray(np.stack([code(east), code(south), np.full((N, N), 128.)], 2).round().astype('uint8')).save('assets/land/slopes.webp', quality=86, method=6, use_sharp_yuv=True)
# The sky a place sees: the steepest way up in eight directions.
half = lambda a: a.reshape(N // 2, 2, N // 2, 2).mean((1, 3))
low, sky = half(h), 0
for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
    up = 0
    for k in (1, 2, 3, 5, 8, 13, 20): up = np.maximum(up, (roll(low, dy * k, dx * k) - low) / (k * CELL * 2 * np.hypot(dx, dy)))
    sky = sky + 1 - up / np.sqrt(1 + up * up)
river = np.clip(np.log10(half(area) / 1e3) / 3.5, 0, 1)
step = lambda a, n: np.round(a * n) / n * 255
Image.fromarray(np.stack([step(river, 20), np.sqrt(np.clip(low / 900, 0, 1)) * 255, step(np.clip(sky / 8, 0, 1), 40)], 2).round().astype('uint8')).save('assets/land/mountains.webp', lossless=True, method=6)

for name, source, hue, size in (('stone', 'marble_cliff_05', 0.8, 1024), ('strata', 'cliff_side', 1, 1024), ('slope', 'aerial_rocks_02', 0.9, 1024), ('earth', 'dry_ground_rocks', 0.8, 1024)):
    a = (np.asarray(Image.open(f'{pictures}/{source}_d.jpg').convert('RGB')).astype(float) / 255) ** 2.2
    a = a / a.mean((0, 1))
    grey = a.mean(2, keepdims=True)
    a = np.clip(grey + (a - grey) * hue, 0, 4)
    folder = 'ground' if name == 'earth' else 'land'
    Image.fromarray((np.sqrt(a / 4) * 255).astype('uint8')).resize((size, size)).save(f'assets/{folder}/{name}.webp', quality=72, method=6)
    Image.open(f'{pictures}/{source}_n.jpg').convert('RGB').resize((512, 512), Image.LANCZOS).save(f'assets/{folder}/{name}_bump.webp', quality=78, method=6)
