"""Makes the ground pictures in assets/ from CC0 textures of Poly Haven.

python3 tools/ground.py <folder with *_diff_1k.jpg and *_nor_gl_1k.jpg renamed to <id>_d.jpg and <id>_n.jpg>
The colour pictures hold colour divided by the picture's mean (0.5 is the mean, squared), so every map keeps its own colours.
"""
import sys
import numpy as np
from PIL import Image

PICTURES = {'tar': ('asphalt_02', 0.6), 'grass': ('leafy_grass', 0.55), 'leaves': ('forest_leaves_03', 1), 'sand': ('coast_sand_01', 0.8), 'paving': ('concrete_pavement', 1), 'gravel': ('gravel_road', 0.8)}
for name, (source, hue) in PICTURES.items():
    a = (np.asarray(Image.open(f'{sys.argv[1]}/{source}_d.jpg').convert('RGB')).astype(float) / 255) ** 2.2
    a = a / a.mean((0, 1))
    grey = a.mean(2, keepdims=True)
    a = np.clip(grey + (a - grey) * hue, 0, 4)
    small = Image.fromarray((np.sqrt(a / 4) * 255).astype('uint8'))
    small.save(f'assets/ground/{name}.webp', quality=78, method=6)
    Image.open(f'{sys.argv[1]}/{source}_n.jpg').convert('RGB').resize((512, 512), Image.LANCZOS).save(f'assets/ground/{name}_bump.webp', quality=82, method=6)
