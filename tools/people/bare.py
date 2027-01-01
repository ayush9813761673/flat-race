"""The driver's bare left hand on the rim (the right one is its mirror image): creases, tendons, veins, nails and pores. Writes drv_bare.npz and pictures."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, human as H, bakekit as K
LV = 2 if 'quick' in sys.argv else 4
d = np.load('sim_driver.npz'); v0, T = d['v0'], d['T1']; J = H.joints(v0); S = H.S['bones']; WM = H.WM
w_of = lambda *n: sum(WM[:, H.IDX[q]] for q in H.ORDER if any(q.startswith(x) for x in n)); at = lambda n, end='head': J[S[n + '.L'][end]]
W_, E_ = at('wrist'), at('lowerarm01'); up = ((v0 - W_) @ (E_ - W_)) / np.linalg.norm(E_ - W_); keep = (v0[:, 0] > 0) & (w_of('wrist', 'metacarpal', 'finger', 'lowerarm') > .5) & (up < .75)
F = np.array([H.F[i] for i in H.G['body']]); F = F[keep[F].all(1)]; ids = np.unique(F); new = -np.ones(len(v0), int); new[ids] = np.arange(len(ids)); F = new[F]
r, f = K.smooth(v0[ids], F, LV); v, _ = K.smooth(H.skin(v0, T)[ids] / 10, F, LV); nr = K.normals(r, f)
grasp = np.load('drv_cab.npz')['wrist'][0] + [.15, 0, 0]; wr = (lambda q: T[H.IDX['wrist.L']][:3, :3] @ q + T[H.IDX['wrist.L']][:3, 3])(W_) / 10; v = v - (wr - grasp)
unit = lambda a: a / np.linalg.norm(a); hd = unit(at('finger3-1') - W_); palm = unit(np.cross(hd, [0, 0, 1.])); thumbward = unit(np.cross(palm, hd)); thumbward = thumbward * np.sign(thumbward @ (at('finger2-1') - at('finger5-1')))
facing = nr @ palm; back = np.clip(-facing * 1.6, 0, 1); inner = np.clip(facing * 1.6, 0, 1); N = lambda k, o=0: K.noise(r + o, k)
bump = np.zeros(len(r)); red = np.zeros(len(r)); dark = np.zeros(len(r)); blue = np.zeros(len(r)); nail = np.zeros(len(r)); moon = np.zeros(len(r)); edge = np.zeros(len(r)); free = np.zeros(len(r))
near = np.full(len(r), 9.); own = np.zeros(len(r), int)
def seg(a, b): t = np.clip((r - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1); return t, np.linalg.norm(r - (a + t[:, None] * (b - a)), axis=1)
for i in range(1, 6):
    for j in (1, 2, 3): t, q = seg(at(f'finger{i}-{j}'), at(f'finger{i}-3', 'tail') if j == 3 else at(f'finger{i}-{j + 1}')); m = q < near; near[m] = q[m]; own[m] = i * 10 + j
wob = N(3.) * .05
for i in range(1, 6):
    dors = unit(-palm + thumbward * .75) if i == 1 else -palm; on = own // 10 == i
    for j in (2, 3):
        p = at(f'finger{i}-{j}'); ax = unit((at(f'finger{i}-3', 'tail') if j == 3 else at(f'finger{i}-{j + 1}')) - at(f'finger{i}-{j - 1}')); u = (r - p) @ ax + wob; dn = nr @ unit(dors - ax * (dors @ ax)); D = np.clip(dn * 1.5, 0, 1) * on; B = np.clip(-dn * 1.5, 0, 1) * on; wide = .085 if j == 2 else .05
        env = np.exp(-(u / wide) ** 2); lines = np.abs(np.sin(u * (78 if j == 2 else 95) + N(6., i) * 2.2)) ** .5
        bump -= D * env * (1 - lines) * .0075; dark += D * env * (1 - lines) * .55; red += D * env * .55
        for s_ in (-.012, .016): q = np.exp(-((u - s_) / .0062) ** 2); bump -= B * q * .0085; dark += B * q * .5
    p, tip = at(f'finger{i}-3'), at(f'finger{i}-3', 'tail'); ax = unit(tip - p); L = np.linalg.norm(tip - p); dd = unit(dors - ax * (dors @ ax)); sd = np.cross(ax, dd); q = r[on & ((r - p) @ ax > L * .3)]; u = (r - p) @ ax; x = (r - p) @ sd; mid = np.median(((q - p) @ sd)); half = np.percentile(np.abs((q - p) @ sd - mid), 97); end = ((q - p) @ ax).max(); x = (x - mid) / half; a, b = end - half * 1.62, end - half * .1; y = (u - (a + b) / 2) / ((b - a) / 2); sh = (np.abs(x) / .74) ** 2.6 + np.abs(y) ** np.where(y < 0, 2.2, 4.); ok = on & (nr @ dd > .1); k = np.clip((1.06 - sh) / .1, 0, 1) * ok; nail = np.maximum(nail, k); e_ = np.exp(-((sh - 1.12) / .13) ** 2) * ok; edge = np.maximum(edge, e_ * (y < .75)); moon = np.maximum(moon, k * np.clip((-.62 - y - .25 * x ** 2) / .1 + .5, 0, 1)); free = np.maximum(free, k * np.clip((y - .80 + .12 * x ** 2) / .06, 0, 1))
    red += on * np.clip((u - L * .5) / (L * .5), 0, 1) * .35 * (1 - nail)
# knuckles of the fist, tendons to them, and veins between
for i in (2, 3, 4, 5): p = at(f'finger{i}-1'); q = np.exp(-(((r - p) ** 2).sum(1)) / .034); red += q * back * .8; t, q = seg(at('wrist') - palm * .12 + (at(f'finger{i}-1') - at('finger3-1')) * .25, p - palm * .1); bump += back * np.exp(-(q / .045) ** 2) * .018 * np.clip(t * 3, 0, 1) * np.clip((1 - t) * 6, 0, 1); dark += back * np.exp(-((np.linalg.norm(r - p, axis=1)) / .13) ** 2) * np.abs(N(30.)) * .5
def vein(pts, size):
    global bump, blue
    q = np.full(len(r), 9.)
    for a, b in zip(pts[:-1], pts[1:]): q = np.minimum(q, seg(a, b)[1])
    k = back * np.exp(-((q + N(5., 4) * .012) / size) ** 2); bump += k * .012; blue = np.maximum(blue, k)
rng = np.random.default_rng(5); kn = {i: at(f'finger{i}-1') for i in (1, 2, 3, 4, 5)}; lift = -palm * .13
for a, b, c in ((2, 3, .1), (3, 4, -.05), (4, 5, -.2)):
    g = (kn[a] + kn[b]) / 2; pts = [W_ + lift + thumbward * (c + .1 * (a - 3)) + (g - W_) * t + thumbward * .05 * np.sin(t * 7 + a * 2) + lift * 0 for t in np.linspace(-.25, .88, 12)]; vein(pts, .026)
vein([W_ + lift + thumbward * .05 + (kn[4] - W_) * .42 + thumbward * t * .35 + hd * .16 * t for t in np.linspace(-.35, .6, 7)], .021)
# creases of the wrist and the palm, and the fine net of the skin
u = (r - W_) @ hd + wob
for s_, h in ((-.03, .010), (.045, .007)): q = np.exp(-((u - s_) / .009) ** 2); bump -= q * h * (inner + .25); dark += q * .35 * inner
for a, b, h in ((kn[2] + hd * -.12 + palm * .1, W_ + palm * .1 + thumbward * .12, .012), (kn[5] - hd * .18, kn[2] - hd * .2, .010), (kn[5] - hd * .38, kn[2] - hd * .42 + thumbward * .1, .010)): t, q = seg(a, b); q = np.abs(q * 1.0 - .02); k = inner * np.exp(-(q / .016) ** 2); bump -= k * h; dark += k * .3
net = np.abs(N(38.)) ** .6 + np.abs(N(61., 7)) ** .6; fine = (1 - nail) * (1 - edge * .6); bump += fine * ((net - 1.) * .0021 + N(15., 2) * .0035 + N(140., 3) * .0006)
bump += nail * .004 - edge * .011 + free * .004 + nail * .0006 * np.sin(((r - W_) @ thumbward) * 260)
v = v + K.normals(v, f) * (bump / 10)[:, None]
base = np.array([.44, .235, .15]); col = base * (1 + .10 * N(2.) + .09 * N(9., 1) + .05 * N(45., 2))[:, None]
mixin = lambda c, k, a: c * (1 - np.clip(k * a, 0, 1)[:, None]) + np.array(0) 
col = col * (1 + inner[:, None] * np.array([.22, .2, .24])); col *= 1 + np.clip(red, 0, 1)[:, None] * np.array([.10, -.20, -.16]); col *= 1 - np.clip(dark, 0, 1)[:, None] * np.array([.28, .40, .44]); col *= 1 - blue[:, None] * np.array([.20, .07, .02]); spots = np.clip((N(24., 9) - .5) / .12, 0, 1) * back * .45; col *= 1 - spots[:, None] * np.array([.18, .24, .28]); col *= 1 - ((net < .62) * .10 * fine)[:, None]
NAIL = np.array([.56, .31, .245]); col = col * (1 - nail[:, None]) + NAIL * (1 + .04 * N(30.))[:, None] * nail[:, None]; col = col * (1 - .55 * moon[:, None]) + np.array([.66, .47, .41]) * .55 * moon[:, None]; col = col * (1 - .8 * free[:, None]) + np.array([.66, .58, .48]) * .8 * free[:, None]; col *= 1 - .22 * np.clip(edge, 0, 1)[:, None] * np.array([.6, 1, 1])
rough = np.clip(.50 + .10 * N(12., 5) - .07 * inner + .1 * np.clip(dark, 0, 1) - nail * .24, .18, .8)
# light between the fingers, from a thinner copy
from mathutils.bvhtree import BVHTree
pick = np.random.default_rng(1).choice(len(v), min(14000, len(v)), False); cn, cf = K.smooth(H.skin(v0, T)[ids] / 10 - (wr - grasp), F, 1); rv, rf = [], []
t_ = np.linspace(-.5, .5, 14); rim = K.grid([[(.15 * np.cos(t) + np.cos(b) * .0155 * np.cos(t), .15 * np.sin(t) + np.cos(b) * .0155 * np.sin(t), np.sin(b) * .017) for b in np.linspace(0, 2 * np.pi, 16, endpoint=False)] for t in t_])
tree = BVHTree.FromPolygons(np.concatenate([cn, rim[0]]).tolist(), cf.tolist() + (rim[1] + len(cn)).tolist()); nn = K.normals(v, f)[pick]; n_ = 32; i = np.arange(n_) + .5; ph, th = np.arccos(1 - 2 * i / n_), 2 * np.pi * i / 1.618034; D = np.c_[np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)]; ao = np.ones(len(pick))
for j, (a, m) in enumerate(zip(v[pick], nn)): s = D @ m; x = np.where(s[:, None] < 0, D - 2 * s[:, None] * m, D); c = np.abs(s); o = K.Vector(a + m * .0014); hit = np.array([tree.ray_cast(o, K.Vector(y), .04)[3] or 9 for y in x]); ao[j] = np.where(hit > 8, 1, hit / .04) @ c / c.sum()
dd, j = K.cKDTree(v[pick]).query(v, 10); a_ = np.clip(ao[j].mean(1) * 1.15, 0, 1); shade = np.array([.42, .24, .20]) * (1 - a_[:, None]) + a_[:, None]      # light that went through skin is red
col *= shade
part = dict(name='hand', v=v, f=f, col=col, ao=np.ones(len(v)), tris=5200, big=1., kind=(128, 0)); again = dict(part, name='rough', col=np.repeat(rough[:, None], 3, 1))
size = 1024; np.random.seed(0); pics = K.bake([part], size, .0025, .006, {'rough': again['col']})
for a, p_ in pics.items(): np.save(f'drv_bare_{a}.npy', p_.astype('f2'))
np.savez('drv_bare.npz', **{f'bare_hand_{a}': x for a, x in part['low'].items()}, bare_hand_kind=np.array([128, 0]), wrist=np.array([grasp - [.15, 0, 0], (grasp - [.15, 0, 0]) * [-1, 1, 1]])); print('bare', len(v), 'points', len(part['low']['i']), 'triangles; nails', round(float(nail.mean()), 4))
