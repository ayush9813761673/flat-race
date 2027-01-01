"""The CC0 human of MakeHuman as numpy arrays: body shapes, skeleton, skin weights, poses."""
import json, os, numpy as np
D = os.environ['MH']        # makehuman/data of https://github.com/makehumancommunity/makehuman
V, F, G, UV, FT = [], [], {}, [], []
g = None
for l in open(f'{D}/3dobjs/base.obj'):
    p = l.split()
    if not p: continue
    if p[0] == 'v': V.append([float(x) for x in p[1:4]])
    elif p[0] == 'vt': UV.append([float(x) for x in p[1:3]])
    elif p[0] == 'g': g = p[1]
    elif p[0] == 'f':
        G.setdefault(g, []).append(len(F)); F.append([int(x.split('/')[0]) - 1 for x in p[1:]]); FT.append([int(x.split('/')[1]) - 1 for x in p[1:]])
V = np.array(V); UV = np.array(UV)
groupverts = {k: np.unique(np.concatenate([F[i] for i in v])) for k, v in G.items()}
def target(name):
    out = np.zeros_like(V)
    for l in open(f'{D}/targets/{name}.target'):
        p = l.split()
        if p and p[0][0] != '#': out[int(p[0])] = [float(x) for x in p[1:4]]
    return out
W = json.load(open(f'{D}/rigs/default_weights.mhw'))['weights']
S = json.load(open(f'{D}/rigs/default.mhskel'))
ORDER = []
def walk(n):
    ORDER.append(n)
    for k, b in S['bones'].items():
        if b['parent'] == n: walk(k)
for k, b in S['bones'].items():
    if not b['parent']: walk(k)
IDX = {n: i for i, n in enumerate(ORDER)}
WM = np.zeros((len(V), len(ORDER)))
for n, l in W.items():
    for i, w in l: WM[int(i), IDX[n]] = w
s = WM.sum(1, keepdims=True); WM = np.where(s > 0, WM / np.maximum(s, 1e-9), 0); WM[s[:, 0] == 0, IDX['root']] = 1
def joints(v): return {n: v[np.array(l)].mean(0) for n, l in S['joints'].items()}
def body(mix):
    v = V.copy()
    for n, w in mix.items(): v += target(n) * w
    return v
def rot(axis, deg):
    a = np.array(axis, float); a /= np.linalg.norm(a); t = np.radians(deg); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
def transforms(v, turns):
    """turns: {bone: [(axis, degrees), ...]} in world axes of the rest pose (x to the person's left, y up, z to the front). Returns 4x4 for every bone."""
    J = joints(v); M = {}
    for n in ORDER:
        b = S['bones'][n]; h = J[b['head']]; R = np.eye(3)
        for ax, deg in turns.get(n, []): R = rot(ax, deg) @ R
        L = np.eye(4); L[:3, :3] = R; L[:3, 3] = h - R @ h
        M[n] = (M[b['parent']] if b['parent'] else np.eye(4)) @ L
    return np.array([M[n] for n in ORDER])
def skin(v, T, w=None):
    w = WM if w is None else w
    return np.einsum('vb,bij,vj->vi', w, T[:, :3], np.c_[v, np.ones(len(v))])
