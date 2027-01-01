"""Poses by where the hands go. All in the units of the model (decimetres), x to the person's left, y up, z to the front."""
import numpy as np, human as H
nrm = lambda a: np.asarray(a, float) / np.linalg.norm(a)
def frame(d, n):
    d = nrm(d); n = np.asarray(n, float); n = nrm(n - d * (n @ d)); return np.array([d, n, np.cross(d, n)]).T
def solve(v, spec):
    """spec: {turns: {bone: [(axis, deg)]}, L/R: {hand: point from the middle between the shoulders, elbow: which way it points, dir, palm, curl, thumb}}. Mirrored for R by hand. Returns transforms."""
    J = H.joints(v); turns = dict(spec.get('turns', {})); G = {}; M = {}
    head = {n: J[b['head']] for n, b in H.S['bones'].items()}
    want = {}
    for side, e in (('L', 1), ('R', -1)):
        a = spec.get(side)
        if a: want[side] = a
    mid = None
    def put(n, R):       # world turn R for bone n, in place of what the parent gives
        b = H.S['bones'][n]; P = M[b['parent']]; h = head[n]; at = P[:3, :3] @ h + P[:3, 3]; m = np.eye(4); m[:3, :3] = R; m[:3, 3] = at - R @ h; M[n] = m
    over = {}
    for n in H.ORDER:
        b = H.S['bones'][n]; side = n[-1] if n[-2:] in ('.L', '.R') else None; base = n[:-2] if side else n
        if side in want and base == 'upperarm01':
            e = 1 if side == 'L' else -1; w = want[side]; P = M[b['parent']]
            S_, E_, W_ = head[n], head[f'lowerarm01.{side}'], head[f'wrist.{side}']; l1, l2 = np.linalg.norm(E_ - S_), np.linalg.norm(W_ - E_)
            s1 = P[:3, :3] @ S_ + P[:3, 3]; chest = (M['spine01'] if 'spine01' in M else np.eye(4)); c0 = (head['upperarm01.L'] + head['upperarm01.R']) / 2; c = chest[:3, :3] @ c0 + chest[:3, 3]; c[0] = (chest[:3, :3] @ c0 + chest[:3, 3])[0]
            t = c + np.array(w['hand'], float); r = t - s1; d = min(np.linalg.norm(r), (l1 + l2) * .995); u = nrm(r); k = (l1 * l1 - l2 * l2 + d * d) / (2 * d); h = np.sqrt(max(l1 * l1 - k * k, 1e-6)); q = np.array(w['elbow'], float); q = nrm(q - u * (q @ u))
            e1 = s1 + u * k + q * h; w1 = s1 + u * d
            a0 = nrm(E_ - S_); front = np.array([0, 0, 1.]); fl0 = np.cross(a0, front); fl1 = np.cross(e1 - s1, w1 - e1); fl1 = nrm(fl1)
            over[f'upperarm01.{side}'] = frame(e1 - s1, fl1) @ frame(E_ - S_, fl0).T; b0 = nrm(W_ - E_)
            low = frame(w1 - e1, fl1) @ frame(W_ - E_, np.cross(b0, front)).T
            tip = head[f'finger3-1.{side}']; hd = nrm(tip - W_); thumb = np.array([0, 0, 1.]); palm = np.cross(hd, thumb) * e * 1.0
            hand = frame(w['dir'], w['palm']) @ frame(hd, palm).T if 'dir' in w else low
            # the forearm takes half of how the hand is turned around it
            over[f'lowerarm01.{side}'] = low; rel = hand @ low.T; ax = nrm(w1 - e1); tw = np.arctan2(*(lambda p: (np.cross(p, rel @ p) @ ax, p @ (rel @ p)))(nrm(np.cross(ax, [.3, .9, .2])))) ; over[f'lowerarm02.{side}'] = H.rot(ax, np.degrees(tw) * .55) @ low; over[f'wrist.{side}'] = hand
        R = None
        if n in over: put(n, over[n]); continue
        L = np.eye(3)
        if side in want and base.startswith('finger'):
            w = want[side]; f = int(base[6]); j = int(base[8]); W_ = head[f'wrist.{side}']; e = 1 if side == 'L' else -1; hd = nrm(head[f'finger3-1.{side}'] - W_); palm = np.cross(hd, [0, 0, 1.]) * e
            own = nrm(head[f'finger{f}-{j + 1}.{side}'] - head[n]) if j < 3 else nrm(J[b['tail']] - head[n])
            if f == 1: cu = w.get('thumb', (10, 10, 10))[j - 1]; L = H.rot(np.cross(own, palm * .6 - np.array([0, 0, 1.]) * .8), cu)
            else: cu = w.get('curl', (12, 18, 12)); cu = cu[j - 1] if not isinstance(cu[0], tuple) else cu[f - 2][j - 1]; L = H.rot(np.cross(own, palm), cu)
        for ax, deg in turns.get(n, []): L = H.rot(ax, deg) @ L
        h = head[n]; m = np.eye(4); m[:3, :3] = L; m[:3, 3] = h - L @ h
        M[n] = (M[b['parent']] if b['parent'] else np.eye(4)) @ m
    return np.array([M[n] for n in H.ORDER])
def mid(spec, rest, k):
    """Between the arms of the rest pose and this one, for the cloth to follow."""
    return spec
