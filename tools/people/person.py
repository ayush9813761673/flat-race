"""One spectator: a CC0 body, a pose, simulated clothes, hair and shoes. Writes high_<name>.npz with everything in metres, y up, looking to +z."""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, human as H, pose as P
from cast import CAST
name = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else sys.argv[1]; C = CAST[name]; rng = np.random.default_rng(abs(hash(name)) % 1 + len(name) + sum(map(ord, name)))
v0 = H.body(C['body']); J = H.joints(v0); bone = lambda n: J[H.S['bones'][n]['head']]
WM = H.WM; w_of = lambda *names: sum(WM[:, H.IDX[n]] for n in H.ORDER if any(n.startswith(x) for x in names))
low = v0[H.groupverts['body'], 1].min()
arm = w_of('upperarm', 'lowerarm', 'wrist', 'metacarpal', 'finger', 'shoulder01') ; fore = w_of('lowerarm', 'wrist', 'metacarpal', 'finger'); leg = w_of('upperleg', 'lowerleg', 'foot', 'toe'); foot = w_of('foot', 'toe'); headw = w_of('head', 'jaw', 'special', 'levator', 'oculi', 'oris', 'orbic', 'risor', 'tempor', 'eye', 'tongue')
def along(a, b, c):        # 0..1 from a to b, 1..2 from b to c, per vertex and side
    out = np.zeros(len(v0))
    for s in 'LR':
        A, B, K = bone(f'{a}.{s}'), bone(f'{b}.{s}'), bone(f'{c}.{s}'); m = (v0[:, 0] > 0) == (s == 'L')
        t1 = ((v0 - A) @ (B - A)) / ((B - A) @ (B - A)); t2 = ((v0 - B) @ (K - B)) / ((K - B) @ (K - B)); out[m] = np.where(t2[m] > 0, 1 + t2[m], np.minimum(t1[m], 1))
    return out
tarm, tleg = along('upperarm01', 'lowerarm01', 'wrist'), along('upperleg01', 'lowerleg01', 'foot')
y = v0[:, 1]; crotch = bone('upperleg01.L')[1]; waist = crotch + (bone('spine03')[1] - crotch) * .62; neck = bone('neck01')[1]
NB = len(H.groupverts['body']); tights = np.array([H.F[i] for i in H.G['helper-tights']]); bodyf = np.array([H.F[i] for i in H.G['body']])
T1 = P.solve(v0, C['pose']); T2 = P.solve(v0, C['move'])
rest = {'turns': {}}; STEPS = 12
def between(k):            # turns of the bones, spread evenly: polar steps of each world matrix
    from mathutils import Matrix, Quaternion
    out = np.zeros_like(T1)
    for i, n in enumerate(H.ORDER):
        q = Matrix(T1[i][:3, :3].tolist()).to_quaternion(); R = np.array(Quaternion((1, 0, 0, 0)).slerp(q, k).to_matrix()); b = H.S['bones'][n]; h = J[b['head']]
        par = out[H.IDX[b['parent']]] if b['parent'] else None; at = h if par is None else par[:3, :3] @ h + par[:3, 3]; root = T1[i][:3, :3] @ h + T1[i][:3, 3] if par is None else None
        if root is not None: at = h + (root - h) * k
        out[i, :3, :3] = R; out[i, :3, 3] = at - R @ h; out[i, 3, 3] = 1
    return out
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.threads_mode = 'FIXED'; sc.render.threads = 1
U = lambda v: np.c_[v[:, 0], -v[:, 2], v[:, 1]] / 10
back = lambda v: np.c_[v[:, 0], v[:, 2], -v[:, 1]] * 10
def obj(nm, v, f):
    m = bpy.data.meshes.new(nm); m.from_pydata(U(v).tolist(), [], [list(map(int, q)) for q in f]); m.validate(); o = bpy.data.objects.new(nm, m); sc.collection.objects.link(o); return o
def keyed(o, shapes, first, last):
    o.shape_key_add(name='rest')
    for i, s in enumerate(shapes):
        k = o.shape_key_add(name=str(i)); k.data.foreach_set('co', U(s).ravel())
    n = len(shapes)
    for i in range(n):
        k = o.data.shape_keys.key_blocks[str(i)]
        for j in range(-1, n):
            k.value = 1.0 if j == i else 0.0; k.keyframe_insert('value', frame=first + (last - first) * (j + 1) / n)
    act = o.data.shape_keys.animation_data.action
    for fc in (act.fcurves if hasattr(act, 'fcurves') else [c for l in act.layers for s in l.strips for b in s.channelbags for c in b.fcurves]):
        for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
def cut(faces, keep):      # faces whose points are all kept, with their own numbering
    f = faces[keep[faces].all(1)]; ids = np.unique(f); new = -np.ones(len(v0), int); new[ids] = np.arange(len(ids)); return ids, new[f]
def split(v, f, w):        # every quad in four, smoothly
    edges = {}; V = [*v]; W_ = [*w]; out = []
    def midp(a, b):
        k = (min(a, b), max(a, b))
        if k not in edges: edges[k] = len(V); V.append((v[a] + v[b]) / 2); W_.append((w[a] + w[b]) / 2)
        return edges[k]
    for q in f:
        c = len(V); V.append(v[q].mean(0)); W_.append(w[q].mean(0)); m = [midp(q[i], q[(i + 1) % 4]) for i in range(4)]
        for i in range(4): out.append([q[i], m[i], c, m[i - 1]])
    return np.array(V), np.array(out), np.array(W_)
def normals(v, f):
    n = np.zeros_like(v); a = np.cross(v[f[:, 2]] - v[f[:, 0]], v[f[:, 3 % f.shape[1]]] - v[f[:, 1]])
    for i in range(f.shape[1]): np.add.at(n, f[:, i], a)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
steps = [between((i + 1) / STEPS) for i in range(STEPS)]; steps[-1] = T1
LAST = 46; END = 46 + int(C.get('settle', 34))
coll = obj('body', v0[:NB] if (H.groupverts['body'] == np.arange(NB)).all() else v0, bodyf)
N0 = len(coll.data.vertices); keyed(coll, [H.skin(v0, t)[:N0] for t in steps], 2, LAST); coll.modifiers.new('c', 'COLLISION'); coll.collision.thickness_outer = .006; coll.collision.cloth_friction = 8
made = []
def smooth_rim(v, f, rim):
    on = np.zeros(len(v), bool); on[rim] = True; near = [set() for _ in v]
    for q in f:
        for i in range(4): a, b = q[i], q[(i + 1) % 4]; near[a].add(b); near[b].add(a)
    for _ in range(6):
        new = v.copy()
        for i in rim:
            l = [j for j in near[i] if on[j]]
            if l: new[i] = (v[i] + v[l].mean(0)) / 2
        band = {j for i in rim for j in near[i] if not on[j]}
        for i in band: new[i] = (v[i] + v[list(near[i])].mean(0)) / 2
        v[:] = new
def to_t(v, ids, t, a, b, c, at):
    o = v.copy()
    for s, m in (('L', v[:, 0] > 0), ('R', v[:, 0] <= 0)):
        A, B, K = bone(f'{a}.{s}'), bone(f'{b}.{s}'), bone(f'{c}.{s}'); d = np.where(t[ids][m][:, None] < 1, B - A, K - B); o[m] = v[m] + d * (at - t[ids][m])[:, None]
    return o
def trim_legs(v, ids):
    o = to_t(v, ids, tleg, 'upperleg01', 'lowerleg01', 'foot', bot['to']); up_ = v[:, 1] > crotch + .5; o[up_] = v[up_]; o[up_, 1] = waist + .12; return o
def trim_top(v, ids):
    o = v.copy(); q = (arm[ids] > .6) & (tarm[ids] > .2); o[q] = to_t(v, ids, tarm, 'upperarm01', 'lowerarm01', 'wrist', top['to'])[q]; low_ = ~q & (v[:, 1] < waist); o[low_, 1] = hem; n_ = ~q & ~low_; o[n_, 1] = collar + .28 - .42 * np.clip((v[n_, 2] - bone('neck01')[2]) / 1.0, -.6, 1); return o
def edge(f):
    from collections import Counter
    c = Counter(tuple(sorted((q[i], q[(i + 1) % 4]))) for q in f for i in range(4)); return np.unique([i for k, n in c.items() if n == 1 for i in k])
def garment(nm, keep, loose, gap, pin, stiff=8, grow=0.0, trim=None):
    ids, f = cut(tights, keep); v = v0[ids].copy(); rim = edge(f); v[rim] = trim(v[rim], ids[rim]); smooth_rim(v, f, rim); w = WM[ids]; n = normals(v, f); v = loose(v + n * gap, ids, n); v, f, w = split(v, f, w)
    o = obj(nm, v, f); g = o.vertex_groups.new(name='pin'); pv = pin(v)
    for i in np.nonzero(pv > 0)[0]: g.add([int(i)], float(pv[i]), 'REPLACE')
    keyed(o, [H.skin(v, t, w) for t in steps], 2, LAST)
    m = o.modifiers.new('cloth', 'CLOTH'); s = m.settings; s.quality = 7; s.mass = .25; s.tension_stiffness = s.compression_stiffness = 14; s.shear_stiffness = 5; s.bending_stiffness = stiff / 20; s.bending_damping = .3; s.air_damping = 2.5; s.vertex_group_mass = 'pin'; s.pin_stiffness = 1; s.shrink_min = -grow
    m.collision_settings.distance_min = .005 if nm == 'bottom' else .011; m.collision_settings.collision_quality = 3; m.point_cache.frame_start = 1; m.point_cache.frame_end = END
    made.append((nm, o, f, w)); return o
ring = lambda c, k, v: np.c_[c[0] + (v[:, 0] - c[0]) * k, v[:, 1], c[1] + (v[:, 2] - c[1]) * k]
bot, top = C['bottom'], C['top']
def loose_legs(v, ids, n):
    o = v.copy(); t = tleg[ids]; L = leg[ids]
    for s, m in (('L', v[:, 0] > 0), ('R', v[:, 0] <= 0)):
        A, B, K = bone(f'upperleg01.{s}'), bone(f'lowerleg01.{s}'), bone(f'foot.{s}'); m = m & (L > .5); tt = np.clip(t[m], 0, 2)[:, None]; c = np.where(tt < 1, A + (B - A) * tt, B + (K - B) * (tt - 1)); k = np.interp(tt[:, 0], [0, .35, 1, 1.5, 2], bot['wide'])[:, None]; d = v[m] - c; d[:, 1] = 0
        o[m] = v[m] + d * (k - 1)
    return o
garment('bottom', (y < waist + .3) & ((tleg < bot['to'] + .04) | (leg < .5)) & (foot < .5) & (arm < .3), loose_legs, .07, lambda v: np.clip((v[:, 1] - waist + .35) / .3, 0, 1), bot.get('stiff', 3), .035, trim_legs)
hem = crotch + top.get('hem', .2)
def loose_top(v, ids, n):
    o = v.copy(); A = arm[ids]; c = np.array([0, bone('spine03')[2]]); chest = bone('spine01')[1]; k = np.interp(v[:, 1], [hem, waist, chest, chest + 1.2], top['wide'])[:, None]; m = A < .5
    o[m] = ring(c, k[:, 0], v)[m]
    for s, mm in (('L', v[:, 0] > 0), ('R', v[:, 0] <= 0)):
        q = mm & (A >= .5); S_, E_, W_ = bone(f'upperarm01.{s}'), bone(f'lowerarm01.{s}'), bone(f'wrist.{s}'); tt = np.clip(tarm[ids][q], 0, 2)[:, None]; cc = np.where(tt < 1, S_ + (E_ - S_) * tt, E_ + (W_ - E_) * (tt - 1)); k = np.interp(tt[:, 0], [0, .5, 1, 2], top['sleeve'])[:, None]; d = v[q] - cc; o[q] = v[q] + d * (k - 1)
    return o
collar = neck + top.get('neck', -.05)
garment('top', (y > hem) & (y < collar + 1) & (headw < .5) & ((arm < .5) | (tarm < top['to'] + .08)) & (leg < .9) & ~((y > collar + .25) & (arm < .3)), loose_top, top.get('gap', .1), lambda v: np.where((v[:, 1] > collar - .25) & (abs(v[:, 0]) < 1.3), 1.0, 0.0), top.get('stiff', 1.5), top.get('grow', .02), trim_top)
sc.frame_start, sc.frame_end = 1, END
for fr in range(1, END + 1): sc.frame_set(fr)
dg = bpy.context.evaluated_depsgraph_get(); parts = {}
for nm, o, f, w in made:
    m = o.evaluated_get(dg).to_mesh(); co = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', co); parts[nm] = (back(co.reshape(-1, 3)), f, w)
np.savez(f'sim_{name}.npz', **{f'{k}_{i}': a for k, p in parts.items() for i, a in zip('vfw', p)}, T1=T1, T2=T2, v0=v0, hem=hem, collar=collar, waist=waist)
print(name, 'simulated', {k: len(p[0]) for k, p in parts.items()}, 'span', {k: np.ptp(p[0], axis=0).round(1).tolist() for k, p in parts.items()})
