"""The driver: two gloves that hold the rim, a sleeve, a steering wheel (cockpit), and the whole person for the cars of others (driver). Writes drv.npz and pictures."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, human as H, bakekit as K
d = np.load('sim_driver.npz'); v0, T = d['v0'], d['T1']; J = H.joints(v0); S = H.S['bones']; R = .15
posed = lambda n, end='head': (lambda q: T[H.IDX[n]][:3, :3] @ q + T[H.IDX[n]][:3, 3])(J[S[n][end]]) / 10
WM = H.WM; w_of = lambda *names: sum(WM[:, H.IDX[n]] for n in H.ORDER if any(n.startswith(x) for x in names)); hand = w_of('wrist', 'metacarpal', 'finger'); bodyf = np.array([H.F[i] for i in H.G['body']]); V = H.skin(v0, T) / 10
RED, BLACK, GREY, WHITE, SUIT = (np.array(c) for c in ((.42, .02, .018), (.018, .019, .022), (.075, .078, .085), (.62, .61, .58), (.022, .032, .07)))
def sub(keep): f = bodyf[keep[bodyf].all(1)]; ids = np.unique(f); new = -np.ones(len(v0), int); new[ids] = np.arange(len(ids)); return new[f], ids
parts = {'cab': [], 'man': []}; grasp = {}; wrist = {}
for s, e in (('L', 1), ('R', -1)):
    W_, E_ = J[S[f'wrist.{s}']['head']], J[S[f'lowerarm01.{s}']['head']]; up = ((v0 - W_) @ (E_ - W_)) / np.linalg.norm(E_ - W_); side = (v0[:, 0] > 0) == (s == 'L'); f, ids = sub(side & (w_of('wrist', 'metacarpal', 'finger', 'lowerarm') > .5) & (up < .52))
    c = np.mean([posed(f'finger{i}-{j}.{s}') for i in (2, 3, 4, 5) for j in (2, 3)] + [posed(f'finger{i}-3.{s}', 'tail') for i in (2, 3, 4)] + [posed(f'finger{i}-1.{s}') for i in (2, 3, 4, 5)], axis=0); grasp[s] = c; wrist[s] = posed(f'wrist.{s}')
    Tw = T[H.IDX[f'wrist.{s}']][:3, :3]; hd = J[S[f'finger3-1.{s}']['head']] - W_; hd /= np.linalg.norm(hd); palm = np.cross(hd, [0, 0, 1.]) * e; palm /= np.linalg.norm(palm)
    v, rest, upv, fing = V[ids], v0[ids], up[ids], w_of('finger')[ids]; n0 = K.normals(rest, f); facing = n0 @ palm; v = v + K.normals(v, f) * (.0013 + .004 * np.clip((upv - .1) / .6, 0, 1))[:, None]
    f1, v, rest, facing, upv, fing = K.split(f, v, rest, facing, upv, fing); f1, v, rest, facing, upv, fing = K.split(f1, v, rest, facing, upv, fing)
    if 'quick' not in sys.argv: f1, v, rest, facing, upv, fing = K.split(f1, v, rest, facing, upv, fing)
    along = (rest - W_) @ hd; seam = np.exp(-(facing / .1) ** 2); knuckle = np.exp(-((along - .98) / .16) ** 2) * (facing < -.25); pad = np.clip((facing - .25) / .15, 0, 1)
    big = K.noise(rest * [1, 1, 1.], 3.2); fine = K.noise(rest, 26.); crease = np.abs(K.noise(np.c_[along * 7, rest[:, 2] * 1.5, rest[:, 1] * 1.5], 1.)); nn = K.normals(v, f1)
    bands = .5 + .5 * np.sin(along * 30); dist = -.0011 * seam * (fing > .5) + .0006 * fine * .35 - .0013 * np.clip(.16 - crease, 0, 1) / .16 * np.clip(1 - fing * .4, 0, 1) + .0007 * big + .0016 * knuckle * (bands > .35)
    strap = np.clip(1 - np.abs(upv - .24) / .17, 0, 1) > 0; dist = dist + .0016 * strap; v = v + nn * dist[:, None]
    col = BLACK * (1 + .25 * fine)[:, None] * 1.5; col = np.where((facing < -.15)[:, None] & (fing < .6)[:, None], RED * (1 + .12 * fine)[:, None], col); col = np.where((knuckle * (bands > .35) > .3)[:, None], BLACK * 1.3, col); dots = (np.sin(rest[:, 2] * 42) * np.sin(along * 42) > .35); col = np.where((pad > .5)[:, None], GREY * np.where(dots, .45, 1.)[:, None], col)
    thread = (seam > .82) & (fing > .5) & (np.sin(along * 110) > -.1); col = np.where(thread[:, None], WHITE * .8, col); col = np.where(strap[:, None], BLACK * 1.1, col); col = np.where((strap & (np.abs(upv - .24) > .13))[:, None], WHITE * .7, col)
    for q, at in (('cab', c - np.array([e * R, 0, 0])), ('man', 0)): parts[q].append(dict(name='glove' + s, v=v - at, f=f1, col=col, tris=1900 if q == 'cab' else 260, big=1.5 if q == 'cab' else .8, kind=(200, 0)))
print('grasp', {k: v.round(3).tolist() for k, v in grasp.items()}, 'wrist from the rim', (wrist['L'] - grasp['L']).round(3).tolist())
# ── A sleeve: from the wrist (0) to beyond the elbow (0.36 m), along +z ──
L_, N_ = .36, 120; rows = []; cl = []
for i in range(260):
    t = i / 259; z = t * L_ - .012; r = np.interp(z, [-.012, 0, .05, .14, .25, .35], [.0375, .0395, .044, .051, .055, .059]); ring = []
    for a in np.linspace(0, 2 * np.pi, N_, endpoint=False): ring.append((np.cos(a) * r, np.sin(a) * r * .94, z))
    rows.append(ring)
v, f = K.grid(rows); a = np.arctan2(v[:, 1], v[:, 0]); z = v[:, 2]; ca = np.c_[np.cos(a), np.sin(a)]
fold = lambda k, m, o: np.abs(K.noise(np.c_[ca * m + o, z * k], 1.)); ridge = lambda q: (1 - np.clip(q / .22, 0, 1)) ** 1.5; near = np.clip((z - .012) / .03, 0, 1)
dist = near * (.0042 * ridge(fold(34, .8, 3)) * np.interp(z, [0, .06, .16, .36], [1.2, .9, .45, .9]) + .0034 * ridge(fold(22, 1.1, 9)) - .003 * ridge(fold(28, .9, 15)) + .004 * K.noise(np.c_[ca * .8, z * 9], 1.)) + .00025 * K.noise(v, 900.); rib = z < .014; dist = np.where(rib, .0007 * np.sin(a * 46), dist); v = v + np.c_[ca * dist[:, None], 0 * z]
col = SUIT * (1 + .2 * K.noise(v, 300.))[:, None]; stripe = np.abs(a - 1.45); col = np.where((stripe < .2)[:, None], RED * 1.0, col); col = np.where(((stripe > .2) & (stripe < .27))[:, None], WHITE * .9, col); col = np.where(rib[:, None], BLACK * 1.4, col); seam_ = np.abs(a + 1.7) < .03; col = np.where(seam_[:, None], col * .5, col)
parts['cab'].append(dict(name='sleeve', v=v, f=f, col=col, tris=1100, big=.95, kind=(225, 0)))
# ── The steering wheel ──
def rim(n, m):
    rows = []; info = []
    for t in np.linspace(0, 2 * np.pi, n, endpoint=False):
        x, y = np.sin(t), np.cos(t); flat = max(0, -y - .80) ; r = R * (1 - flat * .62); bump = .0022 * (np.exp(-((abs(x) - .9) / .09) ** 2) * (y > .1)); ring = []
        for b in np.linspace(0, 2 * np.pi, m, endpoint=False): q = .0158 + bump; ring.append(((r + np.cos(b) * q * .95) * x, (r + np.cos(b) * q * .95) * y, np.sin(b) * q * 1.08)); info.append((t, b))
        rows.append(ring)
    R_ = np.array(rows); v = R_.reshape(-1, 3); f = np.array([[i * m + (j + 1) % m, ((i + 1) % n) * m + (j + 1) % m, ((i + 1) % n) * m + j, i * m + j] for i in range(n) for j in range(m)]); return v, f, np.array(info)
v, f, info = rim(900, 72); t, b = info.T; inner = np.abs(((b - np.pi + np.pi) % (2 * np.pi)) - np.pi); gr = K.noise(v, 420.); zone = (np.abs(np.sin(t)) > .62); s_ = np.exp(-(inner / .09) ** 2); st = (np.abs(inner - .17) < .1) & (((t * 82 + (inner) * 3) % 1) < .55); hole = zone & (np.sin(t * 130) * np.sin(b * 13) > .78) & (inner > .5); joint = np.min([np.abs(np.abs(np.sin(t)) - .62)], axis=0) < .006
v = v + K.normals(v, f) * (.00022 * gr - .0011 * s_ + .0007 * st - .0006 * hole - .0009 * joint)[:, None]; col = BLACK * np.where(zone, 1.25, 1.)[:, None] * (1 + .22 * gr)[:, None]; col = np.where(st[:, None], RED * 1.3, col); col = np.where(hole[:, None], BLACK * .25, col); col = np.where((np.abs(np.sin(t / 2)) < .028)[:, None], RED * 1.2, col)
lv, lf, _ = rim(64, 12); parts['cab'].append(dict(name='rim', v=v, f=f, col=col, lv=lv, lf=lf, tris=9999, big=1.05, kind=(165, 0)))
def solid(nm, v, f, col, kind, tris=9999, big=1.0): parts['cab'].append(dict(name=nm, v=v, f=f, col=np.broadcast_to(np.array(col, float), v.shape).copy(), tris=tris, big=big, kind=kind))
METAL = np.array([.2, .205, .215])
for e in (-1, 1):
    rows = []
    for q in np.linspace(0, 1, 9):
        x = e * (.034 + q * (R - .046)); h = np.interp(q, [0, .5, 1], [.021, .0125, .018]); y = .004 + q * .002; zc = -.016 + .014 * q ** 2; rows.append([(x, y + np.cos(a_) * h, zc + np.sin(a_) * .0042 * (1 if np.sin(a_) > 0 else 1.4)) for a_ in np.linspace(0, 2 * np.pi, 20, endpoint=False)][::e])
    v, f = K.grid(rows); solid(f'spoke{e}', v, f, METAL, (90, 210))
    for k_, (x, y, c_) in enumerate(((.058, .012, (.45, .02, .02)), (.058, -.006, (.04, .16, .42)), (.078, .009, (.5, .4, .03)))): v, f = K.slab(.0115, .0115, .007, .0055, (e * x, y, -.0075)); solid(f'b{e}{k_}', v, f, c_, (110, 0))
    v, f = K.slab(.052, .075, .004, .012, (e * .098, .012, -.036), taper=.75); solid(f'paddle{e}', v, f, (.02, .021, .024), (80, 60))
rows = [[((.019 - q * .008) * np.cos(a_), -.03 - q * (R * .86 - .046), -.016 + .012 * q ** 2 + np.sin(a_) * .0042) for a_ in np.linspace(0, 2 * np.pi, 20, endpoint=False)] for q in np.linspace(0, 1, 7)]; v, f = K.grid(rows); solid('spoke', v, f, METAL, (90, 210))
v, f = K.slab(.096, .082, .03, .026, (0, 0, -.012), 7, .86); v = v + K.normals(v, f) * .00025 * K.noise(v, 420.)[:, None]; r_ = np.hypot(v[:, 0] / 1.1, v[:, 1]); ring = (np.abs(r_ - .0175) < .0016) & (v[:, 2] > 0); solid('hub', v, f, BLACK * 1.25, (170, 0), 9999)
v, f = K.grid([[(np.cos(a_) * r_, np.sin(a_) * r_, z_) for a_ in np.linspace(0, 2 * np.pi, 20, endpoint=False)] for z_, r_ in ((-.02, .036), (-.06, .034), (-.12, .03))]); f = f[:, ::-1]; solid('column', v, f, BLACK, (190, 0))
for p in parts['cab']:
    if p['name'] not in ('gloveL', 'gloveR', 'sleeve'):
        p['v'] = p['v'] * [-1, 1, -1]
        if 'lv' in p: p['lv'] = p['lv'] * [-1, 1, -1]
# ── The person for the cars of others ──
tf, tv = K.split(d['top_f'], d['top_v'] / 10); iy = tv[:, 1]; cx = np.abs(tv[:, 0]); n_ = K.noise(tv, 60.); col = SUIT * (1 + .2 * n_)[:, None]; sh = posed('upperarm01.L')[1]; belt = np.abs(cx - .085 - (sh - iy) * .06) < .026; front = np.ones(len(tv), bool); col = np.where((belt & (cx < .16))[:, None], RED, col); chest = (np.abs(iy - sh + .17) < .03) & (cx < .2); col = np.where(chest[:, None], WHITE * .9, col)
parts['man'].append(dict(name='suit', v=tv, f=tf, col=col, tris=1100, big=1., kind=(225, 0)))
eye = H.skin(np.r_[v0], T)[H.groupverts['joint-l-eye']].mean(0) / 10; eye[0] = 0; hc = eye + [0, .02, -.085]
rows = []; P_ = []
for u in np.linspace(.02, np.pi * .80, 130):
    ring = []
    for a_ in np.linspace(0, 2 * np.pi, 200, endpoint=False):
        x, y, z = np.sin(u) * np.sin(a_), np.cos(u), np.sin(u) * np.cos(a_); k_ = 1 + .10 * np.exp(-((y + .62) / .25) ** 2) * max(z, 0) ** 1.5 * 1.3; ring.append((x * .132 * (1 - .06 * max(z, 0)), y * .142, z * .158 * k_)); P_.append((a_ if a_ < np.pi else a_ - 2 * np.pi, y, x, z))
    rows.append(ring)
v, f = K.grid(rows); f = f[:, ::-1]; a_, y_, x_, z_ = np.array(P_).T; eyeport = (np.abs(a_) < 1.25) & (np.abs(y_ - .04 + .06 * np.abs(a_)) < .30); edge = (np.abs(a_) < 1.33) & (np.abs(y_ - .04 + .06 * np.abs(a_)) < .345) & ~eyeport; n_ = K.normals(v, f); v = v + n_ * np.where(eyeport, .0015, np.where(edge, -.002, 0))[:, None]
col = np.broadcast_to(WHITE * 1.15, v.shape).copy(); band = np.abs(x_) < .2; col[band & (y_ > .1)] = RED; col[(np.abs(np.abs(x_) - .235) < .022) & (y_ > .1)] = BLACK; low_ = y_ < -.5; col[low_] = RED; col[(y_ > -.5) & (y_ < -.46)] = BLACK; vent = (np.abs(x_) < .32) & (np.abs(y_ + .62) < .06) & (z_ > .2) & (np.sin(x_ * 70) > -.2); col[vent] = BLACK * .5; col[eyeport] = np.array([.006, .008, .012]); col[edge] = BLACK
v = v + hc; parts['man'].append(dict(name='helmet', v=v, f=f, col=col, tris=900, big=1.3, kind=(55, 0)))
nk = posed('neck01'); v, f = K.grid([[(np.cos(q) * r_, y__, nk[2] + .01 + np.sin(q) * r_) for q in np.linspace(0, 2 * np.pi, 20, endpoint=False)] for y__, r_ in ((nk[1] - .05, .075), (nk[1] + .03, .062), (eye[1] - .06, .07))]); f = f[:, ::-1]; parts['man'].append(dict(name='neck', v=v, f=f, col=np.broadcast_to(BLACK, v.shape).copy(), tris=99, big=.6, kind=(230, 0)))
mid = (grasp['L'] + grasp['R']) / 2; gap = (grasp['L'] - grasp['R'])[0] / 2; lv, lf, _ = rim(40, 8); parts['man'].append(dict(name='wheel', v=lv * gap / R + mid, f=lf, col=np.broadcast_to(BLACK, lv.shape).copy(), tris=400, big=.6, kind=(170, 0)))
print('driver eye', eye.round(3).tolist(), 'wheel', mid.round(3).tolist(), 'r', round(float(gap), 3))
out = {}
for q, size in (('cab', 1024), ('man', 512)):
    if len(sys.argv) > 1 and sys.argv[1] in ('cab', 'man') and sys.argv[1] != q: continue
    few = [p for p in parts[q] if len(p['v']) < 30000 and p['name'] != 'helmet']; K.light(few, .045 if q == 'cab' else .2, 16)
    for p in parts[q]:
        if 'ao' in p: continue
        if p['name'] in ('rim', 'sleeve', 'helmet'): p['ao'] = np.ones(len(p['v'])); continue
        ids = np.arange(0, len(p['v']), 1); ff = p['f']; quarter = len(ff); lowp = dict(v=p['v'], f=ff); p['ao'] = None
    for p in parts[q]:
        if p['ao'] is None:                     # the gloves: light from a thinner copy
            from mathutils.bvhtree import BVHTree
            pick = np.random.default_rng(1).choice(len(p['v']), 9000, False); nn = K.normals(p['v'], p['f'])[pick]; tree = BVHTree.FromPolygons(p['v'].tolist(), p['f'].tolist()); i = np.arange(20) + .5; ph, th = np.arccos(1 - i / 10), 2 * np.pi * i / 1.618034; D = np.c_[np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)]; ao = np.ones(9000)
            for j, (a, m) in enumerate(zip(p['v'][pick], nn)): s = D @ m; x = np.where(s[:, None] < 0, D - 2 * s[:, None] * m, D); c = np.abs(s); o = K.Vector(a + m * .0008); hit = np.array([tree.ray_cast(o, K.Vector(y), .035)[3] or 9 for y in x]); ao[j] = np.where(hit > 8, 1, hit / .035) @ c / c.sum()
            dd, j = K.cKDTree(p['v'][pick]).query(p['v'], 8); p['ao'] = .3 + .7 * np.clip(ao[j].mean(1) * 1.1, 0, 1)
    pics = K.bake(parts[q], size, .003 if q == 'cab' else .01, .008 if q == 'cab' else .03)
    for a, p_ in pics.items(): np.save(f'drv_{q}_{a}.npy', p_.astype('f2'))
    for p in parts[q]:
        for a, x in p['low'].items(): out[f'{q}_{p["name"]}_{a}'] = x
        out[f'{q}_{p["name"]}_kind'] = np.array(p['kind'])
    print(q, {p['name']: len(p['low']['i']) for p in parts[q]}, 'triangles', sum(len(p['low']['i']) for p in parts[q]))
    np.savez(f'drv_{q}.npz', **out, wrist=np.array([(wrist[s] - grasp[s]) for s in 'LR']), eye=eye, mid=mid, gap=gap); out = {}
