"""Shared tools: meshes as numpy arrays, light in the folds, light copies with one picture for all. Metres, y up."""
import bpy, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.noise import noise as N3
from scipy.spatial import cKDTree
noise = lambda p, k: np.array([N3(Vector((x * k, y * k, z * k))) for x, y, z in p])
def split(f, *arrays):
    f = np.asarray(f); e = np.sort(np.concatenate([f[:, [i, (i + 1) % 4]] for i in range(4)]), axis=1); u, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.reshape(4, -1); n = len(arrays[0]); m = n + len(u)
    out = [np.concatenate([a, (a[u[:, 0]] + a[u[:, 1]]) / 2, a[f].mean(1)]) for a in arrays]; c = m + np.arange(len(f)); E = inv + n
    return np.concatenate([np.stack([f[:, i], E[i], c, E[i - 1]], 1) for i in range(4)]), *out
def normals(v, f):
    n = np.zeros_like(v); a = np.cross(v[f[:, 2]] - v[f[:, 0]], v[f[:, 3 % f.shape[1]]] - v[f[:, 1]])
    for i in range(f.shape[1]): np.add.at(n, f[:, i], a)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def grid(rows, closed=True, caps=False):
    R = np.array(rows, float); a, b = R.shape[:2]; v = R.reshape(-1, 3); f = [[i * b + j, i * b + (j + 1) % b, (i + 1) * b + (j + 1) % b, (i + 1) * b + j] for i in range(a - 1) for j in range(b if closed else b - 1)]; return v, np.array(f)
def slab(w, h, t, r=.004, at=(0, 0, 0), n=6, taper=1.0):
    """A plate with round corners and soft edges, lying in the xy plane."""
    out = []
    for z, s in ((-t / 2, .02), (-t / 2, .5), (-t / 2, .86), (-t / 2 * .8, .97), (0, 1.), (t / 2 * .8, .97), (t / 2, .86), (t / 2, .5), (t / 2, .02)):
        ring = []
        for q in range(4):
            cx, cy = (w / 2 - r) * (1, -1, -1, 1)[q], (h / 2 - r) * (1, 1, -1, -1)[q]
            for a in np.linspace(0, np.pi / 2, n): x, y = cx + np.cos(a + q * np.pi / 2) * r, cy + np.sin(a + q * np.pi / 2) * r; ring.append((x * s * (taper if y < 0 else 1) + at[0], y * s + at[1], z + at[2]))
        out.append(ring)
    return grid(out)
def light(parts, reach=.05, rays=20, least=.35):
    allv, allf, n = [], [], 0
    for p in parts: allv.append(p['v']); allf += (p['f'] + n).tolist(); n += len(p['v'])
    tree = BVHTree.FromPolygons(np.concatenate(allv).tolist(), allf); i = np.arange(rays) + .5; ph, th = np.arccos(1 - 2 * i / rays), 2 * np.pi * i / ((1 + 5 ** .5) / 2); D = np.c_[np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)]
    for p in parts:
        nn = normals(p['v'], p['f']); ao = np.ones(len(nn))
        for j, (q, m) in enumerate(zip(p['v'], nn)):
            s = D @ m; d = np.where(s[:, None] < 0, D - 2 * s[:, None] * m, D); o = Vector(q + m * reach * .012); c = np.abs(s); hit = np.array([tree.ray_cast(o, Vector(x), reach)[3] or 9 for x in d]); ao[j] = np.where(hit > 8, 1, hit / reach) @ c / c.sum()
        e = np.sort(np.concatenate([p['f'][:, [i_, (i_ + 1) % 4]] for i_ in range(4)]), axis=1); deg = np.maximum(np.bincount(e.ravel(), minlength=len(ao)), 1)
        for _ in range(2): q = np.bincount(e[:, 0], ao[e[:, 1]], len(ao)) + np.bincount(e[:, 1], ao[e[:, 0]], len(ao)); ao = .4 * ao + .6 * q / deg
        p['ao'] = least + (1 - least) * np.clip(ao * 1.1, 0, 1)
U = lambda v: np.c_[v[:, 0], -v[:, 2], v[:, 1]]
def spread(a):
    a = a.copy(); have = a[..., 2] >= -.5
    for _ in range(60):
        if have.all(): break
        q, n = np.zeros_like(a), np.zeros(a.shape[:2])
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)): h = np.roll(have, (dy, dx), (0, 1)); q += np.roll(a, (dy, dx), (0, 1)) * h[..., None]; n += h
        new = ~have & (n > 0); a[new] = q[new] / n[new][:, None]; have |= new
    a[~have] = a[have].mean(0); return a
def smooth(v, f, levels):
    """The rounded shape between the points of a mesh."""
    m = bpy.data.meshes.new('s'); m.from_pydata(v.tolist(), [], np.asarray(f).tolist()); o = bpy.data.objects.new('s', m); bpy.context.scene.collection.objects.link(o); q = o.modifiers.new('s', 'SUBSURF'); q.levels = levels; q.subdivision_type = 'CATMULL_CLARK'; e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); co = np.empty(len(e.vertices) * 3, 'f4'); e.vertices.foreach_get('co', co); g = np.array([p.vertices[:] for p in e.polygons]); bpy.data.objects.remove(o); return co.reshape(-1, 3).astype('f8'), g
def bake(parts, size, cage=.004, far=.012, more={}):
    """`more`: other values of the first part that go into pictures of their own."""
    """Each part: name, v, f, col, tris, big, kind. Returns the pictures and for every part its light mesh."""
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 4; sc.render.threads_mode = 'FIXED'; sc.render.threads = 2; sc.cycles.use_denoising = False; sc.render.bake.margin = 0
    def obj(nm, v, f): m = bpy.data.meshes.new(nm); m.from_pydata(U(v).tolist(), [], np.asarray(f).tolist()); m.validate(); m.polygons.foreach_set('use_smooth', [True] * len(m.polygons)); o = bpy.data.objects.new(nm, m); sc.collection.objects.link(o); return o
    lows = []
    for p in parts:
        h = p['high'] = obj('h' + p['name'], p['v'], p['f']); c = h.data.attributes.new('col', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.c_[np.clip(p['col'] * p['ao'][:, None], 0, 4), np.ones(len(p['v']))].ravel())
        o = obj('l' + p['name'], p.get('lv', p['v']), p.get('lf', p['f'])); now = sum(len(q.vertices) - 2 for q in o.data.polygons); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        if now > p['tris']: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = p['tris'] / now; m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
        [v.co.__imul__(p['big']) for v in o.data.vertices]; lows.append((p, o))
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for _, o in lows]; bpy.context.view_layer.objects.active = lows[0][1]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=np.radians(70), island_margin=.005, area_weight=.3, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    for p, o in lows: [v.co.__imul__(1 / p['big']) for v in o.data.vertices]
    img = {k: bpy.data.images.new(k, size, size, float_buffer=True) for k in ('col', 'nor', *more)}
    for a, x in more.items(): c = parts[0]['high'].data.attributes.new(a, 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.c_[x, np.ones(len(x))].ravel())
    for i in img.values(): i.colorspace_settings.name = 'Non-Color'; i.pixels.foreach_set(np.full(size * size * 4, -1, 'f4'))
    m = bpy.data.materials.new('e'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o_ = t.nodes.new('ShaderNodeOutputMaterial'); e = t.nodes.new('ShaderNodeEmission'); q = t.nodes.new('ShaderNodeAttribute'); q.attribute_name = 'col'; t.links.new(q.outputs['Color'], e.inputs['Color']); t.links.new(e.outputs[0], o_.inputs[0])
    lm = bpy.data.materials.new('low'); lm.use_nodes = True; tn = lm.node_tree.nodes.new('ShaderNodeTexImage'); lm.node_tree.nodes.active = tn; b = sc.render.bake; b.use_selected_to_active = True; b.cage_extrusion = cage; b.max_ray_distance = far; b.use_clear = False
    for o in sc.objects: o.hide_render = True
    for p, o in lows:
        o.data.materials.append(lm); p['high'].data.materials.append(m); o.hide_render = p['high'].hide_render = False
        for a in img: tn.image = img[a]; q.attribute_name = 'col' if a == 'nor' else a; bpy.ops.object.select_all(action='DESELECT'); p['high'].select_set(True); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='NORMAL' if a == 'nor' else 'EMIT')
        o.hide_render = p['high'].hide_render = True
    pics = {}
    for a, i in img.items(): px = np.empty(size * size * 4, 'f4'); i.pixels.foreach_get(px); P = px.reshape(size, size, 4)[::-1, :, :3].astype('f8'); P[(P[..., 2] < .68) & (P[..., 2] > -.5) & (a == 'nor')] = (.5, .5, 1); pics[a] = spread(P)
    for p, o in lows:
        m = o.data; m.calc_loop_triangles(); tri = np.array([t.loops[:] for t in m.loop_triangles]); lv = np.array([l.vertex_index for l in m.loops]); co = np.array([v.co[:] for v in m.vertices]); uv = np.array([u.uv[:] for u in m.uv_layers.active.data]); no = np.array([q.vector[:] for q in m.corner_normals]); key = np.c_[lv, np.round(uv * 8192), np.round(no * 40)].astype(int); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        c = co[lv[first]]; n = no[first]; p['low'] = dict(p=np.c_[c[:, 0], c[:, 2], -c[:, 1]], n=np.c_[n[:, 0], n[:, 2], -n[:, 1]], uv=uv[first], i=inv.reshape(-1)[tri])
    return pics
