# Mushafi Journey - procedural city around the Tahfiz mosque.
# Varied houses (villas, apartment blocks, traditional mud houses), streets, lamps, cars, palms.
# Night windows: each window carries a per-face 'lit_t' (frame it switches on; huge = stays dark),
# so lights come on one by one in animation, and a different --seed gives a different night.
import bpy, bmesh, math, random
from mathutils import Vector, Matrix

ROAD = 10.0
NIGHT_NODES = []
LAMP_POS = []
AVENUE = []
PARKED = []
SIDEWALKS = []
SIGN_COUNT = [0]
SHOPS = []

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92) if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)

def _frame_node(nt):
    v = nt.nodes.new('ShaderNodeValue'); v.name = 'FRAME'
    d = v.outputs[0].driver_add('default_value'); d.driver.type = 'SCRIPTED'; d.driver.expression = 'frame'
    return v

def _night_node(nt, val=0.0):
    v = nt.nodes.new('ShaderNodeValue'); v.name = 'NIGHT'; v.outputs[0].default_value = val
    NIGHT_NODES.append(v); return v

def _shop_material(M):
    """Shop window: glass in front of a lit interior - shelves of coloured goods, a ceiling light strip,
    a counter at the bottom. Faked in the shader from world position (facades are axis aligned)."""
    m = bpy.data.materials.new('City_cshop'); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links; b = N['Principled BSDF']
    geo = N.new('ShaderNodeNewGeometry'); sep = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Position'], sep.inputs[0])
    u = N.new('ShaderNodeMath'); u.operation = 'ADD'; L.new(sep.outputs[0], u.inputs[0]); L.new(sep.outputs[1], u.inputs[1])
    comb = N.new('ShaderNodeCombineXYZ'); L.new(u.outputs[0], comb.inputs[0]); L.new(sep.outputs[2], comb.inputs[1])
    # goods: random colour per cell, cells sized like boxes on a shelf
    mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.7, 2.6, 1); L.new(comb.outputs[0], mp.inputs['Vector'])
    vor = N.new('ShaderNodeTexVoronoi'); vor.inputs['Randomness'].default_value = .35; L.new(mp.outputs[0], vor.inputs['Vector'])
    hsv = N.new('ShaderNodeHueSaturation'); hsv.inputs['Saturation'].default_value = .85; hsv.inputs['Value'].default_value = .75
    L.new(vor.outputs['Color'], hsv.inputs['Color'])
    # shelf boards every 0.55 m (dark lines), from 0.5 m to 2.5 m
    sh = N.new('ShaderNodeMath'); sh.operation = 'PINGPONG'; sh.inputs[1].default_value = .275; L.new(sep.outputs[2], sh.inputs[0])
    shl = N.new('ShaderNodeMath'); shl.operation = 'LESS_THAN'; shl.inputs[1].default_value = .035; L.new(sh.outputs[0], shl.inputs[0])
    shelf_col = N.new('ShaderNodeMix'); shelf_col.data_type = 'RGBA'; shelf_col.inputs[7].default_value = (*srgb('#3b3128'), 1)
    L.new(shl.outputs[0], shelf_col.inputs[0]); L.new(hsv.outputs[0], shelf_col.inputs[6])
    # counter (z<0.9) warm wood, ceiling strip (z>2.65) bright white
    lo = N.new('ShaderNodeMath'); lo.operation = 'LESS_THAN'; lo.inputs[1].default_value = .9; L.new(sep.outputs[2], lo.inputs[0])
    m1 = N.new('ShaderNodeMix'); m1.data_type = 'RGBA'; m1.inputs[7].default_value = (*srgb('#8a6a48'), 1)
    L.new(lo.outputs[0], m1.inputs[0]); L.new(shelf_col.outputs[2], m1.inputs[6])
    hi = N.new('ShaderNodeMath'); hi.operation = 'GREATER_THAN'; hi.inputs[1].default_value = 2.65; L.new(sep.outputs[2], hi.inputs[0])
    m2 = N.new('ShaderNodeMix'); m2.data_type = 'RGBA'; m2.inputs[7].default_value = (*srgb('#fff4e0'), 1)
    L.new(hi.outputs[0], m2.inputs[0]); L.new(m1.outputs[2], m2.inputs[6])
    # warm interior light falling off towards the floor
    grad = N.new('ShaderNodeMapRange'); grad.inputs['From Min'].default_value = .2; grad.inputs['From Max'].default_value = 3.0
    grad.inputs['To Min'].default_value = .45; grad.inputs['To Max'].default_value = 1.0; L.new(sep.outputs[2], grad.inputs['Value'])
    warm = N.new('ShaderNodeMix'); warm.data_type = 'RGBA'; warm.blend_type = 'MULTIPLY'; warm.inputs[0].default_value = 1.0
    warm.inputs[7].default_value = (*srgb('#ffe6c4'), 1); L.new(m2.outputs[2], warm.inputs[6])
    L.new(warm.outputs[2], b.inputs['Emission Color'])
    dim = N.new('ShaderNodeMix'); dim.data_type = 'RGBA'; dim.blend_type = 'MULTIPLY'; dim.inputs[0].default_value = 1.0
    dim.inputs[7].default_value = (.13, .13, .14, 1); L.new(warm.outputs[2], dim.inputs[6]); L.new(dim.outputs[2], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .05; b.inputs['Metallic'].default_value = .15; b.inputs['Coat Weight'].default_value = 1.0
    ng = _night_node(nt); mm = N.new('ShaderNodeMath'); mm.operation = 'MULTIPLY'; mm.inputs[1].default_value = 1.0
    gm = N.new('ShaderNodeMath'); gm.operation = 'MULTIPLY'; L.new(grad.outputs[0], gm.inputs[1])
    L.new(ng.outputs[0], mm.inputs[0]); L.new(mm.outputs[0], gm.inputs[0]); L.new(gm.outputs[0], b.inputs['Emission Strength'])
    M['cshop'] = m

    # street-tree foliage: per-blob tint from the corner colour + leafy bump
    m = bpy.data.materials.new('StreetTree'); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links; b = N['Principled BSDF']
    at = N.new('ShaderNodeAttribute'); at.attribute_name = 'col'
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 9; nz.inputs['Detail'].default_value = 6
    mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = .55
    L.new(at.outputs['Color'], mx.inputs[6]); L.new(nz.outputs['Color'], mx.inputs[7]); L.new(mx.outputs[2], b.inputs['Base Color'])
    vb = N.new('ShaderNodeTexVoronoi'); vb.inputs['Scale'].default_value = 26
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .7; L.new(vb.outputs['Distance'], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = .7; b.inputs['Subsurface Weight'].default_value = .0
    b.inputs['Sheen Weight'].default_value = .3
    M['ctree'] = m

def city_materials(M):
    # walls: colour from corner attribute 'col' modulated by stone noise
    m = bpy.data.materials.new('CityWall'); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links; b = N['Principled BSDF']
    at = N.new('ShaderNodeAttribute'); at.attribute_name = 'col'
    tc = N.new('ShaderNodeTexCoord')
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.3; nz.inputs['Detail'].default_value = 6
    L.new(tc.outputs['Object'], nz.inputs['Vector'])
    mr = N.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = .86; mr.inputs['To Max'].default_value = 1.06
    L.new(nz.outputs['Fac'], mr.inputs['Value'])
    mul = N.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs['Factor'].default_value = 1
    L.new(at.outputs['Color'], mul.inputs['A']); L.new(mr.outputs['Result'], mul.inputs['B'])
    L.new(mul.outputs['Result'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .85
    nz2 = N.new('ShaderNodeTexNoise'); nz2.inputs['Scale'].default_value = 30
    L.new(tc.outputs['Object'], nz2.inputs['Vector'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .08
    L.new(nz2.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
    M['cwall'] = m

    # windows: dark glass by day; at night lit when frame >= lit_t, warm/cool tone, dimmer variation
    m = bpy.data.materials.new('CityWindow'); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links; b = N['Principled BSDF']
    b.inputs['Base Color'].default_value = (*srgb('#1d2228'), 1); b.inputs['Roughness'].default_value = .08
    b.inputs['Metallic'].default_value = .3
    lt = N.new('ShaderNodeAttribute'); lt.attribute_name = 'lit_t'
    tone = N.new('ShaderNodeAttribute'); tone.attribute_name = 'tone'
    fr = _frame_node(nt); ng = _night_node(nt)
    cmp = N.new('ShaderNodeMath'); cmp.operation = 'LESS_THAN'
    L.new(lt.outputs['Fac'], cmp.inputs[0]); L.new(fr.outputs[0], cmp.inputs[1])
    m1 = N.new('ShaderNodeMath'); m1.operation = 'MULTIPLY'
    L.new(cmp.outputs[0], m1.inputs[0]); L.new(ng.outputs[0], m1.inputs[1])
    dim = N.new('ShaderNodeMapRange'); dim.inputs['To Min'].default_value = 1.2; dim.inputs['To Max'].default_value = 5.5
    L.new(tone.outputs['Fac'], dim.inputs['Value'])
    m2 = N.new('ShaderNodeMath'); m2.operation = 'MULTIPLY'
    L.new(m1.outputs[0], m2.inputs[0]); L.new(dim.outputs['Result'], m2.inputs[1])
    L.new(m2.outputs[0], b.inputs['Emission Strength'])
    rp = N.new('ShaderNodeValToRGB')
    e = rp.color_ramp.elements
    e[0].position = 0.0; e[0].color = (*srgb('#ffb45e'), 1)
    e[1].position = 1.0; e[1].color = (*srgb('#fff1dc'), 1)
    mid = e.new(.75); mid.color = (*srgb('#ffd59a'), 1)
    L.new(tone.outputs['Fac'], rp.inputs['Fac']); L.new(rp.outputs['Color'], b.inputs['Emission Color'])
    M['cwin'] = m

    # shop glass / signs: lit with the night factor (shops open)
    _shop_material(M)
    for key, col, st in (('clamp', '#ffd08a', 40.0), ('csign', '#f6d58a', 3.0)):
        m = bpy.data.materials.new('City_' + key); m.use_nodes = True
        nt = m.node_tree; N = nt.nodes; L = nt.links; b = N['Principled BSDF']
        b.inputs['Base Color'].default_value = (*srgb('#454b52'), 1); b.inputs['Roughness'].default_value = .06; b.inputs['Metallic'].default_value = .5
        b.inputs['Emission Color'].default_value = (*srgb(col), 1)
        ng = _night_node(nt); mm = N.new('ShaderNodeMath'); mm.operation = 'MULTIPLY'; mm.inputs[1].default_value = st
        L.new(ng.outputs[0], mm.inputs[0]); L.new(mm.outputs[0], b.inputs['Emission Strength'])
        M[key] = m

    # car paint uses 'col' too
    m = bpy.data.materials.new('CarPaint'); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links; b = N['Principled BSDF']
    at = N.new('ShaderNodeAttribute'); at.attribute_name = 'col'
    L.new(at.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .25
    b.inputs['Coat Weight'].default_value = .8; b.inputs['Metallic'].default_value = .4
    M['ccar'] = m

    def basic(name, col, r=.6, mt=0.0):
        m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (*srgb(col), 1); b.inputs['Roughness'].default_value = r
        b.inputs['Metallic'].default_value = mt; return m
    M['casph'] = basic('Asphalt', '#3a3a3a', .9)
    M['cline'] = basic('RoadLine', '#e9e2d0', .6)
    M['ccurb'] = basic('Curb', '#cfc6b4', .8)
    M['ctank'] = basic('WaterTank', '#eeeeea', .45)
    M['cwood'] = basic('Wood', '#6b4a2e', .55)
    M['cglass'] = basic('CarGlass', '#15181c', .05, .2)
    M['ctyre'] = basic('Tyre', '#151515', .8)
    M['cyard'] = M['paving']
    return M

# ---------------------------------------------------------------- mesh builder with attributes
class MB:
    def __init__(self, mats):
        self.bm = bmesh.new(); self.mats = mats
        self.col = self.bm.loops.layers.float_color.new('col')
        self.lit = self.bm.faces.layers.float.new('lit_t')
        self.tone = self.bm.faces.layers.float.new('tone')
        self.uv = self.bm.loops.layers.uv.new('UVMap')

    def mi(self, key): return self.mats.index(key)

    def box(self, x0, x1, y0, y1, z0, z1, mat, col=None, lit=None, tone=0.5, skip_bottom=True):
        bm = self.bm
        vs = [bm.verts.new(v) for v in [(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)]]
        F = [(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)] + ([] if skip_bottom else [(0,3,2,1)])
        k = self.mi(mat)
        for f in F:
            fc = bm.faces.new([vs[i] for i in f]); fc.material_index = k
            if col is not None:
                for lp in fc.loops: lp[self.col] = (*col, 1.0)
            fc[self.lit] = 1e9 if lit is None else lit; fc[self.tone] = tone

    def cyl(self, x, y, z0, z1, r, mat, seg=12, col=None):
        bm = self.bm; k = self.mi(mat)
        b = [bm.verts.new((x + r * math.cos(2 * math.pi * i / seg), y + r * math.sin(2 * math.pi * i / seg), z0)) for i in range(seg)]
        t = [bm.verts.new((x + r * math.cos(2 * math.pi * i / seg), y + r * math.sin(2 * math.pi * i / seg), z1)) for i in range(seg)]
        faces = [bm.faces.new(t)] + [bm.faces.new([b[i], b[(i + 1) % seg], t[(i + 1) % seg], t[i]]) for i in range(seg)]
        for fc in faces:
            fc.material_index = k; fc[self.lit] = 1e9
            if col is not None:
                for lp in fc.loops: lp[self.col] = (*col, 1.0)

    def blob(self, x, y, z, r, mat, sub=1, sq=1.0, jitter=None, col=None, smooth=False):
        res = bmesh.ops.create_icosphere(self.bm, subdivisions=sub, radius=r,
                                         matrix=Matrix.Translation((x, y, z)) @ Matrix.Diagonal((1, 1, sq, 1)))
        c = Vector((x, y, z))
        if jitter:
            jr, amt = jitter
            for v in res['verts']: v.co = c + (v.co - c) * (1 + jr.uniform(-amt, amt))
        k = self.mi(mat); fs = set()
        for v in res['verts']: fs.update(v.link_faces)
        for fc in fs:
            fc.material_index = k; fc[self.lit] = 1e9; fc.smooth = smooth
            if col is not None:
                for lp in fc.loops: lp[self.col] = (*col, 1.0)

    def strut(self, p0, p1, r, mat, seg=6):
        p0, p1 = Vector(p0), Vector(p1); d = (p1 - p0).normalized()
        q = d.to_track_quat('Z', 'Y'); k = self.mi(mat)
        ring = lambda p, rr: [self.bm.verts.new(p + q @ Vector((rr * math.cos(2 * math.pi * i / seg), rr * math.sin(2 * math.pi * i / seg), 0))) for i in range(seg)]
        a, b = ring(p0, r), ring(p1, r * .55)
        for i in range(seg):
            fc = self.bm.faces.new([a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]]); fc.material_index = k; fc[self.lit] = 1e9

    def quad(self, pts, mat, uvr):
        u0, u1, v0, v1 = uvr
        vs = [self.bm.verts.new(p) for p in pts]
        fc = self.bm.faces.new(vs); fc.material_index = self.mi(mat); fc[self.lit] = 1e9
        for lp, uv in zip(fc.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
            lp[self.uv].uv = uv

    def finish(self, name, link, smooth=False):
        me = bpy.data.meshes.new(name); self.bm.to_mesh(me); self.bm.free()
        for m in self.mats_objs: me.materials.append(m)
        o = bpy.data.objects.new(name, me); link(o); return o

# ---------------------------------------------------------------- building generators
WALL_COLS = ['#efe3cc', '#e8d5b0', '#dcc39a', '#f3ece0', '#d9c7a8', '#e6cfa8', '#cdb796', '#ebe6dc', '#e2cba2', '#d4b48c', '#f0dcc0', '#c8b59a']
MUD_COLS = ['#c9a678', '#bf9a6a', '#cfae82']
CAR_COLS = ['#f2f2f0', '#f2f2f0', '#c9cbcd', '#9a9da1', '#1c1d1f', '#e2d2b4', '#7d2a24', '#2d3e52', '#f2f2f0', '#b8a27a']

def facade_windows(mb, rnd, x0, x1, y0, y1, z0, floors, fh, house_lit, win_w, win_h, spacing, frames, night_spread, sill=1.0, skip_ground_front=None, wall_col=None, ac=.15):
    """Window boxes on all four facades. house_lit: probability a given window is lit."""
    sides = [((x0, y0), (x1, y0), (0, -1)), ((x1, y0), (x1, y1), (1, 0)), ((x1, y1), (x0, y1), (0, 1)), ((x0, y1), (x0, y0), (-1, 0))]
    tone = rnd.random()
    for (ax, ay), (bx, by), (nx, ny) in sides:
        L = math.hypot(bx - ax, by - ay)
        n = max(1, int((L - 1.5) // spacing))
        off = (L - (n - 1) * spacing) / 2
        ux, uy = (bx - ax) / L, (by - ay) / L
        for f in range(floors):
            # one room = a run of windows sharing a light state
            room_on = rnd.random() < house_lit
            t_on = rnd.uniform(*night_spread) if room_on else 1e9
            for i in range(n):
                if rnd.random() < .08: continue  # some blank wall
                if skip_ground_front and f == 0 and (nx, ny) == skip_ground_front and abs(i - (n - 1) / 2) < .6: continue
                if rnd.random() < .25:  # rooms change along the facade
                    room_on = rnd.random() < house_lit
                    t_on = rnd.uniform(*night_spread) if room_on else 1e9
                cx = ax + ux * (off + i * spacing); cy = ay + uy * (off + i * spacing)
                zb = z0 + f * fh + sill
                hw = win_w / 2; d = .06
                ex0, ex1 = sorted((cx - ux * hw + nx * -.02, cx + ux * hw + nx * d))
                ey0, ey1 = sorted((cy - uy * hw + ny * -.02, cy + uy * hw + ny * d))
                tn = min(1, max(0, tone + rnd.uniform(-.2, .2)))
                mb.box(ex0, ex1, ey0, ey1, zb, zb + win_h, 'cwin', lit=t_on, tone=tn)
                if wall_col is not None:  # stone sill + lintel
                    sx0, sx1 = sorted((cx - ux * (hw + .1), cx + ux * (hw + .1) + nx * .16))
                    sy0, sy1 = sorted((cy - uy * (hw + .1), cy + uy * (hw + .1) + ny * .16))
                    dc = tuple(c * .9 for c in wall_col)
                    mb.box(sx0, sx1, sy0, sy1, zb - .12, zb, 'cwall', col=dc)
                    if not frames:
                        mb.box(sx0, sx1, sy0, sy1, zb + win_h, zb + win_h + .1, 'cwall', col=dc)
                if rnd.random() < ac:  # split AC unit beside the window
                    side = 1 if rnd.random() < .5 else -1
                    ax_ = cx + ux * side * (hw + .65); ay_ = cy + uy * side * (hw + .65)
                    qx0, qx1 = sorted((ax_ - ux * .42, ax_ + ux * .42 + nx * .3))
                    qy0, qy1 = sorted((ay_ - uy * .42, ay_ + uy * .42 + ny * .3))
                    mb.box(qx0, qx1, qy0, qy1, zb + .1, zb + .65, 'ctank')
                if frames:  # frame / mashrabiya-like shutters on some houses
                    fx0, fx1 = sorted((cx - ux * (hw + .12) + nx * -.02, cx + ux * (hw + .12) + nx * (d + .05)))
                    fy0, fy1 = sorted((cy - uy * (hw + .12) + ny * -.02, cy + uy * (hw + .12) + ny * (d + .05)))
                    mb.box(fx0, fx1, fy0, fy1, zb - .14, zb, frames)
                    mb.box(fx0, fx1, fy0, fy1, zb + win_h, zb + win_h + .16, frames)

def _face(bx0, bx1, by0, by1, front):
    """Return (cx, cy, ux, uy, nx, ny) at the centre of the facade facing `front`."""
    fx, fy = front
    if fy != 0:
        return ((bx0 + bx1) / 2, by0 if fy < 0 else by1, 1, 0, 0, fy)
    return (bx0 if fx < 0 else bx1, (by0 + by1) / 2, 0, 1, fx, 0)

def _rect(cx, cy, ux, uy, nx, ny, half, d0, d1):
    xs = (cx - ux * half + nx * d0, cx + ux * half + nx * d1)
    ys = (cy - uy * half + ny * d0, cy + uy * half + ny * d1)
    return min(xs), max(xs), min(ys), max(ys)

def entrance(mb, rnd, bx0, bx1, by0, by1, front, col, lit_t, shop=False):
    cx, cy, ux, uy, nx, ny = _face(bx0, bx1, by0, by1, front)
    light = tuple(min(1, c * 1.08) for c in col)
    door = 'cshop' if shop else rnd.choice(['door', 'cwood', 'door'])
    x0, x1, y0, y1 = _rect(cx, cy, ux, uy, nx, ny, 1.25, -.02, .28); mb.box(x0, x1, y0, y1, 0, 3.25, 'cwall', col=light)   # surround
    x0, x1, y0, y1 = _rect(cx, cy, ux, uy, nx, ny, .85, -.02, .32); mb.box(x0, x1, y0, y1, .3, 2.75, door)                 # leaf
    x0, x1, y0, y1 = _rect(cx, cy, ux, uy, nx, ny, 1.6, -.02, 1.5); mb.box(x0, x1, y0, y1, 3.25, 3.42, 'cwall', col=tuple(c * .88 for c in col))  # canopy
    for k in range(2):  # steps
        x0, x1, y0, y1 = _rect(cx, cy, ux, uy, nx, ny, 1.35 - k * .15, 0, .65 + .45 * (1 - k) + .3); mb.box(x0, x1, y0, y1, 0, .15 * (k + 1), 'ccurb')
    for sd in (-1, 1):  # wall lamps (on when the household is home)
        lx, ly = cx + ux * sd * 1.05, cy + uy * sd * 1.05
        x0, x1, y0, y1 = _rect(lx, ly, ux, uy, nx, ny, .1, .28, .45); mb.box(x0, x1, y0, y1, 2.35, 2.6, 'cwin', lit=lit_t, tone=.1)

def rawshan(mb, rnd, bx0, bx1, by0, by1, front, z, w=2.6):
    """Projecting wooden mashrabiya bay window."""
    cx, cy, ux, uy, nx, ny = _face(bx0, bx1, by0, by1, front)
    off = rnd.uniform(-1, 1) * max(0, (abs((bx1 - bx0) * ux + (by1 - by0) * uy) / 2 - w))
    cx += ux * off; cy += uy * off
    x0, x1, y0, y1 = _rect(cx, cy, ux, uy, nx, ny, w / 2 + .15, 0, .85); mb.box(x0, x1, y0, y1, z - .35, z, 'cwood')
    x0, x1, y0, y1 = _rect(cx, cy, ux, uy, nx, ny, w / 2, 0, .75); mb.box(x0, x1, y0, y1, z, z + 2.0, 'window')
    x0, x1, y0, y1 = _rect(cx, cy, ux, uy, nx, ny, w / 2 + .2, 0, .9); mb.box(x0, x1, y0, y1, z + 2.0, z + 2.3, 'cwood')
    for k in range(3):  # brackets
        bx = cx + ux * (k - 1) * w * .4; by = cy + uy * (k - 1) * w * .4
        x0, x1, y0, y1 = _rect(bx, by, ux, uy, nx, ny, .07, 0, .6); mb.box(x0, x1, y0, y1, z - .9, z - .35, 'cwood')

TREE_COLS = ['#5d7a34', '#4f6d2e', '#6b8a3c', '#577a3a', '#7a8f45']

def tree(mb, rnd, x, y):
    h = rnd.uniform(2.2, 3.0); r = rnd.uniform(1.5, 2.1)
    mb.cyl(x, y, 0, h + .4, .13, 'bark', seg=9)
    tips = []
    for k in range(rnd.randint(3, 4)):                       # main branches
        a = rnd.uniform(0, 2 * math.pi) + k * 2.1; L = r * rnd.uniform(.45, .7)
        tx, ty, tz = x + math.cos(a) * L, y + math.sin(a) * L, h + rnd.uniform(.6, 1.2)
        mb.strut((x, y, h * rnd.uniform(.75, .95)), (tx, ty, tz), .06, 'bark'); tips.append((tx, ty, tz))
    base = srgb(rnd.choice(TREE_COLS))
    clumps = [(x, y, h + r * .75, r * .62)] + [(tx, ty, tz + .25, r * rnd.uniform(.42, .55)) for tx, ty, tz in tips]
    for k in range(rnd.randint(5, 8)):                       # small clumps filling the outline
        a = rnd.uniform(0, 2 * math.pi); d = r * rnd.uniform(.4, .8)
        clumps.append((x + math.cos(a) * d, y + math.sin(a) * d, h + r * rnd.uniform(.35, 1.1), r * rnd.uniform(.28, .42)))
    for (cx, cy, cz, cr) in clumps:
        t = rnd.uniform(.85, 1.15)
        mb.blob(cx, cy, cz, cr, 'ctree', sub=2, sq=.85, jitter=(rnd, .14), col=tuple(min(1, c * t) for c in base), smooth=True)

def floor_bands(mb, bx0, bx1, by0, by1, floors, fh, col, z0=0.0):
    dc = tuple(c * .9 for c in col)
    for f in range(1, floors):
        z = z0 + f * fh
        mb.box(bx0 - .08, bx1 + .08, by0 - .08, by1 + .08, z - .12, z + .1, 'cwall', col=dc)

def parapet(mb, x0, x1, y0, y1, z, h, col, crenel=False, rnd=None):
    t = .25
    for (a0, a1, b0, b1) in ((x0, x1, y0, y0 + t), (x0, x1, y1 - t, y1), (x0, x0 + t, y0, y1), (x1 - t, x1, y0, y1)):
        mb.box(a0, a1, b0, b1, z, z + h, 'cwall', col=col)
    if crenel:
        step = .9
        for (ax, ay, bx, by) in ((x0, y0, x1, y0), (x0, y1, x1, y1), (x0, y0, x0, y1), (x1, y0, x1, y1)):
            L = math.hypot(bx - ax, by - ay); n = int(L // step)
            for i in range(n):
                cx = ax + (bx - ax) * (i + .5) / n; cy = ay + (by - ay) * (i + .5) / n
                mb.box(cx - .22, cx + .22, cy - .22, cy + .22, z + h, z + h + .45, 'cwall', col=col)
                mb.box(cx - .1, cx + .1, cy - .1, cy + .1, z + h + .45, z + h + .7, 'cwall', col=col)

def roof_stuff(mb, rnd, x0, x1, y0, y1, z):
    for k in range(rnd.randint(1, 3)):
        x = rnd.uniform(x0 + 1, x1 - 1); y = rnd.uniform(y0 + 1, y1 - 1)
        mb.cyl(x, y, z, z + 1.3, .6, 'ctank', seg=14)
    for k in range(rnd.randint(1, 4)):
        x = rnd.uniform(x0 + .8, x1 - 1.6); y = rnd.uniform(y0 + .8, y1 - 1.2)
        mb.box(x, x + .9, y, y + .6, z, z + .7, 'ccurb')
    if rnd.random() < .5:  # roof stair room
        x = rnd.uniform(x0 + 1, x1 - 4); y = rnd.uniform(y0 + 1, y1 - 4)
        return (x, x + 3, y, y + 3)
    return None

def villa(mb, rnd, lot, front, ns):
    x0, x1, y0, y1 = lot
    col = srgb(rnd.choice(WALL_COLS))
    wall_col = srgb(rnd.choice(WALL_COLS))
    # boundary wall with gate on the street side
    t = .25; hgt = rnd.uniform(2.0, 2.8)
    fx, fy = front
    segs = [((x0, x1, y0, y0 + t), (0, -1)), ((x0, x1, y1 - t, y1), (0, 1)), ((x0, x0 + t, y0, y1), (-1, 0)), ((x1 - t, x1, y0, y1), (1, 0))]
    for (a0, a1, b0, b1), nrm in segs:
        if nrm == front:
            if nrm[1] != 0:
                mid = (a0 + a1) / 2 + rnd.uniform(-2, 2)
                mb.box(a0, mid - 2.0, b0, b1, 0, hgt, 'cwall', col=wall_col); mb.box(mid + 2.0, a1, b0, b1, 0, hgt, 'cwall', col=wall_col)
                mb.box(mid - 2.0, mid + 2.0, b0 + .05, b1 - .05, 0, hgt - .2, rnd.choice(['door', 'cwood', 'ccurb']))
                mb.box(mid - 2.3, mid + 2.3, b0 - .05, b1 + .05, hgt - .2, hgt + .25, 'cwall', col=wall_col)
            else:
                mid = (b0 + b1) / 2 + rnd.uniform(-2, 2)
                mb.box(a0, a1, b0, mid - 2.0, 0, hgt, 'cwall', col=wall_col); mb.box(a0, a1, mid + 2.0, b1, 0, hgt, 'cwall', col=wall_col)
                mb.box(a0 + .05, a1 - .05, mid - 2.0, mid + 2.0, 0, hgt - .2, rnd.choice(['door', 'cwood', 'ccurb']))
                mb.box(a0 - .05, a1 + .05, mid - 2.3, mid + 2.3, hgt - .2, hgt + .25, 'cwall', col=wall_col)
        else:
            mb.box(a0, a1, b0, b1, 0, hgt, 'cwall', col=wall_col)
    mb.box(x0 + t, x1 - t, y0 + t, y1 - t, 0, .05, 'cyard')
    # main mass + optional wing
    ix = rnd.uniform(1.8, 3.0); iy = rnd.uniform(1.8, 3.0)
    bx0, bx1, by0, by1 = x0 + ix, x1 - ix * rnd.uniform(.6, 1.2), y0 + iy, y1 - iy * rnd.uniform(.6, 1.2)
    floors = rnd.choice([1, 2, 2, 2, 3]); fh = rnd.uniform(3.3, 3.7)
    H = floors * fh
    mb.box(bx0, bx1, by0, by1, 0, H, 'cwall', col=col)
    lit_p = rnd.choice([0.0, .3, .55, .75, .9, .95]) if rnd.random() < .85 else 0.0
    frames = rnd.choice([None, 'ccurb', 'cwood', 'cwall'])
    facade_windows(mb, rnd, bx0, bx1, by0, by1, 0, floors, fh, lit_p, rnd.uniform(1.1, 1.6), rnd.uniform(1.4, 1.9), rnd.uniform(2.6, 3.4), frames if frames != 'cwall' else None, ns,
                   skip_ground_front=front, wall_col=col, ac=rnd.choice([0, .1, .2, .3]))
    floor_bands(mb, bx0, bx1, by0, by1, floors, fh, col)
    entrance(mb, rnd, bx0, bx1, by0, by1, front, col, rnd.uniform(*ns) if lit_p > 0 else 1e9)
    if floors >= 2 and rnd.random() < .45:
        rawshan(mb, rnd, bx0, bx1, by0, by1, front, fh + .55)
    if rnd.random() < .7:
        tx = x1 - 1.6 if rnd.random() < .5 else x0 + 1.6; ty = y1 - 1.6 if rnd.random() < .5 else y0 + 1.6
        tree(mb, rnd, tx, ty)
    # cornice band + parapet
    mb.box(bx0 - .15, bx1 + .15, by0 - .15, by1 + .15, H - .1, H + .15, 'cwall', col=tuple(c * .92 for c in col))
    parapet(mb, bx0, bx1, by0, by1, H + .15, rnd.uniform(.7, 1.1), col, crenel=rnd.random() < .45)
    st = roof_stuff(mb, rnd, bx0, bx1, by0, by1, H + .15)
    if st and floors < 3:
        mb.box(st[0], st[1], st[2], st[3], H + .15, H + 2.9, 'cwall', col=col)
    if rnd.random() < .5 and floors >= 2:  # wing / majlis annex
        w0 = bx0 + (bx1 - bx0) * rnd.uniform(.0, .3)
        mb.box(w0, w0 + rnd.uniform(4, 6), by0 - rnd.uniform(1.0, 1.5), by0 + .2, 0, fh, 'cwall', col=col)
    return H

def shop_frame(mb, a, b, plane, d, axis):
    """dark aluminium storefront frame on the glass face: posts, transom, kick plate, door bar"""
    def bx(u0, u1, z0, z1, t=.05):
        p0, p1 = (plane, plane + t) if d > 0 else (plane - t, plane)
        if axis == 'y': mb.box(u0, u1, p0, p1, z0, z1, 'ctyre')
        else: mb.box(p0, p1, u0, u1, z0, z1, 'ctyre')
    n = max(2, round((b - a) / 1.3))
    for k in range(n + 1):
        u = a + (b - a) * k / n; bx(u - .04, u + .04, .2, 3.0)
    bx(a, b, 2.55, 2.63); bx(a, b, .2, .45, .03); bx(a, b, 2.92, 3.0)
    m = a + (b - a) / n * (n // 2)
    bx(m + .2, m + .7, 1.0, 1.04, .08)

def sign(mb, a, b, plane, d, axis):
    import streetlife
    i = SIGN_COUNT[0] % len(streetlife.SHOP_NAMES); SIGN_COUNT[0] += 7
    uvr = streetlife.sign_uv(i)
    w = b - a - .2; h = .55
    if w / h > 6: a, b = (a + b) / 2 - 3 * h, (a + b) / 2 + 3 * h
    else: a, b = a + .1, b - .1
    z0, z1 = 3.25, 3.8
    if axis == 'y':   # facade facing d*y; viewer's right is +x when d<0
        xs = (a, b) if d < 0 else (b, a)
        mb.quad([(xs[0], plane, z0), (xs[1], plane, z0), (xs[1], plane, z1), (xs[0], plane, z1)], 'csignt', uvr)
    else:             # facade facing d*x; viewer's right is -y when d<0
        ys = (b, a) if d < 0 else (a, b)
        mb.quad([(plane, ys[0], z0), (plane, ys[1], z0), (plane, ys[1], z1), (plane, ys[0], z1)], 'csignt', uvr)

def dist_c(lot):
    return math.hypot((lot[0] + lot[1]) / 2, (lot[2] + lot[3]) / 2)

def apartment(mb, rnd, lot, front, ns):
    x0, x1, y0, y1 = lot
    col = srgb(rnd.choice(WALL_COLS)); col2 = tuple(c * rnd.uniform(.82, .95) for c in col)
    i = 1.2
    bx0, bx1, by0, by1 = x0 + i, x1 - i, y0 + i, y1 - i
    floors = rnd.randint(3, 4) if dist_c(lot) < 110 else rnd.randint(3, 6); fh = 3.3
    H = floors * fh + 1.0
    # ground floor shops along the front
    mb.box(bx0, bx1, by0, by1, 0, 4.2, 'cwall', col=col2)
    fx, fy = front
    shop_on = rnd.random() < .8
    fcx, fcy, _, _, _, _ = _face(bx0, bx1, by0, by1, front); SHOPS.append((fcx, fcy, fx, fy))
    if fy != 0:
        yy = by0 if fy < 0 else by1
        n = max(1, int((bx1 - bx0) // 4.5))
        for k in range(n):
            a = bx0 + .5 + k * (bx1 - bx0 - 1) / n; b = a + (bx1 - bx0 - 1) / n - .5
            mb.box(a, b, yy - .05 if fy < 0 else yy - .02, yy + .02 if fy < 0 else yy + .05, .2, 3.0, 'cshop' if shop_on and rnd.random() < .8 else 'cwin')
            mb.box(a, b, yy - .25 if fy < 0 else yy, yy if fy < 0 else yy + .25, 3.2, 3.85, 'ccurb')
            shop_frame(mb, a, b, yy + fy * .05, fy, 'y')
            sign(mb, a, b, yy + fy * .26, fy, 'y')
    else:
        xx = bx0 if fx < 0 else bx1
        n = max(1, int((by1 - by0) // 4.5))
        for k in range(n):
            a = by0 + .5 + k * (by1 - by0 - 1) / n; b = a + (by1 - by0 - 1) / n - .5
            mb.box(xx - .05 if fx < 0 else xx - .02, xx + .02 if fx < 0 else xx + .05, a, b, .2, 3.0, 'cshop' if shop_on and rnd.random() < .8 else 'cwin')
            mb.box(xx - .25 if fx < 0 else xx, xx if fx < 0 else xx + .25, a, b, 3.2, 3.85, 'ccurb')
            shop_frame(mb, a, b, xx + fx * .05, fx, 'x')
            sign(mb, a, b, xx + fx * .26, fx, 'x')
    mb.box(bx0 + .3, bx1 - .3, by0 + .3, by1 - .3, 4.2, H, 'cwall', col=col)
    lit_p = rnd.choice([.35, .55, .7, .8])
    facade_windows(mb, rnd, bx0 + .3, bx1 - .3, by0 + .3, by1 - .3, 4.2, floors - 1, fh, lit_p, rnd.uniform(1.2, 1.8), 1.6, rnd.uniform(2.4, 3.0), rnd.choice([None, 'ccurb']), ns, sill=.9,
                   wall_col=col, ac=rnd.choice([.2, .35, .5]))
    floor_bands(mb, bx0 + .3, bx1 - .3, by0 + .3, by1 - .3, floors - 1, fh, col, z0=4.2)
    side = {(0, -1): (0, 1), (0, 1): (0, -1), (1, 0): (-1, 0), (-1, 0): (1, 0)}[front]
    entrance(mb, rnd, bx0, bx1, by0, by1, side, col2, rnd.uniform(*ns), shop=True)
    # balconies on the front
    if rnd.random() < .6:
        for f in range(1, floors - 1):
            z = 4.2 + f * fh - .2
            if fy != 0:
                yy = by0 + .3 if fy < 0 else by1 - .3
                for k in range(2):
                    a = bx0 + 1.5 + k * (bx1 - bx0 - 6); mb.box(a, a + 3.0, yy - 1.1 if fy < 0 else yy, yy if fy < 0 else yy + 1.1, z, z + .2, 'cwall', col=col2)
                    mb.box(a, a + 3.0, yy - 1.1 if fy < 0 else yy + 1.0, yy - 1.0 if fy < 0 else yy + 1.1, z + .2, z + 1.1, 'ccurb')
    mb.box(bx0 + .1, bx1 - .1, by0 + .1, by1 - .1, H - .3, H + .05, 'cwall', col=col2)
    parapet(mb, bx0 + .1, bx1 - .1, by0 + .1, by1 - .1, H + .05, .9, col)
    roof_stuff(mb, rnd, bx0 + .1, bx1 - .1, by0 + .1, by1 - .1, H + .05)
    return H

def traditional(mb, rnd, lot, front, ns):
    x0, x1, y0, y1 = lot
    col = srgb(rnd.choice(MUD_COLS))
    i = rnd.uniform(.8, 2.0)
    bx0, bx1, by0, by1 = x0 + i, x1 - i, y0 + i, y1 - i
    floors = rnd.choice([1, 2, 2]); fh = 3.4; H = floors * fh
    mb.box(bx0, bx1, by0, by1, 0, H, 'cwall', col=col)
    facade_windows(mb, rnd, bx0, bx1, by0, by1, 0, floors, fh, rnd.choice([0, .3, .6, .9]), .9, 1.1, rnd.uniform(2.6, 3.2), 'cwood', ns, sill=1.3, skip_ground_front=front, ac=.05)
    # band of small triangular vents (approximated by small boxes) + stepped corner merlons
    z = H - .6
    for (ax, ay, bx, by) in ((bx0, by0 - .03, bx1, by0 - .03), (bx0, by1 + .03, bx1, by1 + .03)):
        n = int((bx - ax) // .7)
        for k in range(n):
            cx = ax + (k + .5) * (bx - ax) / n
            mb.box(cx - .12, cx + .12, ay - .02, ay + .02, z, z + .25, 'cwin', lit=1e9)
    entrance(mb, rnd, bx0, bx1, by0, by1, front, col, rnd.uniform(*ns) if rnd.random() < .7 else 1e9)
    if floors >= 2 and rnd.random() < .6:
        rawshan(mb, rnd, bx0, bx1, by0, by1, front, fh + .6, w=rnd.uniform(1.8, 2.8))
    parapet(mb, bx0, bx1, by0, by1, H, .6, col, crenel=True)
    for (cx, cy) in ((bx0, by0), (bx1, by0), (bx0, by1), (bx1, by1)):
        mb.box(cx - .45, cx + .45, cy - .45, cy + .45, H, H + 1.6, 'cwall', col=col)
        mb.box(cx - .3, cx + .3, cy - .3, cy + .3, H + 1.6, H + 2.2, 'cwall', col=col)
    return H

# ---------------------------------------------------------------- city layout
def build_city(M, link, palm_proto=None, seed=7, extent=3, night_spread=(5, 175)):
    rnd = random.Random(seed)
    city_materials(M)
    import streetlife; streetlife.sign_material(M)
    M['bench'] = bpy.data.materials.new('Bench'); M['bench'].use_nodes = True
    M['bench'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*srgb('#7a5434'), 1)
    keys = ['cwall', 'cwin', 'cshop', 'csign', 'ccurb', 'ctank', 'cwood', 'cyard', 'casph', 'cline', 'clamp', 'ccar', 'cglass', 'ctyre', 'door', 'window', 'leaf', 'bark', 'csignt', 'bench', 'ctree']
    mats_objs = [M[k] for k in keys]
    # road centre lines (mosque super-block spans x in [-32,32], y in [-42,36])
    P = 44.0
    xs = [-32 - P * k for k in range(extent, 0, -1)] + [-32, 32] + [32 + P * k for k in range(1, extent + 1)]
    ys = [-42 - P * k for k in range(extent, 0, -1)] + [-42, 36] + [36 + P * k for k in range(1, extent + 1)]
    X0, X1, Y0, Y1 = xs[0] - P / 2, xs[-1] + P / 2, ys[0] - P / 2, ys[-1] + P / 2
    # asphalt + markings
    rd = MB(keys); rd.mats_objs = mats_objs
    rd.box(X0 - 40, X1 + 40, Y0 - 40, Y1 + 40, -.06, -.01, 'casph')
    for x in xs:
        for k in range(int((Y1 - Y0) // 6)):
            y = Y0 + k * 6
            if any(abs(y + 1.5 - yy) < ROAD / 2 + 1 for yy in ys): continue
            rd.box(x - .08, x + .08, y, y + 3, -.01, 0.0, 'cline')
    for y in ys:
        for k in range(int((X1 - X0) // 6)):
            x = X0 + k * 6
            if any(abs(x + 1.5 - xx) < ROAD / 2 + 1 for xx in xs): continue
            rd.box(x, x + 3, y - .08, y + .08, -.01, 0.0, 'cline')
    for x in xs:
        for y in ys:
            for (cxw, cyw, vert) in ((x, y - ROAD / 2 - 2.2, True), (x, y + ROAD / 2 + 2.2, True), (x - ROAD / 2 - 2.2, y, False), (x + ROAD / 2 + 2.2, y, False)):
                for k in range(8):
                    o = -4.2 + k * 1.2
                    if vert: rd.box(cxw + o, cxw + o + .55, cyw - 1.5, cyw + 1.5, -.01, .002, 'cline')
                    else: rd.box(cxw - 1.5, cxw + 1.5, cyw + o, cyw + o + .55, -.01, .002, 'cline')
    rd.finish('Roads', link)

    lamps = MB(keys); lamps.mats_objs = mats_objs
    cars = MB(keys); cars.mats_objs = mats_objs
    palms_at = []
    blocks = []
    for i in range(len(xs) + 1):
        for j in range(len(ys) + 1):
            bx0 = (xs[i - 1] if i > 0 else xs[0] - P) + ROAD / 2
            bx1 = (xs[i] if i < len(xs) else xs[-1] + P) - ROAD / 2
            by0 = (ys[j - 1] if j > 0 else ys[0] - P) + ROAD / 2
            by1 = (ys[j] if j < len(ys) else ys[-1] + P) - ROAD / 2
            if bx0 < 0 < bx1 and not (by0 < 0 < by1):
                blocks.append((bx0, -6.0, by0, by1)); blocks.append((6.0, bx1, by0, by1))
                AVENUE.append((by0, by1))
            else:
                blocks.append((bx0, bx1, by0, by1))
    for bi, (bx0, bx1, by0, by1) in enumerate(blocks):
        mosque_block = bx0 < 0 < bx1 and by0 < 0 < by1
        mb = MB(keys); mb.mats_objs = mats_objs
        # sidewalk / curb
        mb.box(bx0, bx1, by0, by1, 0, .15, 'ccurb')
        mb.box(bx0 + .3, bx1 - .3, by0 + .3, by1 - .3, .15, .17, 'cyard')
        # lamps along this block's edge
        for (ax, ay, bx, by, nx, ny) in ((bx0, by0, bx1, by0, 0, -1), (bx0, by1, bx1, by1, 0, 1), (bx0, by0, bx0, by1, -1, 0), (bx1, by0, bx1, by1, 1, 0)):
            L = math.hypot(bx - ax, by - ay); n = max(1, int(L // 18))
            for k in range(n):
                cx = ax + (bx - ax) * (k + .5) / n + nx * -.6; cy = ay + (by - ay) * (k + .5) / n + ny * -.6
                lamps.cyl(cx, cy, .15, 7.2, .08, 'ctyre', seg=8)
                hx, hy = cx + nx * 1.3, cy + ny * 1.3
                lamps.box(min(cx, hx) - .05, max(cx, hx) + .05, min(cy, hy) - .05, max(cy, hy) + .05, 7.1, 7.2, 'ctyre')
                lamps.box(hx - .3, hx + .3, hy - .3, hy + .3, 6.95, 7.1, 'clamp')
                LAMP_POS.append((hx, hy, 6.8))
                # parked car (sometimes)
                along = ((bx - ax) / L, (by - ay) / L)
                if rnd.random() < .5 and not mosque_block:
                    px, py = cx + nx * 1.9 + along[0] * 6, cy + ny * 1.9 + along[1] * 6
                    PARKED.append((px, py, 0.0 if along[0] else math.pi / 2))
                SIDEWALKS.append((cx - nx * .9, cy - ny * .9, along[0], along[1], dist_c((bx0, bx1, by0, by1)) < 120))
                # between lamps: street tree, bench or bin
                mx, my = cx + along[0] * L / n / 2 - nx * .3, cy + along[1] * L / n / 2 - ny * .3
                rr = rnd.random()
                if rr < .4:
                    mb.box(mx - .6, mx + .6, my - .6, my + .6, .15, .2, 'bark')
                    tree(mb, rnd, mx, my)
                elif rr < .6:
                    bx_, by_ = (1.0, .25) if along[0] else (.25, 1.0)
                    mb.box(mx - bx_, mx + bx_, my - by_, my + by_, .55, .62, 'bench')
                    for sgn in (-1, 1):
                        lx_, ly_ = (mx + sgn * bx_ * .8, my) if along[0] else (mx, my + sgn * by_ * .8)
                        mb.box(lx_ - .05, lx_ + .05, ly_ - .05, ly_ + .05, .15, .55, 'ctyre')
                elif rr < .72:
                    mb.cyl(mx, my, .15, 1.0, .22, 'ctyre', seg=10)
        if mosque_block:
            mb.finish(f'Block{bi}', link)
            for (px, py) in ((-25, -34), (25, -34), (-25, 28), (25, 28), (-25, -5), (25, -5)):
                palms_at.append((px, py, .17))
            continue
        # lots
        W, D = bx1 - bx0 - 1.2, by1 - by0 - 1.2
        pat = rnd.choice(['2x2', '2x2', '2x2', '3x2', '2x3', '3x3', '1', '2x1', '1x2'])
        nxl, nyl = {'2x2': (2, 2), '3x2': (3, 2), '2x3': (2, 3), '3x3': (3, 3), '1': (1, 1), '2x1': (2, 1), '1x2': (1, 2)}[pat]
        for a in range(nxl):
            for b in range(nyl):
                lx0 = bx0 + .6 + W * a / nxl; lx1 = bx0 + .6 + W * (a + 1) / nxl
                ly0 = by0 + .6 + D * b / nyl; ly1 = by0 + .6 + D * (b + 1) / nyl
                # which side faces a street
                opts = []
                if a == 0: opts.append((-1, 0))
                if a == nxl - 1: opts.append((1, 0))
                if b == 0: opts.append((0, -1))
                if b == nyl - 1: opts.append((0, 1))
                front = rnd.choice(opts) if opts else (0, -1)
                area = (lx1 - lx0) * (ly1 - ly0)
                dist = math.hypot((lx0 + lx1) / 2, (ly0 + ly1) / 2)
                r = rnd.random()
                lot = (lx0, lx1, ly0, ly1)
                if (area > 350 and dist > 70 and r < .7) or (r < .18 and area > 150 and dist > 90):
                    apartment(mb, rnd, lot, front, night_spread)
                elif r < .45:
                    traditional(mb, rnd, lot, front, night_spread)
                else:
                    villa(mb, rnd, lot, front, night_spread)
                    if rnd.random() < .5:
                        palms_at.append((rnd.uniform(lx0 + 1.2, lx0 + 2), rnd.uniform(ly0 + 1.2, ly0 + 2), .05))
        mb.finish(f'Block{bi}', link)
    for (a0, a1) in AVENUE:  # planted median with palms
        mb = MB(keys); mb.mats_objs = mats_objs
        mb.box(-1.3, 1.3, a0, a1, 0, .2, 'ccurb'); mb.box(-1.1, 1.1, a0 + .2, a1 - .2, .2, .25, 'cyard')
        for k in range(int((a1 - a0) // 9)):
            palms_at.append((0.0, a0 + 4.5 + k * 9, .25))
        mb.finish(f'Median{a0:.0f}', link)
    lamps.finish('StreetLamps', link)
    cars.finish('Cars', link)
    return dict(palms=palms_at, bounds=(X0, X1, Y0, Y1), parked=PARKED, shops=SHOPS, sidewalks=SIDEWALKS, xs=xs, ys=ys, avenue=AVENUE)
