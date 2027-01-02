"""What years do to tarmac, as one picture that repeats every 8 by 16 m: green cracks, red bitumen poured into them, blue patches (half is none).

python3 tools/road/wear.py      writes assets/ground/wear.webp
"""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

W, H, M = 1024, 2048, 8 / 1024          # points across and along, metres in one of them
rng = np.random.default_rng(11)
Y, X = np.mgrid[0:H, 0:W] * M
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def noise(size, seed):
    """Soft noise that repeats, about -1 to 1, with spots of this many metres."""
    a = gaussian_filter(np.random.default_rng(seed).standard_normal((H, W)), size / M / 2.5, mode='wrap')
    return a / a.std() / 2

def near(points):
    """How far it is to the nearest and the second nearest of some points, around the edges too."""
    wx, wy = X + .05 * noise(.3, 1) + .012 * noise(.05, 2), Y + .05 * noise(.3, 3) + .012 * noise(.05, 4)
    d, _ = cKDTree(points % [8, 16], boxsize=[8, 16]).query(np.c_[wx.ravel() % 8, wy.ravel() % 16], k=2)
    return d[:, 0].reshape(H, W), d[:, 1].reshape(H, W)

def thread(points, wide):
    """A line through points that wanders, drawn around the edges: how much of each place it covers."""
    p = np.array(points, float); t = np.linspace(0, len(p) - 1, 1600); q = np.c_[[np.interp(t, range(len(p)), p[:, i]) for i in (0, 1)]].T
    for size, much in ((150, .1), (40, .035), (9, .012)):
        for i in (0, 1): n = gaussian_filter(rng.standard_normal(1600), size); q[:, i] += much * n / n.std()
    d, _ = cKDTree(q % [8, 16], boxsize=[8, 16]).query(np.c_[X.ravel(), Y.ravel()], distance_upper_bound=.3)
    return wide, np.minimum(d, 9).reshape(H, W)

crack, seal, patch = np.zeros((H, W)), np.zeros((H, W)), np.full((H, W), .5)
# Where the ground below gave way: a net of small plates, in spots along the wheels' tracks.
a, b = near(rng.random((1500, 2)) * [8, 16])
net = step(.014, .004, b - a) * step(.35, .75, noise(1.5, 5) + .35 * np.cos((X - 2) * np.pi / 2)) * step(-.5, .1, noise(.25, 6))
crack = np.maximum(crack, net * .9)
# Long cracks along and across. Some were filled with bitumen.
lines = [([(1, -1), (1.4, 5), (.9, 10), (1.2, 17)], 0), ([(4.05, 0), (4.0, 8), (4.05, 16)], 1), ([(6.3, 3), (6.9, 7), (6.2, 10)], 0), ([(0, 2.2), (4, 2.5), (8, 2.2)], 1),
         ([(0, 7.4), (3, 7.1), (5, 7.5)], 0), ([(3.4, 11.8), (6, 12.2), (8.2, 11.9)], 1), ([(2.2, 12), (2.7, 14), (2.3, 16.5)], 0), ([(5.2, 13), (5.6, 15.2)], 0), ([(0, 14.9), (2.4, 14.6)], 0)]
for points, filled in lines:
    wide, d = thread(points, .006); ragged = .006 * (1 + .8 * noise(.06, 7))
    crack = np.maximum(crack, step(ragged + .006, ragged * .4, d) * step(-1.1, -.2, noise(.5, 8)))
    if filled: w = .036 + .014 * noise(.22, 9); seal = np.maximum(seal, step(w + .007, w - .007, d) * step(-1.3, -1.0, noise(.9, 10)))
# Repairs: cut out and filled again, darker when they are new, with bitumen round the edge.
for x, y, w, h, tone in ((.5, 4.2, 1.5, 2.1, .16), (5.0, 8.6, 2.2, 1.3, .3), (2.4, 9.2, 1.1, .8, .8), (4.6, 14.1, 2.7, 1.1, .22)):
    e = .012 * noise(.12, 12) + .01 * noise(.5, 13); inside = np.minimum(np.minimum(X - x, x + w - X), np.minimum(Y - y, y + h - Y)) + e; k = step(-.008, .008, inside)
    patch = patch * (1 - k) + k * (tone + .05 * noise(.1, 14)); crack *= 1 - .9 * k; seal *= 1 - k
    seal = np.maximum(seal, step(.03, .016, np.abs(inside)) * step(-1, -.4, noise(.4, 15)) * .8)
crack *= 1 - .8 * seal
out = np.stack([seal, crack, patch], -1).clip(0, 1)
Image.fromarray((out * 255 + .5).astype('u1')).save('assets/ground/wear.webp', quality=88, method=6)
print(out.mean((0, 1)))
