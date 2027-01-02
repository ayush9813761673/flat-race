"""Takes a simulated person: adds skin colours, eyes, hair, shoes; makes three light meshes and bakes their pictures. Writes out_<name>.npz and bake_<name>_*.png."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, human as H, pose
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.noise import noise as N3
from cast import CAST
name = sys.argv[1]; C = CAST[name]; SIZE = int(C.get('size', 512)); d = np.load(f'sim_{name}.npz'); v0, T1, T2 = d['v0'], d['T1'], d['T2']; hem, collar, waist = float(d['hem']), float(d['collar']), float(d['waist'])
race = next(k.split('/')[1].split('-')[0] for k in C['body'] if 'universal' not in k)
for k_, a_ in C.get('face', {'mouth-corner-puller': .75, 'mouth-part-later': .25}).items(): v0 = v0 + H.target(f'expression/units/{race}/{k_}') * a_
J = H.joints(v0); bone = lambda n: J[H.S['bones'][n]['head']]; WM = H.WM
w_of = lambda *names: sum(WM[:, H.IDX[n]] for n in H.ORDER if any(n.startswith(x) for x in names))
arm, foot = w_of('upperarm', 'lowerarm', 'wrist', 'metacarpal', 'finger'), w_of('foot', 'toe'); leg = w_of('upperleg', 'lowerleg', 'foot', 'toe')
T3 = pose.solve(H.body(C['body']), C['third']) if 'third' in C else T1
REL, REL3 = (np.array([b @ np.linalg.inv(a) for a, b in zip(T1, T)]) for T in (T2, T3))
def along(a, b, c):
    out = np.zeros(len(v0))
    for s in 'LR':
        A, B, K = bone(f'{a}.{s}'), bone(f'{b}.{s}'), bone(f'{c}.{s}'); m = (v0[:, 0] > 0) == (s == 'L'); t1 = ((v0 - A) @ (B - A)) / ((B - A) @ (B - A)); t2 = ((v0 - B) @ (K - B)) / ((K - B) @ (K - B)); out[m] = np.where(t2[m] > 0, 1 + t2[m], np.minimum(t1[m], 1))
    return out
tarm, tleg = along('upperarm01', 'lowerarm01', 'wrist'), along('upperleg01', 'lowerleg01', 'foot')
noise = lambda p, k: np.array([N3(Vector((x * k, y * k, z * k))) for x, y, z in p])
def split(f, *arrays):
    """Every quad in four."""
    f = np.asarray(f); e = np.sort(np.concatenate([f[:, [i, (i + 1) % 4]] for i in range(4)]), axis=1); u, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.reshape(4, -1); n = len(arrays[0]); m = n + len(u)
    out = [np.concatenate([a, (a[u[:, 0]] + a[u[:, 1]]) / 2, a[f].mean(1)]) for a in arrays]; c = m + np.arange(len(f)); E = inv + n
    return np.concatenate([np.stack([f[:, i], E[i], c, E[i - 1]], 1) for i in range(4)]), *out
def normals(v, f):
    n = np.zeros_like(v); a = np.cross(v[f[:, 2]] - v[f[:, 0]], v[f[:, 3 % f.shape[1]]] - v[f[:, 1]])
    for i in range(f.shape[1]): np.add.at(n, f[:, i], a)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def sub(faces, keep, v=v0):
    f = np.asarray(faces); f = f[keep[f].all(1)]; ids = np.unique(f); new = -np.ones(len(v), int); new[ids] = np.arange(len(ids)); return new[f], ids
parts = []          # name, posed points, faces, weights, colour, mask (shirt, trousers, skin), triangles in the light mesh, how much more picture it gets
def part(nm, v, f, w, col, mask, tris, big=1.0): parts.append(dict(name=nm, v=v, f=np.asarray(f), w=w, col=np.broadcast_to(col, (len(v), 3)).copy(), mask=np.broadcast_to(mask, (len(v), 3)).astype(float).copy(), tris=tris, big=big))
bodyf = np.array([H.F[i] for i in H.G['body']]); tights = np.array([H.F[i] for i in H.G['helper-tights']])
# ── Skin ──
J['joint-mouth'] = v0[H.groupverts['joint-mouth']].mean(0); ey = v0[H.groupverts['joint-l-eye']].mean(0); headpts = v0[H.groupverts['body']]; top = headpts[:, 1].max(); near_head = headpts[headpts[:, 1] > ey[1] - .6]; zb, zf = near_head[:, 2].min(), ey[2]; neck = bone('neck01')[1]
def line(z): zn = (z - zb) / (zf - zb); return ey[1] + np.interp(zn, [0, .3, .47, .6, .8, .92, 1.1], [-.72, -.42, .12, .3, .44, .62, .68]) * np.array((top - ey[1]) / 1.15)
def skin(nm, keep, tris, big):
    f, ids = sub(bodyf, keep); f, v, w, r = split(f, v0[ids], WM[ids], lips[ids]); base = np.array(C['skin']); n1, n2 = noise(v, 1.1), noise(v, 7.); c = base * (1 + .07 * n1 + .09 * n2)[:, None]
    red = np.zeros(len(v)); blob = lambda p, s: np.exp(-((v - np.array(p)) ** 2).sum(1) / s ** 2); chin = J['joint-mouth']
    for e in (-1, 1): red += .7 * blob((e * .48, chin[1] + .32, zf + .1), .3) + .7 * blob((e * .78, ey[1] - .2, (zb + zf) / 2 + .05), .35)
    red += .7 * blob((0, chin[1] + .42, zf + .45), .2); hw = w[:, [H.IDX[n] for n in H.ORDER if n.startswith(('finger', 'metacarpal'))]].sum(1); red += hw * .35
    c *= 1 + np.clip(red, 0, 1)[:, None] * np.array([.12, -.2, -.18]); 
    if C['body'].keys() and any('-male-' in k for k in C['body']):
        beard = np.clip(1.4 - ((v - [0, chin[1] - .15, zf - .1]) ** 2 / np.array([.75, .62, .9]) ** 2).sum(1), 0, 1) * (v[:, 1] < chin[1] + .35) * (v[:, 2] > zf - .75); c = c * (1 - .28 * beard[:, None]) + np.array(C['haircol']) * .1 * beard[:, None]
    c = c * (1 - .55 * r[:, None]) + base * np.array([.82, .5, .52]) * .55 * r[:, None]
    for e in (-1, 1):      # brows, and the dark line of the lashes
        q = v - np.array([e * ey[0], ey[1], ey[2]]); x = q[:, 0] * e; arch = .36 + .06 * np.cos((x - .05) * 3.2); b = np.clip(1.25 - np.abs(q[:, 1] - arch) / np.interp(x, [-.3, .05, .33], [.06, .055, .025]), 0, 1) * np.clip((.3 - np.abs(x - .03)) / .06, 0, 1) * (q[:, 2] > -.1); c = c * (1 - .8 * b[:, None]) + np.array(C['haircol']) * .8 * b[:, None]
        rr = np.sqrt((q[:, 0] / .17) ** 2 + (q[:, 1] / .085) ** 2); l = np.clip(1 - np.abs(rr - 1) / .3, 0, 1) * (q[:, 2] > -.02); c = c * (1 - .4 * l[:, None])
    if nm == 'head' and C['hair'] != 'cap': k = np.clip((v[:, 1] - line(v[:, 2]) + .05 * noise(v * [9, 1.5, 9], 1.)) / .09 + .5, 0, 1) * ~((np.abs(v[:, 0]) > .62) & (v[:, 1] < ey[1] + .12)); c = c * (1 - .92 * k[:, None]) + np.array(C['haircol']) * 1.1 * .92 * k[:, None]
    part(nm, H.skin(v, T1, w), f, w, c, (0, 0, 1), tris, big)
lips = np.zeros(len(v0))
for t in ('mouth/mouth-upperlip-volume-incr', 'mouth/mouth-lowerlip-volume-incr'): q = np.linalg.norm(H.target(t), axis=1); lips = np.maximum(lips, np.clip(q / q.max() * 1.6, 0, 1))
bare_arm = (arm > .5) & (tarm > C['top']['to'] - (.5 if C['top']['to'] < 1 else .75)); head_ = (v0[:, 1] > collar - .5) & (arm < .35) & (np.abs(v0[:, 0]) < 1.25); bare_leg = (leg > .5) & (tleg > C['bottom']['to'] - .3) & (foot < .7)
if 'hidden' not in C: skin('head', head_, 640, 1.9)
skin('arms', bare_arm, 420, 1.15)
if C['bottom']['to'] < 1.8: skin('legs', bare_leg, 200, .9)
# ── Eyes ──
for s, e in (('l', 1), ('r', -1)):
    f, ids = sub([H.F[i] for i in H.G[f'helper-{s}-eye']], np.ones(len(v0), bool)); f, v, w = split(f, v0[ids], WM[ids]); f, v, w = split(f, v, w); c0 = v.mean(0); q = v - c0; q /= np.linalg.norm(q, axis=1, keepdims=True); a = np.degrees(np.arccos(np.clip(q @ np.array([0, -.03, 1]), -1, 1)))
    c = np.where(a[:, None] < 13, .004, np.where(a[:, None] < 30, np.array(C.get('iris', (.05, .025, .012))), np.array([.5, .47, .44]))); part('eye' + s, H.skin(v, T1, w), f, w, c, (0, 0, 0), 44, 1.9)
# ── Clothes ──
for nm, mask, col, tris in (('bottom', (0, 1, 0), (.5, .5, .5), 560), ('top', (1, 0, 0), (.62, .62, .62), 620)):
    if nm + '_v' not in d: continue
    v, f, w = d[nm + '_v'], d[nm + '_f'], d[nm + '_w']; c = np.array(col) * (1 + .05 * noise(v, 2.2) + .05 * noise(v, 11.))[:, None]; part(nm, v, f, w, c, mask, tris, 1.0)
# ── Shoes ──
g0 = v0[H.groupverts['body'], 1].min(); f, ids = sub(tights, (tleg > 1.86) & (leg > .5)); n = normals(v0[ids], f); v = v0[ids] + n * np.where(v0[ids][:, 1:2] < g0 + 1.0, .1, .03); f, v, w = split(f, v, WM[ids]); v[:, 1] = np.maximum(v[:, 1], g0 - .12)
sole = v[:, 1] < g0 + .12; n = normals(v, f); v[sole] += n[sole] * [.07, 0, .07]; c = np.where(sole[:, None], np.array(C.get('sole', (.62, .61, .58))), np.array(C.get('shoe', (.045, .045, .05)))); sock = v[:, 1] > g0 + 1.05; c[sock] = C.get('sock', (.5, .5, .5)); part('shoes', H.skin(v, T1, w), f, w, c, (0, 0, 0), 260, .9)
# ── Hair ──
hair = C['hair']; hc = np.array(C['haircol'])
def strands(v, k=1.0):
    a = np.arctan2(v[:, 0], v[:, 2] - (zb + zf) / 2); h = v[:, 1]; p = np.c_[a * 7, h * .9, 0 * a]; return noise(p, 1.0) * .6 + noise(np.c_[a * 21, h * 1.6, 0 * a + 5], 1.0) * .4
def scalp(thick, lift=0.0, by=None):
    keep = (v0[:, 1] > line(v0[:, 2]) + lift - .3) & (w_of('head', 'tempor', 'special', 'oculi', 'front') > .2) & (np.arange(len(v0)) < len(H.groupverts['body'])) & ~((np.abs(v0[:, 0]) > .66) & (v0[:, 1] < ey[1] + .18) & (v0[:, 2] > (zb * .55 + zf * .45)))
    f, ids = sub(bodyf, keep); f, v, w = split(f, v0[ids], WM[ids]); f, v, w = split(f, v, w); n = normals(v, f); up_ = np.clip((v[:, 1] - line(v[:, 2]) - lift) / .5, 0, 1); s = strands(v); t = -.05 + .065 * np.clip((v[:, 1] - line(v[:, 2]) - lift + .06) / .16, 0, 1) + thick * up_ ** .6 * (1 + .35 * s) + (.06 * up_ * np.clip(n[:, 1], 0, 1) * (thick > .08)); return f, v + n * t[:, None], w, s
def addhair(v, f, w, s, tris=300, big=1.1): part('hair', H.skin(v, T1, w), f, w, hc * np.clip(1 + .75 * s, .25, 2.2)[:, None], (0, 0, 0), tris, big)
def grid(rows, w_bone='head'):
    """A tube through rings of points."""
    R = np.array(rows); a, b = R.shape[:2]; v = R.reshape(-1, 3); f = [[i * b + j, i * b + (j + 1) % b, (i + 1) * b + (j + 1) % b, (i + 1) * b + j] for i in range(a - 1) for j in range(b)]; w = np.zeros((len(v), len(H.ORDER))); w[:, H.IDX[w_bone]] = 1; return v, np.array(f), w
def tube(pts, rad, flat=1.0, n=18):
    pts = np.array(pts, float); t = np.linspace(0, 1, 22); k = np.linspace(0, 1, len(pts)); p = np.c_[[np.interp(t, k, pts[:, i]) for i in range(3)]].T; r = np.interp(t, np.linspace(0, 1, len(rad)), rad); a = np.linspace(0, 2 * np.pi, n, endpoint=False); return [[(q[0] + np.cos(x) * s, q[1], q[2] + np.sin(x) * s * flat) for x in a] for q, s in zip(p, r)]
if hair in ('short', 'buzz', 'bun', 'tail', 'long', 'cap') and 'hidden' not in C:
    f, v, w, s = scalp({'short': .15, 'buzz': .03, 'bun': .07, 'tail': .08, 'long': .14, 'cap': .06}[hair]); addhair(v, f, w, s, 300 if hair != 'cap' else 150)
    mid = (zb + zf) / 2
    if hair == 'bun': v, f, w = grid([[(np.cos(a) * np.sin(b) * .42, top + .12 + np.cos(b) * .36, zb + .42 + np.sin(a) * np.sin(b) * .42) for a in np.linspace(0, 2 * np.pi, 20, endpoint=False)] for b in np.linspace(.05, 3.09, 12)]); addhair(v, f, w, strands(v * [1, 1, 1.]), 90)
    if hair == 'tail': v, f, w = grid(tube([(0, top - .28, zb + .1), (0, top - .2, zb - .25), (.02, top - .7, zb - .48), (.05, top - 1.7, zb - .35), (.06, top - 2.9, zb - .15)], [.1, .2, .27, .22, .03])); addhair(v, f, w, noise(v * [6, .8, 6], 1.) , 110)
    if hair == 'long':
        rows = []
        for y_ in np.linspace(top - .35, neck - .75, 20):
            k = (top - y_) / (top - neck); r = np.interp(k, [.1, .4, .8, 1.2], [.68, .86, .88, .8]); ring = []
            for a in np.linspace(-2.05, 2.05, 30): ring.append((np.sin(a) * r, y_ + .1 * np.cos(a * 2), mid - .12 - np.cos(a) * (r * .98) * np.interp(k, [.1, .6, 1.2], [1, .95, 1.1])))
            rows.append(ring + [((x * .9), yy, zz + .12) for x, yy, zz in ring[::-1]])
        v, f, w = grid(rows); addhair(v, f, w, noise(v * [7, .6, 7], 1.), 200, .9)
if hair == 'cap':
    rows = []; hy = ey[1] + .52; cz = (zb + zf) / 2 + .02; rx, rz = .84, (zf - zb) / 2 + .2
    for b in np.linspace(0, 1, 14): h = np.sin(b * np.pi / 2); r = np.cos(b * np.pi / 2) ** .62; rows.append([(np.cos(a) * rx * r, hy + h * (top - hy + .2), cz + np.sin(a) * rz * r) for a in np.linspace(0, 2 * np.pi, 36, endpoint=False)])
    v, f, w = grid(rows); part('cap', H.skin(v, T1, w), f, w, np.array([.5, .5, .5]) * (1 + .06 * noise(v, 9.))[:, None], (.55, 0, 0), 150, 1.2)
    rows = []
    for t in np.linspace(0, 1, 8): rows.append([(np.sin(a) * (rx - .02 + .04 * t), hy + .03 - .16 * t - .2 * (np.sin(a) ** 2) * t * .9, cz + np.cos(a) * (rz - .03) + t * .78 * max(np.cos(a * .95), 0)) for a in np.linspace(-1.25, 1.25, 20)])
    R = np.array(rows); a, b = R.shape[:2]; v = R.reshape(-1, 3); f = np.array([[i * b + j, i * b + j + 1, (i + 1) * b + j + 1, (i + 1) * b + j] for i in range(a - 1) for j in range(b - 1)]); w = np.zeros((len(v), len(H.ORDER))); w[:, H.IDX['head']] = 1; part('visor', H.skin(v, T1, w), f, w, (.3, .3, .3), (.55, 0, 0), 60)
if C.get('phone'):
    a = H.skin(v0, T1)[H.S['joints'][H.S['bones']['finger2-2.L']['head']]].mean(0); b = H.skin(v0, T1)[H.S['joints'][H.S['bones']['finger2-2.R']['head']]].mean(0); c = (a + b) / 2 + [0, .25, .1]; x, y_, z = .8, .4, .045
    v = np.array([(i * x, j * y_, k * z) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]) + c; f = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]; w = np.zeros((8, len(H.ORDER))); w[:, H.IDX['wrist.L']] = 1; part('phone', v, f, w, (.02, .02, .025), (0, 0, 0), 12)
ground = min(p['v'][:, 1].min() for p in parts if p['name'] == 'shoes') if 'hidden' not in C else 0
# ── Light and shade in the folds ──
allv, allf, n = [], [], 0
for p in parts: allv.append(p['v'] / 10); allf += (p['f'] + n).tolist(); n += len(p['v'])
tree = BVHTree.FromPolygons(np.concatenate(allv).tolist(), allf); k = (1 + 5 ** .5) / 2; i = np.arange(26) + .5; ph, th = np.arccos(1 - 2 * i / 26), 2 * np.pi * i / k; dirs = np.c_[np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)]
for p in parts:
    nn = normals(p['v'], p['f']); cen = p['v'].mean(0)
    p['n'] = nn; ao = np.zeros(len(nn))
    for j, (q, m) in enumerate(zip(p['v'] / 10, nn)):
        s = dirs @ m; D = np.where(s[:, None] < 0, dirs - 2 * s[:, None] * m, dirs); o = Vector(q + m * .003); c = np.abs(s); hit = np.array([tree.ray_cast(o, Vector(x), .45)[3] or 9 for x in D[::2] if True]); ao[j] = ((hit > 1) * 1.0 + (hit < 1) * np.clip(hit / .45, 0, 1) * .8) @ c[::2] / c[::2].sum()
    near = np.sort(np.concatenate([p['f'][:, [i, (i + 1) % p['f'].shape[1]]] for i in range(p['f'].shape[1])]), axis=1); deg = np.zeros(len(ao)); np.add.at(deg, near.ravel(), 1)
    for _ in range(3): q = np.zeros(len(ao)); np.add.at(q, near[:, 0], ao[near[:, 1]]); np.add.at(q, near[:, 1], ao[near[:, 0]]); ao = .4 * ao + .6 * q / np.maximum(deg, 1)
    if p['name'].startswith('eye'): ao[:] = .9
    p['ao'] = ao; p['col'] *= (.42 + .58 * np.clip(ao * 1.1, 0, 1))[:, None]
# ── Blender: light meshes, one picture for all parts ──
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 4; sc.render.threads_mode = 'FIXED'; sc.render.threads = 1; sc.cycles.use_denoising = False; sc.render.bake.margin = 0
U = lambda v: np.c_[v[:, 0], -v[:, 2], v[:, 1] - ground] / 10
def obj(nm, v, f):
    m = bpy.data.meshes.new(nm); m.from_pydata(U(v).tolist(), [], np.asarray(f).tolist()); m.validate(); [setattr(q, 'use_smooth', True) for q in m.polygons]; o = bpy.data.objects.new(nm, m); sc.collection.objects.link(o); return o
def pick(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def decimate(o, tris):
    now = sum(len(q.vertices) - 2 for q in o.data.polygons)
    if now > tris: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / now; m.use_collapse_triangulate = True; pick(o); bpy.ops.object.modifier_apply(modifier='d')
lows = []
for p in parts:
    h = p['high'] = obj('high_' + p['name'], p['v'], p['f'])
    for a in ('col', 'mask'): c = h.data.attributes.new(a, 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.c_[np.clip(p[a], 0, 4), np.ones(len(p['v']))].ravel())
    if not p['tris']: continue
    o = obj('low_' + p['name'], p['v'], p['f']); decimate(o, p['tris'])
    x = o.vertex_groups.new(name='part'); [v.co.__imul__(p['big']) for v in o.data.vertices]; o['big'] = p['big']; o['part'] = p['name']; lows.append((p, o))
# all at once into one square; what matters more is bigger while it is laid out
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for _, o in lows]; bpy.context.view_layer.objects.active = lows[0][1]
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=np.radians(72), island_margin=.008, area_weight=.3, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
for p, o in lows: [v.co.__imul__(1 / p['big']) for v in o.data.vertices]
img = {k: bpy.data.images.new(k, SIZE, SIZE, float_buffer=True) for k in ('col', 'mask', 'nor')}
for i_ in img.values(): i_.colorspace_settings.name = 'Non-Color'
[i_.pixels.foreach_set(np.full(SIZE * SIZE * 4, -1, 'f4')) for i_ in img.values()]
def emit(a):
    m = bpy.data.materials.new('e' + a); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputMaterial'); e = t.nodes.new('ShaderNodeEmission'); q = t.nodes.new('ShaderNodeAttribute'); q.attribute_name = a; t.links.new(q.outputs['Color'], e.inputs['Color']); t.links.new(e.outputs[0], o.inputs[0]); return m
E = {a: emit(a) for a in ('col', 'mask')}; lm = bpy.data.materials.new('low'); lm.use_nodes = True; tn = lm.node_tree.nodes.new('ShaderNodeTexImage'); lm.node_tree.nodes.active = tn
for _, o in lows: o.data.materials.append(lm)
b = sc.render.bake; b.use_selected_to_active = True; b.cage_extrusion = .012; b.max_ray_distance = .03; b.use_clear = False
for o in sc.objects: o.hide_render = True
for p, o in lows:
    o.hide_render = False; src = [q for q in parts if q is p ]
    for q in src: q['high'].hide_render = False
    for a in ('col', 'mask', 'nor'):
        for q in src: q['high'].data.materials.clear(); q['high'].data.materials.append(E['col' if a == 'nor' else a])
        tn.image = img[a]; bpy.ops.object.select_all(action='DESELECT'); [q['high'].select_set(True) for q in src]; o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type='NORMAL' if a == 'nor' else 'EMIT')
    o.hide_render = True
    for q in src: q['high'].hide_render = True
def spread(a):
    """Colour flows over the edges of the pieces into the empty places."""
    a = a.copy(); have = a[..., 2] >= -.5
    for _ in range(40):
        if have.all(): break
        q, n = np.zeros_like(a), np.zeros(a.shape[:2])
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)): h = np.roll(have, (dy, dx), (0, 1)); q += np.roll(a, (dy, dx), (0, 1)) * h[..., None]; n += h
        new = ~have & (n > 0); a[new] = q[new] / n[new][:, None]; have |= new
    a[~have] = a[have].mean(0); return a
for a, i_ in img.items(): px = np.empty(SIZE * SIZE * 4, 'f4'); i_.pixels.foreach_get(px); PX = (px.reshape(SIZE, SIZE, 4)[::-1, :, :3].astype('f8')); bad = (PX[..., 2] < .72) & (PX[..., 2] > -.5) & (a == 'nor'); PX[bad] = (.5, .5, 1); np.save(f'bake_{name}_{a}.npy', spread(PX).astype('f2'))
# one light mesh, then two lighter ones
for p, o in lows:
    at = o.data.attributes.new('piece', 'INT', 'POINT'); at.data.foreach_set('value', [next(i for i, q in enumerate(parts) if q is p)] * len(o.data.vertices))
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for _, o in lows]; bpy.context.view_layer.objects.active = lows[0][1]; bpy.ops.object.join(); near = bpy.context.view_layer.objects.active
from scipy.spatial import cKDTree
def export(o):
    m = o.data; m.calc_loop_triangles(); tri = np.array([t.loops[:] for t in m.loop_triangles]); lv = np.array([l.vertex_index for l in m.loops]); co = np.array([v.co[:] for v in m.vertices]); uv = np.array([u.uv[:] for u in m.uv_layers.active.data]); no = np.array([q.vector[:] for q in m.corner_normals]); pc = np.array([q.value for q in m.attributes['piece'].data]); P0 = np.c_[co[:, 0], co[:, 2], -co[:, 1]]; B = np.zeros_like(P0); D3 = np.zeros_like(P0)
    for i in np.unique(pc):
        p = parts[int(i)]; q = pc == i; hv = np.c_[p['v'][:, 0], p['v'][:, 1] - ground, p['v'][:, 2]] / 10; j = cKDTree(hv).query(P0[q])[1]; Mx = np.einsum('vb,bij->vij', p['w'][j], REL); W_ = P0[q] * 10 + [0, ground, 0]; M3 = np.einsum('vb,bij->vij', p['w'][j], REL3); D3[q] = (np.einsum('vij,vj->vi', M3[:, :3], np.c_[W_, np.ones(len(W_))]) - [0, ground, 0]) / 10; B[q] = (np.einsum('vij,vj->vi', Mx[:, :3], np.c_[W_, np.ones(len(W_))]) - [0, ground, 0]) / 10
    key = np.c_[lv, np.round(uv * 4096), np.round(no * 40)].astype(int); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); N_ = np.c_[no[:, 0], no[:, 2], -no[:, 1]]; kind = np.array([[255 * (q['name'] in ('top', 'cap', 'visor')), 255 * (q['name'] == 'bottom'), 255 * (q['name'] in ('head', 'arms', 'legs')), 255 * (q['name'] == 'hair')] for q in parts], 'u1')[pc[lv[first]].astype(int)]; return dict(k=kind, p=P0[lv[first]], b=B[lv[first]], t=D3[lv[first]], n=N_[first], uv=uv[first], i=inv.reshape(-1)[tri])
out = {f'near_{k}': a for k, a in export(near).items()}; total = len(out['near_i'])
for lod, k in (('mid', .3), ('far', .085)):
    o = near.copy(); o.data = near.data.copy(); sc.collection.objects.link(o); decimate(o, int(total * k)); out.update({f'{lod}_{q}': a for q, a in export(o).items()})
np.savez(f'out_{name}.npz', **out); print(name, 'finished', {k: (len(out[k + '_p']), len(out[k + '_i'])) for k in ('near', 'mid', 'far')}, 'parts', [p['name'] for p in parts])
