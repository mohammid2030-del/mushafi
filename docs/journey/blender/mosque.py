# Mushafi Journey - Tahfiz Mosque (exterior), built procedurally in Blender.
# Run:  python mosque.py --shot hero --res 1080x1350 --samples 64 --out hero.png
import bpy, bmesh, math, sys, os, argparse
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
SEED = 7
NFRAMES = 160
Z0 = 0.6  # plinth top

# ---------------------------------------------------------------- materials
def _p(m):
    return m.node_tree.nodes['Principled BSDF']

def mat_basic(name, col, rough=.6, metal=0.0, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = _p(m); b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    for k, v in kw.items(): b.inputs[k].default_value = v
    return m

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92) if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)

def mat_stone(name, c1, c2, scale=3.0, bump=.25):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links; b = _p(m)
    tc = N.new('ShaderNodeTexCoord')
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = scale
    nz.inputs['Detail'].default_value = 8; nz.inputs['Roughness'].default_value = .6
    L.new(tc.outputs['Object'], nz.inputs['Vector'])
    ramp = N.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = .35; ramp.color_ramp.elements[0].color = (*c1, 1)
    ramp.color_ramp.elements[1].position = .7; ramp.color_ramp.elements[1].color = (*c2, 1)
    L.new(nz.outputs['Fac'], ramp.inputs['Fac']); L.new(ramp.outputs['Color'], b.inputs['Base Color'])
    nz2 = N.new('ShaderNodeTexNoise'); nz2.inputs['Scale'].default_value = scale * 12
    L.new(tc.outputs['Object'], nz2.inputs['Vector'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump * .45; bp.inputs['Distance'].default_value = .02
    L.new(nz2.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = .82
    return m

def mat_tiles(name, c1, c2, mortar, size=1.2):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links; b = _p(m)
    tc = N.new('ShaderNodeTexCoord')
    br = N.new('ShaderNodeTexBrick'); br.offset = 0.0
    br.inputs['Scale'].default_value = 1 / size
    br.inputs['Color1'].default_value = (*c1, 1); br.inputs['Color2'].default_value = (*c2, 1)
    br.inputs['Mortar'].default_value = (*mortar, 1); br.inputs['Mortar Size'].default_value = .012
    br.inputs['Brick Width'].default_value = 1.0; br.inputs['Row Height'].default_value = 1.0
    L.new(tc.outputs['Object'], br.inputs['Vector'])
    L.new(br.outputs['Color'], b.inputs['Base Color'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .35; bp.invert = True
    L.new(br.outputs['Fac'], bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = .55
    return m

def mat_pattern(name, line_col, bg_col, scale=1.0, line_metal=1.0, bg_metal=.6, bg_emit=None, emit_str=0.0, coord='Object'):
    """Girih lattice: gold lines over a titanium (or glowing glass) field."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links; b = _p(m)
    tc = N.new('ShaderNodeTexCoord')
    mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale, scale, scale)
    L.new(tc.outputs[coord], mp.inputs['Vector'])
    im = N.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(os.path.join(HERE, 'girih.png'))
    im.projection = 'BOX'; im.projection_blend = .2; im.image.colorspace_settings.name = 'Non-Color'
    L.new(mp.outputs['Vector'], im.inputs['Vector'])
    mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    mix.inputs['A'].default_value = (*bg_col, 1); mix.inputs['B'].default_value = (*line_col, 1)
    L.new(im.outputs['Color'], mix.inputs['Factor']); L.new(mix.outputs['Result'], b.inputs['Base Color'])
    mm = N.new('ShaderNodeMapRange'); mm.inputs['To Min'].default_value = bg_metal; mm.inputs['To Max'].default_value = line_metal
    L.new(im.outputs['Color'], mm.inputs['Value']); L.new(mm.outputs['Result'], b.inputs['Metallic'])
    mr = N.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = .45; mr.inputs['To Max'].default_value = .28
    L.new(im.outputs['Color'], mr.inputs['Value']); L.new(mr.outputs['Result'], b.inputs['Roughness'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .6
    L.new(im.outputs['Color'], bp.inputs['Height']); L.new(bp.outputs['Normal'], b.inputs['Normal'])
    if bg_emit:
        inv = N.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1
        L.new(im.outputs['Color'], inv.inputs[1])
        em = N.new('ShaderNodeMath'); em.operation = 'MULTIPLY'; em.inputs[1].default_value = emit_str
        L.new(inv.outputs[0], em.inputs[0])
        b.inputs['Emission Color'].default_value = (*bg_emit, 1)
        L.new(em.outputs[0], b.inputs['Emission Strength'])
    return m

def materials():
    M = {}
    M['sand'] = mat_stone('Sandstone', srgb('#ead2a6'), srgb('#dcc08f'), scale=1.6, bump=.18)
    M['sand_dark'] = mat_stone('SandstoneDeep', srgb('#d6b886'), srgb('#c9a571'), scale=2.2, bump=.25)
    M['ground'] = mat_stone('Desert', srgb('#dbb88a'), srgb('#caa274'), scale=.25, bump=.4)
    M['paving'] = mat_tiles('Paving', srgb('#eddcbc'), srgb('#e3cda5'), srgb('#b89870'), size=1.1)
    M['gold'] = mat_basic('LightGold', srgb('#f4c070'), rough=.32, metal=1.0)
    M['gold_brushed'] = mat_basic('GoldBrushed', srgb('#e6c07a'), rough=.4, metal=1.0)
    M['titanium'] = mat_basic('TitaniumBlack', srgb('#26282b'), rough=.38, metal=.85)
    M['frieze'] = mat_pattern('GirihFrieze', srgb('#d9b56f'), srgb('#232528'), scale=.55)
    M['window'] = mat_pattern('Mashrabiya', srgb('#d4ad66'), srgb('#1b1c1e'), scale=.9, bg_metal=.0,
                              bg_emit=srgb('#ffcf8a'), emit_str=0.0)
    M['door'] = mat_pattern('Door', srgb('#d9b56f'), srgb('#2a2b2e'), scale=.7)
    M['water'] = mat_basic('Water', srgb('#bfd0d2'), rough=.04, metal=0, **{'Transmission Weight': 1.0, 'IOR': 1.33})
    M['lantern'] = mat_pattern('LanternGlass', srgb('#2a2b2e'), srgb('#ffd9a0'), scale=3.0, line_metal=.9, bg_metal=0, bg_emit=srgb('#ffc77a'), emit_str=6.0)
    M['bark'] = mat_stone('PalmBark', srgb('#8c6c48'), srgb('#6e5236'), scale=9, bump=1.2)
    M['leaf'] = mat_basic('PalmLeaf', srgb('#6f7d3c'), rough=.55, **{'Subsurface Weight': .0})
    M['shade'] = mat_basic('Shadow', srgb('#20201f'), rough=.9)
    return M

# ---------------------------------------------------------------- geometry helpers
COL = {}
def link(obj, coll='Mosque'):
    if coll not in COL:
        c = bpy.data.collections.new(coll); bpy.context.scene.collection.children.link(c); COL[coll] = c
    COL[coll].objects.link(obj); return obj

def obj_from_bm(name, bm, mats, smooth=False, coll='Mosque'):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    if smooth: me.shade_smooth()
    return link(bpy.data.objects.new(name, me), coll)

def bm_box(bm, x0, x1, y0, y1, z0, z1, mi=0):
    vs = [bm.verts.new(v) for v in [(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)]]
    F = [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
    for f in F:
        bm.faces.new([vs[i] for i in f]).material_index = mi

def box(name, x0, x1, y0, y1, z0, z1, mat, bevel=0.0, coll='Mosque'):
    bm = bmesh.new(); bm_box(bm, x0, x1, y0, y1, z0, z1)
    o = obj_from_bm(name, bm, [mat], coll=coll)
    if bevel: add_bevel(o, bevel)
    return o

def add_bevel(o, w, seg=2):
    md = o.modifiers.new('Bevel', 'BEVEL'); md.width = w; md.segments = seg
    md.limit_method = 'ANGLE'; md.harden_normals = False
    return md

def arch_outline(w, spring, rise=1.15, n=14):
    """Pointed (two-centred) arch opening, base at v=0. Returns [(u,v)] CCW."""
    R = w / 2.0
    H = rise * R  # apex height above springing
    d = (H * H - R * R) / (2 * R)  # centre offset on the opposite side
    rho = R + d
    pts = [(-R, 0.0), (R, 0.0), (R, spring)]
    # right arc: centre at (-d, spring), from angle 0 to apex
    a1 = math.atan2(H, d)
    for i in range(1, n + 1):
        a = a1 * i / n
        pts.append((-d + rho * math.cos(a), spring + rho * math.sin(a)))
    pts[-1] = (0.0, spring + H)
    for i in range(n - 1, -1, -1):
        a = a1 * i / n
        pts.append((d - rho * math.cos(a), spring + rho * math.sin(a)))
    pts[-1] = (-R, spring)
    return pts

def bm_prism(bm, pts, origin, u, n, depth, cap_mi=0, side_mi=0, z_up=Vector((0, 0, 1))):
    """Extrude a 2D outline (u along `u`, v along Z) through `depth` along normal `n`."""
    o = Vector(origin); u = Vector(u).normalized(); n = Vector(n).normalized()
    f = [bm.verts.new(o + u * p[0] + z_up * p[1]) for p in pts]
    b = [bm.verts.new(o + u * p[0] + z_up * p[1] + n * depth) for p in pts]
    k = len(pts)
    ff = bm.faces.new(list(reversed(f))); ff.material_index = cap_mi
    fb = bm.faces.new(b); fb.material_index = cap_mi
    for i in range(k):
        j = (i + 1) % k
        bm.faces.new([f[i], f[j], b[j], b[i]]).material_index = side_mi
    return ff, fb

def lathe(name, prof, segs, mats, flute=0, flute_amp=0.0, flute_fade=None, mi=None, smooth=True, cap=True, coll='Mosque', center=(0, 0, 0)):
    """Revolve [(r,z)] profile. Optional fluting (ribbed dome)."""
    bm = bmesh.new(); cx, cy, cz = center
    rings = []
    for k, (r, z) in enumerate(prof):
        ring = []
        for s in range(segs):
            t = 2 * math.pi * s / segs
            rr = r
            if flute:
                fade = flute_fade(k / (len(prof) - 1)) if flute_fade else 1.0
                rr = r * (1 + flute_amp * fade * abs(math.cos(flute * t / 2)))
            ring.append(bm.verts.new((cx + rr * math.cos(t), cy + rr * math.sin(t), cz + z)))
        rings.append(ring)
    for k in range(len(rings) - 1):
        for s in range(segs):
            q = bm.faces.new([rings[k][s], rings[k][(s + 1) % segs], rings[k + 1][(s + 1) % segs], rings[k + 1][s]])
            if mi: q.material_index = mi(k)
    if cap:
        if prof[0][0] > 1e-4: bm.faces.new(list(reversed(rings[0])))
        if prof[-1][0] > 1e-4: bm.faces.new(rings[-1])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    return obj_from_bm(name, bm, mats, smooth=smooth, coll=coll)

def boolean_cut(target, cutters, solver='EXACT'):
    """Subtract a list of cutter objects (joined in a collection); faces keep cutter materials."""
    cname = target.name + '_cut'
    c = bpy.data.collections.new(cname); bpy.context.scene.collection.children.link(c)
    for ob in cutters:
        for uc in list(ob.users_collection): uc.objects.unlink(ob)
        c.objects.link(ob)
    md = target.modifiers.new('Cut', 'BOOLEAN'); md.operation = 'DIFFERENCE'
    md.operand_type = 'COLLECTION'; md.collection = c; md.solver = solver
    if hasattr(md, 'material_mode'): md.material_mode = 'TRANSFER'
    if hasattr(md, 'use_self'): md.use_self = True
    if hasattr(md, 'use_hole_tolerant'): md.use_hole_tolerant = True
    c.hide_render = True; c.hide_viewport = True
    return md

def bake(o):
    """Apply all modifiers (materials preserved)."""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    o.modifiers.clear(); old = o.data; o.data = me
    bpy.data.meshes.remove(old)

def cutter_obj(name, outline_list, mats):
    """outline_list: [(pts, origin, u, n, depth, cap_mi, side_mi)]"""
    bm = bmesh.new()
    for pts, origin, u, n, depth, cmi, smi in outline_list:
        bm_prism(bm, pts, origin, u, n, depth, cmi, smi)
    return obj_from_bm(name, bm, mats)

def instance(src, name, loc=(0, 0, 0), rotz=0.0, scale=1.0, coll='Mosque'):
    o = bpy.data.objects.new(name, src.data)
    o.location = loc; o.rotation_euler = (0, 0, rotz); o.scale = (scale,) * 3
    return link(o, coll)

# ---------------------------------------------------------------- parts
def pointed_dome_profile(R, rise=1.28, n=28, base=0.0, neck=0.0):
    d = (rise * rise * R * R - R * R) / (2 * R)  # same construction as arch
    rho = R + d; H = rise * R
    prof = []
    if neck:
        prof.append((R * 1.04, base - neck)); prof.append((R * 1.04, base))
    a1 = math.atan2(H, d)
    for i in range(n + 1):
        a = a1 * i / n
        prof.append((max(rho * math.cos(a) - d, 0.0), base + rho * math.sin(a)))
    prof[-1] = (0.0, base + H)
    return prof, H

def finial(name, x, y, z, s, M, crescent=True):
    prof = [(0, 0), (.16, 0), (.16, .08), (.1, .12), (.08, .4), (.22, .52), (.24, .62), (.2, .74), (.06, .84), (.05, 1.05),
            (.15, 1.14), (.16, 1.22), (.12, 1.31), (.04, 1.36), (.035, 1.55), (0, 1.58)]
    prof = [(r * s, h * s) for r, h in prof]
    lathe(name, prof, 32, [M['gold']], center=(x, y, z))
    if crescent:
        # crescent: torus arc swept, facing +-Y
        bm = bmesh.new(); R = .32 * s; r = .055 * s; seg = 40; ring = 10
        a0, a1 = math.radians(-200), math.radians(20)
        cz = z + 1.58 * s + R * .95
        rings = []
        for i in range(seg + 1):
            a = a0 + (a1 - a0) * i / seg
            t = math.sin(math.pi * i / seg)  # thickness tapers to horns
            c = Vector((x + R * math.cos(a), y, cz + R * math.sin(a)))
            nrm = Vector((math.cos(a), 0, math.sin(a)))
            rr = r * (.25 + .75 * t)
            rings.append([bm.verts.new(c + (nrm * math.cos(2 * math.pi * k / ring) + Vector((0, 1, 0)) * math.sin(2 * math.pi * k / ring)) * rr) for k in range(ring)])
        for i in range(seg):
            for k in range(ring):
                bm.faces.new([rings[i][k], rings[i][(k + 1) % ring], rings[i + 1][(k + 1) % ring], rings[i + 1][k]])
        obj_from_bm(name + '_hilal', bm, [M['gold']], smooth=True)

def merlon_row(name, pts_line, M, h=.75, w=.55, gap=.22, depth=.32, z=0):
    """Stepped crenellation (sharafat) along a list of segments [(p0,p1)]."""
    prof = [(-w / 2, 0), (w / 2, 0), (w / 2, h * .45), (w * .32, h * .45), (w * .32, h * .78), (w * .14, h * .78), (0, h), (-w * .14, h * .78),
            (-w * .32, h * .78), (-w * .32, h * .45), (-w / 2, h * .45)]
    bm = bmesh.new()
    for p0, p1 in pts_line:
        p0 = Vector((p0[0], p0[1], 0)); p1 = Vector((p1[0], p1[1], 0)); L = (p1 - p0).length; u = (p1 - p0).normalized()
        nrm = Vector((-u.y, u.x, 0))
        k = int(L // (w + gap))
        off = (L - k * (w + gap) + gap) / 2
        for i in range(k):
            c = p0 + u * (off + i * (w + gap) + w / 2) - nrm * depth / 2
            bm_prism(bm, prof, (c.x, c.y, z), u, nrm, depth)
    return obj_from_bm(name, bm, [M['sand']])

def palm(name, x, y, z, M, h=9.0, bend=(0.6, 0.3), seed=0, fronds=15):
    import random
    rnd = random.Random(seed)
    bm = bmesh.new()
    segs = 40; ring = 10; rings = []
    pts = []
    for i in range(segs + 1):
        t = i / segs
        pts.append(Vector((x + bend[0] * h * .18 * t * t, y + bend[1] * h * .18 * t * t, z + h * t)))
    for i, c in enumerate(pts):
        t = i / segs
        d = (pts[min(i + 1, segs)] - pts[max(i - 1, 0)]).normalized()
        a = d.orthogonal().normalized(); b = d.cross(a)
        r = (.34 - .12 * t) * (1.0 + (.12 if i % 2 == 0 else 0)) * (1.25 if i < 2 else 1)
        rings.append([bm.verts.new(c + (a * math.cos(2 * math.pi * k / ring) + b * math.sin(2 * math.pi * k / ring)) * r) for k in range(ring)])
    for i in range(segs):
        for k in range(ring):
            bm.faces.new([rings[i][k], rings[i][(k + 1) % ring], rings[i + 1][(k + 1) % ring], rings[i + 1][k]])
    top = pts[-1]
    lf = bmesh.new()
    for f in range(fronds):
        ang = 2 * math.pi * f / fronds + rnd.uniform(-.15, .15)
        up = rnd.uniform(.15, .75)
        L = rnd.uniform(3.6, 4.6)
        dirh = Vector((math.cos(ang), math.sin(ang), 0))
        n = 18
        spine = []
        for i in range(n + 1):
            t = i / n
            spine.append(top + dirh * L * t + Vector((0, 0, L * (up * t - (.55 + up * .4) * t * t))))
        side = Vector((-dirh.y, dirh.x, 0))
        for i in range(1, n):
            t = i / n
            s0 = spine[i]; s1 = spine[i + 1]
            ll = .95 * math.sin(math.pi * min(1, t * 1.15)) + .15
            for sg in (-1, 1):
                tip = s0 + side * sg * ll + Vector((0, 0, -.28 * ll)) + (s1 - s0) * 1.4
                v0 = lf.verts.new(s0); v1 = lf.verts.new(s1 if i < n - 1 else s0 + (s1 - s0) * .5)
                v2 = lf.verts.new(tip); v3 = lf.verts.new(s0 + side * sg * ll * .85 + Vector((0, 0, -.22 * ll)))
                lf.faces.new([v0, v3, v2, v1])
        # spine
        for i in range(n):
            a0 = spine[i]; a1 = spine[i + 1]; w = .05 * (1 - i / n) + .01
            vs = [lf.verts.new(a0 - side * w), lf.verts.new(a0 + side * w), lf.verts.new(a1 + side * w), lf.verts.new(a1 - side * w)]
            lf.faces.new(vs)
    # date clusters
    for k in range(4):
        a = 2 * math.pi * k / 4 + .4
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=.28, matrix=Matrix.Translation(top + Vector((math.cos(a) * .45, math.sin(a) * .45, -.55))))
    obj_from_bm(name + '_trunk', bm, [M['bark']], smooth=True)
    obj_from_bm(name + '_leaves', lf, [M['leaf']], smooth=False)

def dunes(M):
    bm = bmesh.new(); n = 240; S = 4000.0
    vs = []
    for j in range(n + 1):
        row = []
        for i in range(n + 1):
            x = -S / 2 + S * i / n; y = -S / 2 + S * j / n
            d = math.hypot(x, y)
            f = min(1.0, max(0.0, (d - 240) / 160))
            hgt = f * (6 * math.sin(x * .011 + 1.3) * math.cos(y * .008) + 4.5 * math.sin((x + y) * .017 + .7) + 3 * math.cos(x * .027 - y * .019) + 5) 
            row.append(bm.verts.new((x, y, hgt - .05)))
        vs.append(row)
    for j in range(n):
        for i in range(n):
            bm.faces.new([vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]])
    obj_from_bm('Dunes', bm, [M['ground']], smooth=True)
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=60000)
    for v in bm.verts: v.co.z = -0.4
    obj_from_bm('FarDesert', bm, [M['ground']])

def build(M):
    # ground + plinth
    dunes(M)
    PL = (-19, 19, -27, 23)
    box('Plinth', PL[0], PL[1], PL[2], PL[3], -.2, Z0 - .02, M['sand_dark'], bevel=.04)
    box('Paving', PL[0] + .3, PL[1] - .3, PL[2] + .3, PL[3] - .3, Z0 - .05, Z0, M['paving'])
    for i in range(3):  # front steps
        box(f'Step{i}', -6 + i * .5, 6 - i * .5, PL[2] - 1.5 + i * .5, PL[2] + .3, -.2, .2 * (i + 1) - .02, M['sand_dark'], bevel=.03)

    # ---------------- prayer hall
    HX, HY0, HY1, HH = 10.0, 2.0, 18.0, 8.0
    hall = box('Hall', -HX, HX, HY0, HY1, Z0, Z0 + HH, M['sand'])
    hall.data.materials.append(M['window']); hall.data.materials.append(M['door'])
    cuts = []
    win = arch_outline(1.7, 2.3, 1.2)
    recess = arch_outline(2.3, 2.45, 1.2)
    for side in (-1, 1):
        x = side * HX
        for y in (5.0, 8.8, 12.6, 16.0):
            nrm = Vector((-side, 0, 0)); u = Vector((0, side, 0))
            o = Vector((x + side * .3, y, Z0 + 1.4)); oR = Vector((x + side * .3, y, Z0 + 1.15))
            cuts.append((recess, oR, u, nrm, .45, 0, 0))     # shallow reveal frame
            cuts.append((win, o, u, nrm, .75, 1, 0))         # lattice window back
            # small upper oculus-like arch
            cuts.append((arch_outline(.9, .7, 1.2), Vector((x + side * .3, y, Z0 + 6.0)), u, nrm, .55, 1, 0))
    for x in (-7.5, -3.75, 0, 3.75, 7.5):  # back wall windows
        if abs(x) < 1: continue
        cuts.append((recess, Vector((x, HY1 + .3, Z0 + 1.15)), Vector((-1, 0, 0)), Vector((0, -1, 0)), .45, 0, 0))
        cuts.append((win, Vector((x, HY1 + .3, Z0 + 1.4)), Vector((-1, 0, 0)), Vector((0, -1, 0)), .75, 1, 0))
    # doors on hall front wall (inside the portico)
    for x, w, s in ((-6.5, 1.9, 2.6), (0, 2.6, 3.4), (6.5, 1.9, 2.6)):
        cuts.append((arch_outline(w + .5, s + .1, 1.15), Vector((x, HY0 - .3, Z0)), Vector((1, 0, 0)), Vector((0, 1, 0)), .5, 0, 0))
        cuts.append((arch_outline(w, s, 1.15), Vector((x, HY0 - .3, Z0)), Vector((1, 0, 0)), Vector((0, 1, 0)), .75, 2, 0))
    c = cutter_obj('HallCutters', cuts, [M['sand'], M['window'], M['door']])
    boolean_cut(hall, [c]); bake(hall); add_bevel(hall, .025, 1)

    # frieze band + cornice
    box('Frieze', -HX - .04, HX + .04, HY0 - .04, HY1 + .04, Z0 + HH - 1.25, Z0 + HH - .45, M['frieze'])
    box('Cornice', -HX - .3, HX + .3, HY0 - .3, HY1 + .3, Z0 + HH - .45, Z0 + HH - .2, M['titanium'], bevel=.05)
    box('CorniceGold', -HX - .18, HX + .18, HY0 - .18, HY1 + .18, Z0 + HH - 1.32, Z0 + HH - 1.22, M['gold'])
    box('Roof', -HX + .05, HX - .05, HY0 + .05, HY1 - .05, Z0 + HH - .2, Z0 + HH + .04, M['sand_dark'])
    zt = Z0 + HH
    merlon_row('HallMerlons', [((-HX, HY0), (HX, HY0)), ((HX, HY0), (HX, HY1)), ((HX, HY1), (-HX, HY1)), ((-HX, HY1), (-HX, HY0))], M, z=zt)

    # mihrab projection on qibla wall
    box('MihrabBox', -2.4, 2.4, HY1, HY1 + 1.8, Z0, Z0 + 6.2, M['sand'], bevel=.03)
    box('MihrabCap', -2.6, 2.6, HY1, HY1 + 2.0, Z0 + 6.2, Z0 + 6.5, M['titanium'], bevel=.03)
    prof, _ = pointed_dome_profile(1.5, 1.2, 18)
    lathe('MihrabDome', prof, 48, [M['gold_brushed']], center=(0, HY1 + .9, Z0 + 6.5))

    # ---------------- dome over hall centre
    cx, cy = 0.0, (HY0 + HY1) / 2
    oct_r = 6.5
    lathe('DomeBase', [(oct_r, 0), (oct_r, .8), (oct_r - .25, .8), (oct_r - .25, 1.0), (0, 1.0)], 8, [M['sand_dark']], smooth=False, center=(cx, cy, zt))
    drum_r, drum_h = 5.7, 2.2
    drum = lathe('Drum', [(0, 0), (drum_r, 0), (drum_r, drum_h), (0, drum_h)], 64, [M['sand']], smooth=False, center=(cx, cy, zt + 1.0))
    drum.data.materials.append(M['window'])
    dc = []
    for k in range(16):
        a = 2 * math.pi * (k + .5) / 16
        nrm = Vector((-math.cos(a), -math.sin(a), 0)); u = Vector((-math.sin(a), math.cos(a), 0))
        o = Vector((cx + (drum_r + .25) * math.cos(a), cy + (drum_r + .25) * math.sin(a), zt + 1.0 + .35))
        dc.append((arch_outline(.75, .75, 1.25), o, u, nrm, .6, 1, 0))
    boolean_cut(drum, [cutter_obj('DrumCut', dc, [M['sand'], M['window']])]); bake(drum)
    zr = zt + 1.0 + drum_h
    lathe('DrumCornice', [(0, 0), (drum_r + .25, 0), (drum_r + .25, .22), (drum_r + .05, .3), (0, .3)], 64, [M['titanium']], smooth=False, center=(cx, cy, zr))
    lathe('DrumGold', [(0, 0), (drum_r + .08, 0), (drum_r + .08, .12), (0, .12)], 64, [M['gold']], smooth=False, center=(cx, cy, zr - .55))
    R = 5.4
    prof, H = pointed_dome_profile(R, 1.28, 40, base=0.0, neck=.25)
    lathe('Dome', prof, 128, [M['gold']], flute=24, flute_amp=.018, flute_fade=lambda t: max(0, 1 - t * 1.25),
          center=(cx, cy, zr + .3))
    finial('DomeFinial', cx, cy, zr + .3 + H - .05, 1.5, M)

    # ---------------- portico + pishtaq (entrance iwan)
    PY0, PY1, PH = -3.0, HY0, 6.4
    front = box('Arcade', -HX, HX, PY0, PY0 + .9, Z0, Z0 + PH, M['sand'])
    cuts = []
    for x in (-8.15, -4.95, 4.95, 8.15):
        cuts.append((arch_outline(2.5, 3.3, 1.15), Vector((x, PY0 - .4, Z0)), Vector((1, 0, 0)), Vector((0, 1, 0)), 1.8, 0, 0))
        cuts.append((arch_outline(3.0, 3.35, 1.15), Vector((x, PY0 - .3, Z0)), Vector((1, 0, 0)), Vector((0, 1, 0)), .42, 0, 0))
    cuts.append((arch_outline(4.4, 3.6, 1.2), Vector((0, PY0 - 1.0, Z0)), Vector((1, 0, 0)), Vector((0, 1, 0)), 3.0, 0, 0))
    for side in (-1, 1):  # side openings of portico
        cuts.append((arch_outline(2.6, 3.0, 1.15), Vector((side * (HX + .4), PY0 + 2.45, Z0)), Vector((0, side, 0)), Vector((-side, 0, 0)), 1.0, 0, 0))
    boolean_cut(front, [cutter_obj('ArcadeCut', cuts, [M['sand']])]); bake(front); add_bevel(front, .025, 1)
    for side in (-1, 1):
        sw = box(f'PorticoSide{side}', side * HX - .45, side * HX + .45, PY0, PY1, Z0, Z0 + PH, M['sand'])
        boolean_cut(sw, [cutter_obj(f'PSideCut{side}', [(arch_outline(2.6, 3.0, 1.15), Vector((side * (HX + .6), PY0 + 2.45, Z0)), Vector((0, side, 0)), Vector((-side, 0, 0)), 1.2, 0, 0)], [M['sand']])]); bake(sw)
    box('PorticoRoof', -HX - .2, HX + .2, PY0 - .2, PY1, Z0 + PH, Z0 + PH + .35, M['sand_dark'], bevel=.04)
    box('PorticoFrieze', -HX, HX, PY0 - .03, PY0 + .5, Z0 + PH - .9, Z0 + PH - .25, M['frieze'])
    box('PorticoCeil', -HX + .4, HX - .4, PY0 + .9, PY1, Z0 + PH - .15, Z0 + PH, M['sand_dark'])
    merlon_row('PorticoMerlons', [((-HX - .1, PY0 - .1), (-3.6, PY0 - .1)), ((3.6, PY0 - .1), (HX + .1, PY0 - .1)),
                                  ((HX + .1, PY0 - .1), (HX + .1, PY1)), ((-HX - .1, PY1), (-HX - .1, PY0 - .1))], M, h=.6, w=.46, z=Z0 + PH + .35)
    for x in (-6.55, 6.55):
        prof, Hs = pointed_dome_profile(1.35, 1.25, 18, neck=.5)
        lathe(f'SmallDome{x}', prof, 48, [M['gold_brushed']], center=(x, (PY0 + PY1) / 2, Z0 + PH + .35))
        finial(f'SmallFinial{x}', x, (PY0 + PY1) / 2, Z0 + PH + .35 + Hs - .05, .55, M, crescent=False)
    # pishtaq
    PW, PT, PHH = 3.6, 1.6, 11.0
    pish = box('Pishtaq', -PW, PW, PY0 - .7, PY0 + .9, Z0, Z0 + PHH, M['sand'])
    pish.data.materials.append(M['frieze'])
    cuts = [(arch_outline(4.4, 3.6, 1.2), Vector((0, PY0 - 1.0, Z0)), Vector((1, 0, 0)), Vector((0, 1, 0)), 3.0, 0, 0),
            (arch_outline(5.4, 3.7, 1.2), Vector((0, PY0 - .9, Z0)), Vector((1, 0, 0)), Vector((0, 1, 0)), .35, 0, 0),
            (arch_outline(6.0, 3.75, 1.2), Vector((0, PY0 - .9, Z0)), Vector((1, 0, 0)), Vector((0, 1, 0)), .15, 0, 0)]
    boolean_cut(pish, [cutter_obj('PishCut', cuts, [M['sand']])]); bake(pish); add_bevel(pish, .02, 1)
    # rectangular frame (alfiz) of gold/frieze around the arch
    box('AlfizTop', -PW + .35, PW - .35, PY0 - .76, PY0 - .66, Z0 + 9.25, Z0 + 9.9, M['frieze'])
    for s in (-1, 1):
        box(f'AlfizSide{s}', s * (PW - .35) - .32, s * (PW - .35) + .32, PY0 - .76, PY0 - .66, Z0 + .4, Z0 + 9.9, M['frieze'])
    box('AlfizGoldT', -PW + .25, PW - .25, PY0 - .8, PY0 - .7, Z0 + 9.9, Z0 + 10.0, M['gold'])
    box('PishCornice', -PW - .2, PW + .2, PY0 - .9, PY0 + 1.1, Z0 + PHH, Z0 + PHH + .3, M['titanium'], bevel=.04)
    merlon_row('PishMerlons', [((-PW - .1, PY0 - .8), (PW + .1, PY0 - .8))], M, h=.7, w=.5, z=Z0 + PHH + .3)
    # half-dome hood in the iwan (quarter sphere-ish, gold lattice)
    box('PishPanel', -2.7, 2.7, PY0 - .78, PY0 - .7, Z0 + 7.4, Z0 + 9.0, M['frieze'])
    box('PishPanelGold', -2.8, 2.8, PY0 - .8, PY0 - .72, Z0 + 7.3, Z0 + 7.38, M['gold'])

    # ---------------- minaret
    mx, my = 13.8, 0.5
    box('MinBase', mx - 1.9, mx + 1.9, my - 1.9, my + 1.9, Z0, Z0 + 12.0, M['sand'], bevel=.03)
    mb = bpy.data.objects['MinBase']; mb.data.materials.append(M['window'])
    cuts = []
    for k, (nrm, u) in enumerate(((Vector((0, 1, 0)), Vector((1, 0, 0))), (Vector((-1, 0, 0)), Vector((0, 1, 0))),
                                  (Vector((0, -1, 0)), Vector((-1, 0, 0))), (Vector((1, 0, 0)), Vector((0, -1, 0))))):
        o = Vector((mx, my, 0)) - nrm * 2.2
        for zz, w, s in ((Z0 + 3.0, .9, 1.4), (Z0 + 7.5, .9, 1.6)):
            cuts.append((arch_outline(w + .4, s + .15, 1.2), Vector((o.x, o.y, zz - .2)), u, nrm, .62, 0, 0))
            cuts.append((arch_outline(w, s, 1.2), Vector((o.x, o.y, zz)), u, nrm, .75, 1, 0))
    boolean_cut(mb, [cutter_obj('MinCut', cuts, [M['sand'], M['window']])]); bake(mb)
    z = Z0 + 12.0
    box('MinFrieze', mx - 1.95, mx + 1.95, my - 1.95, my + 1.95, z - 1.0, z - .3, M['frieze'])
    box('MinCornice', mx - 2.15, mx + 2.15, my - 2.15, my + 2.15, z - .3, z, M['titanium'], bevel=.03)
    lathe('MinTrans', [(0, 0), (2.0, 0), (1.55, .9), (0, .9)], 8, [M['sand_dark']], smooth=False, center=(mx, my, z))
    z += .9
    shaft = lathe('MinShaft', [(0, 0), (1.5, 0), (1.42, 8.0), (0, 8.0)], 8, [M['sand']], smooth=False, center=(mx, my, z))
    shaft.rotation_euler = (0, 0, 0)
    shaft.data.materials.append(M['window'])
    cuts = []
    for k in range(8):
        a = 2 * math.pi * k / 8 + math.pi / 8
        nrm = Vector((-math.cos(a), -math.sin(a), 0)); u = Vector((-math.sin(a), math.cos(a), 0))
        o = Vector((mx + 1.8 * math.cos(a), my + 1.8 * math.sin(a), z + 4.5))
        cuts.append((arch_outline(.45, .9, 1.25), o, u, nrm, .55, 1, 0))
    boolean_cut(shaft, [cutter_obj('ShaftCut', cuts, [M['sand'], M['window']])]); bake(shaft)
    z += 8.0
    lathe('MinBand1', [(0, -.6), (1.46, -.6), (1.46, 0), (0, 0)], 8, [M['frieze']], smooth=False, center=(mx, my, z))
    # corbelled balcony (stepped muqarnas-like flare)
    corb = [(0, 0)]
    for i in range(7):
        r = 1.42 + .14 * i; h = .16 * i
        corb += [(r, h), (r, h + .16)]
    corb += [(2.45, 1.12), (2.45, 1.3), (0, 1.3)]
    lathe('Corbel', corb, 48, [M['sand_dark']], smooth=False, center=(mx, my, z))
    z += 1.3
    rail = lathe('Rail', [(2.3, 0), (2.4, 0), (2.4, 1.0), (2.3, 1.0)], 48, [M['window']], smooth=False, cap=False, center=(mx, my, z))
    lathe('RailCap', [(2.25, 0), (2.48, 0), (2.48, .1), (2.25, .1)], 48, [M['gold']], smooth=False, cap=False, center=(mx, my, z + 1.0))
    lathe('MinShaft2', [(0, 0), (1.05, 0), (1.0, 4.8), (0, 4.8)], 16, [M['sand']], smooth=False, center=(mx, my, z))
    lathe('MinBand2', [(0, 2.2), (1.06, 2.2), (1.06, 2.75), (0, 2.75)], 16, [M['frieze']], smooth=False, center=(mx, my, z))
    z += 4.8
    corb = [(0, 0)] + [(1.0 + .1 * i, .12 * i) for i in range(6)] + [(1.6, .75), (1.6, .9), (0, .9)]
    lathe('Corbel2', corb, 32, [M['sand_dark']], smooth=False, center=(mx, my, z))
    z += .9
    # open pavilion: 8 slender columns + cap
    for k in range(8):
        a = 2 * math.pi * k / 8
        lathe(f'PavCol{k}', [(0, 0), (.09, 0), (.09, 1.8), (0, 1.8)], 12, [M['titanium']], center=(mx + 1.15 * math.cos(a), my + 1.15 * math.sin(a), z))
    lathe('PavCore', [(0, 0), (.55, 0), (.55, 1.8), (0, 1.8)], 16, [M['window']], smooth=False, center=(mx, my, z))
    z += 1.8
    lathe('PavCap', [(0, 0), (1.45, 0), (1.45, .25), (1.2, .35), (0, .35)], 32, [M['titanium']], smooth=False, center=(mx, my, z))
    z += .35
    prof, Hm = pointed_dome_profile(1.1, 1.45, 24)
    lathe('MinDome', prof, 64, [M['gold']], flute=12, flute_amp=.03, flute_fade=lambda t: max(0, 1 - t * 1.3), center=(mx, my, z))
    finial('MinFinial', mx, my, z + Hm - .05, .75, M)

    # ---------------- courtyard riwaqs (side arcades)
    for side in (-1, 1):
        xin, xout = side * 13.2, side * 17.8
        x0, x1 = min(xin, xout), max(xin, xout)
        y0, y1 = -15.5, -4.6
        wall = box(f'RiwaqArc{side}', (xin - .45) if side > 0 else (xin - .45), (xin + .45), y0, y1, Z0, Z0 + 4.6, M['sand'])
        cuts = []
        n = 4; step = (y1 - y0) / n
        for i in range(n):
            y = y0 + step * (i + .5)
            cuts.append((arch_outline(2.3, 2.2, 1.15), Vector((xin + side * 1.0, y, Z0)), Vector((0, side, 0)), Vector((-side, 0, 0)), 2.0, 0, 0))
            cuts.append((arch_outline(2.75, 2.25, 1.15), Vector((xin - side * .45 - side * .001 + side * 0, y, Z0)), Vector((0, side, 0)), Vector((side * 1, 0, 0)) * -1, -.001, 0, 0))
        cuts = [c for c in cuts if c[4] > 0]
        for i in range(n):
            y = y0 + step * (i + .5)
            cuts.append((arch_outline(2.75, 2.25, 1.15), Vector((xin - side * .75, y, Z0)), Vector((0, side, 0)), Vector((side, 0, 0)), .42, 0, 0))
        boolean_cut(wall, [cutter_obj(f'RiwaqCut{side}', cuts, [M['sand']])]); bake(wall); add_bevel(wall, .02, 1)
        bk = box(f'RiwaqBack{side}', x1 - .7 if side > 0 else x0, x1 if side > 0 else x0 + .7, y0, y1, Z0, Z0 + 4.6, M['sand'])
        bk.data.materials.append(M['window'])
        xo = xout + side * .3
        bc = []
        for i in range(n):
            y = y0 + step * (i + .5)
            bc.append((arch_outline(2.1, 2.0, 1.15), Vector((xo, y, Z0 + .9)), Vector((0, -side, 0)), Vector((-side, 0, 0)), .5, 0, 0))
            bc.append((arch_outline(1.3, 1.6, 1.15), Vector((xo, y, Z0 + 1.1)), Vector((0, -side, 0)), Vector((-side, 0, 0)), .7, 1, 0))
        boolean_cut(bk, [cutter_obj(f'RBackCut{side}', bc, [M['sand'], M['window']])]); bake(bk)
        box(f'RiwaqFriezeOut{side}', xout - .05 if side > 0 else xout - .05, xout + .05, y0, y1, Z0 + 3.95, Z0 + 4.5, M['frieze'])
        box(f'RiwaqRoof{side}', x0 - .1, x1 + .1, y0 - .1, y1 + .1, Z0 + 4.6, Z0 + 4.95, M['sand_dark'], bevel=.03)
        box(f'RiwaqFrieze{side}', xin - .5, xin + .5, y0, y1, Z0 + 3.95, Z0 + 4.5, M['frieze'])
        en = box(f'RiwaqEnd{side}', x0, x1, y0 - .45, y0 + .45, Z0, Z0 + 4.6, M['sand'])
        boolean_cut(en, [cutter_obj(f'REndCut{side}', [(arch_outline(2.2, 2.1, 1.15), Vector(((x0 + x1) / 2, y0 - .8, Z0)), Vector((1, 0, 0)), Vector((0, 1, 0)), 1.6, 0, 0)], [M['sand']])]); bake(en)
        box(f'RiwaqFriezeEnd{side}', x0, x1, y0 - .5, y0 - .4, Z0 + 3.95, Z0 + 4.5, M['frieze'])
        box(f'RiwaqFloor{side}', x0, x1, y0, y1, Z0, Z0 + .05, M['sand_dark'])
        ml = ((xin, y0), (xin, y1)) if side < 0 else ((xin, y1), (xin, y0))
        merlon_row(f'RiwaqMerlons{side}', [ml], M, h=.5, w=.4, z=Z0 + 4.95)

    # ---------------- fountain
    fx, fy = 0.0, -12.5
    lathe('FountainBasin', [(0, 0), (2.9, 0), (2.9, .72), (2.6, .72), (2.6, .2), (0, .2)], 8, [M['sand_dark']], smooth=False, center=(fx, fy, Z0))
    lathe('FountainRim', [(2.55, 0), (3.0, 0), (3.0, .1), (2.55, .1)], 8, [M['gold']], smooth=False, cap=False, center=(fx, fy, Z0 + .72))
    lathe('FountainWater', [(0, 0), (2.62, 0), (2.62, .38), (0, .38)], 8, [M['water']], smooth=False, center=(fx, fy, Z0 + .2))
    lathe('FountainStem', [(0, 0), (.35, 0), (.28, .4), (.2, 1.1), (.6, 1.25), (.75, 1.38), (.7, 1.45), (.5, 1.42), (.16, 1.5), (.12, 1.9), (.2, 2.0), (.0, 2.15)],
          24, [M['sand']], center=(fx, fy, Z0 + .2))
    lathe('FountainBowlWater', [(0, 0), (.62, 0), (.62, .03), (0, .03)], 24, [M['water']], center=(fx, fy, Z0 + 1.6))

    # ---------------- lanterns under the portico arches
    lan_prof = [(0, 0), (.05, 0), (.05, .05), (.18, .12), (.2, .3), (.17, .5), (.1, .58), (.03, .62), (.03, .8), (0, .8)]
    for x in (-8.15, -4.95, 4.95, 8.15, 0):
        zt_l = Z0 + (3.3 + 1.3 if x else 4.6)
        ly = PY0 + .45 if x else PY0 - .35
        top = Z0 + (3.3 + 1.42 if x else 6.2)
        lathe(f'Lantern{x}', [(r * 1.4, h * 1.4) for r, h in lan_prof], 16, [M['lantern']], smooth=False, center=(x, ly, zt_l))
        lathe(f'LanternCap{x}', [(0, 0), (.26, 0), (.2, .13), (0, .18)], 16, [M['titanium']], center=(x, ly, zt_l + 1.12))
        box(f'LanternChain{x}', x - .012, x + .012, ly - .012, ly + .012, zt_l + 1.28, top, M['titanium'])
    # ---------------- palms: courtyard (in planters) and outside groves
    k = 0
    for (px, py) in ((-10.8, -7.6), (10.8, -7.6), (-15.5, -21.5), (15.5, -21.5)):
        box(f'Planter{k}', px - 1.1, px + 1.1, py - 1.1, py + 1.1, Z0, Z0 + .55, M['sand_dark'], bevel=.04)
        box(f'PlanterGold{k}', px - 1.13, px + 1.13, py - 1.13, py + 1.13, Z0 + .55, Z0 + .62, M['gold_brushed'])
        palm(f'Palm{k}', px, py, Z0 + .5, M, h=6.8 + (k % 2) * 1.0, bend=((1 if px > 0 else -1) * .5, -.3), seed=k); k += 1
    import city
    ci = city.build_city(M, lambda o: link(o, 'City'), seed=SEED)
    import streetlife
    streetlife.populate(M, ci, lambda o: link(o, 'Life'), nframes=NFRAMES)
    for (px, py, pz) in ci['palms']:
        palm(f'Palm{k}', px, py, pz, M, h=6 + (k * 7 % 5), bend=(math.sin(k) * .7, math.cos(k) * .7), seed=k); k += 1
    return dict(PY0=PY0, zt=zt, dome_top=zr + .3 + H)

# ---------------------------------------------------------------- lighting/camera
def world_and_sun(hour='golden', sun_el=14, sun_az=-50):
    sc = bpy.context.scene
    w = bpy.data.worlds.new('Sky'); sc.world = w; w.use_nodes = True
    N = w.node_tree.nodes; L = w.node_tree.links
    sky = N.new('ShaderNodeTexSky'); sky.sky_type = 'MULTIPLE_SCATTERING' if hasattr(sky, 'sky_type') else sky.sky_type
    for k, v in (('sun_disc', False), ('sun_elevation', math.radians(sun_el)), ('sun_rotation', math.radians(sun_az + 180)),
                 ('altitude', 200), ('air_density', 1.0), ('aerosol_density', 1.4), ('ozone_density', 1.0)):
        if hasattr(sky, k): setattr(sky, k, v)
    bg = N['Background']; bg.inputs['Strength'].default_value = .22
    L.new(sky.outputs['Color'], bg.inputs['Color'])
    sun = bpy.data.lights.new('Sun', 'SUN'); sun.energy = 5.0; sun.angle = math.radians(1.2)
    t = 1 - sun_el / 60
    sun.color = (1.0, .82 + .12 * (1 - t), .62 + .25 * (1 - t))
    so = bpy.data.objects.new('Sun', sun); sc.collection.objects.link(so)
    so.rotation_euler = (math.radians(90 - sun_el), 0, math.radians(sun_az))
    return so

def camera(loc, target, lens=32):
    sc = bpy.context.scene
    cd = bpy.data.cameras.new('Cam'); cd.lens = lens; cd.clip_end = 1500
    cam = bpy.data.objects.new('Cam', cd); sc.collection.objects.link(cam); sc.camera = cam
    cam.location = loc
    tr = bpy.data.objects.new('CamTarget', None); sc.collection.objects.link(tr); tr.location = target
    c = cam.constraints.new('TRACK_TO'); c.target = tr; c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'
    return cam, tr

DENOISE = True

def render_setup(res, samples, out):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'; sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = .02
    sc.cycles.max_bounces = 6; sc.cycles.glossy_bounces = 3; sc.cycles.transmission_bounces = 4
    sc.cycles.use_denoising = DENOISE
    if DENOISE:
        sc.cycles.denoiser = 'OPENIMAGEDENOISE'; sc.cycles.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
        sc.cycles.denoising_prefilter = 'ACCURATE'
        try: sc.cycles.denoising_quality = 'HIGH'
        except Exception: pass
    sc.cycles.sample_clamp_indirect = 6.0
    sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False
    sc.cycles.blur_glossy = 1.0
    w, h = map(int, res.split('x'))
    sc.render.resolution_x = w; sc.render.resolution_y = h; sc.render.resolution_percentage = 100
    sc.render.filepath = out
    sc.render.image_settings.file_format = 'PNG'
    try:
        sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        pass
    sc.view_settings.exposure = -.55

Y_IN = 2.4
SHOTS = {
    'in_hall':    dict(loc=(0, Y_IN + 1.0, 1.65), target=(0, 17.5, 3.4), lens=20, exp=-2.5),
    'in_halaqa':  dict(loc=(-2.9, 5.9, 1.25), target=(0.2, 9.2, .45), lens=28, exp=-2.5),
    'in_dome':    dict(loc=(0, 5.0, 1.6), target=(0, 10.2, 14), lens=14, exp=-2.5),
    'in_shelves': dict(loc=(-7.4, 3.6, 1.45), target=(-9.0, 11.5, .7), lens=24, exp=-2.5),
    'in_mushaf':  dict(loc=(2.0, 9.58, 1.15), target=(1.5, 9.1, .42), lens=40, exp=-2.5),
    'in_faces':   dict(loc=(.9, 11.9, 1.3), target=(-.25, 6.9, .55), lens=40, exp=-2.5),
    'in_mihrab':  dict(loc=(-2.2, 12.6, 1.5), target=(.6, 17.4, 2.4), lens=26, exp=-2.5),
    'hero':   dict(loc=(-22, -46, 6.0), target=(2.0, 0, 9.5), lens=32, el=10, az=35),
    'front':  dict(loc=(0, -52, 3.2), target=(0, 0, 8.5), lens=30, el=18, az=-30),
    'aerial': dict(loc=(-40, -52, 36), target=(0, -2, 4), lens=30, el=20, az=35),
    'city':   dict(loc=(-105, -150, 70), target=(0, -5, 4), lens=35, el=12, az=35),
    'street': dict(loc=(-29.5, -118, 1.7), target=(-22, 0, 11), lens=26, el=12, az=35),
    'city2':  dict(loc=(-68, -100, 42), target=(0, -2, 6), lens=35, el=12, az=35),
    'roofdbg': dict(loc=(-130, -175, 40), target=(-150, -152, 20), lens=35, el=30, az=35),
    'avenue': dict(loc=(3.2, -128, 1.75), target=(0, 0, 13), lens=30, el=12, az=35),
    'facade': dict(loc=(-2.5, -66, 1.7), target=(-14, -58, 4.0), lens=24, el=14, az=35),
    'block':  dict(loc=(-30, -96, 11), target=(-52, -66, 3), lens=28, el=16, az=35),
    'block2': dict(loc=(40, -92, 9), target=(58, -64, 3), lens=28, el=16, az=35),
    'cars':   dict(loc=(0, 0, 2), target=(0, 0, 1), lens=32, el=14, az=35),
    'lineup': dict(loc=(-2, -222, 3.2), target=(-1.6, -205, .9), lens=30, el=30, az=-60),
    'shops':  dict(loc=(0, 0, 2), target=(0, 0, 2), lens=26, el=16, az=35),
    'orbit':  dict(loc=(0, -50, 9), target=(0, 0, 8.5), lens=32, el=13, az=35),
    'dbg':    dict(loc=(0, -9, 2.0), target=(0, 2, 3.0), lens=24, el=12, az=35),
    'gate':   dict(loc=(-5.5, -17, 2.0), target=(0, -1, 5.8), lens=24, el=12, az=35),
}

def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    ap = argparse.ArgumentParser()
    ap.add_argument('--shot', default='hero'); ap.add_argument('--res', default='540x675')
    ap.add_argument('--samples', type=int, default=24); ap.add_argument('--out', default=os.path.join(HERE, 'out.png'))
    ap.add_argument('--save', default=''); ap.add_argument('--glb', default='')
    ap.add_argument('--turntable', type=int, default=0)
    ap.add_argument('--mood', default='day'); ap.add_argument('--seed', type=int, default=7)
    a = ap.parse_args(argv)
    global SEED; SEED = a.seed
    bpy.ops.wm.read_factory_settings(use_empty=True)
    M = materials()
    s = SHOTS[a.shot]
    if a.shot.startswith('in_'):
        import interior
        info = interior.build_interior(sys.modules[__name__], M)
        bpy.context.scene.frame_current = 1
        cam, tr = camera(s['loc'], s['target'], s['lens'])
        render_setup(a.res, a.samples, a.out)
        bpy.context.scene.view_settings.exposure = s.get('exp', 0.0)
        if a.save: bpy.ops.wm.save_as_mainfile(filepath=a.save)
        bpy.ops.render.render(write_still=True)
        print('DONE', info); return
    info = build(M)
    import city
    sc0 = bpy.context.scene; sc0.frame_current = 400
    if a.mood in ('dusk', 'night'):
        for nd in city.NIGHT_NODES: nd.outputs[0].default_value = 1.0
        el = 1.5 if a.mood == 'dusk' else -2.5
        sun = world_and_sun(sun_el=el, sun_az=s['az'] + 20)
        sun.data.energy = 1.2 if a.mood == 'dusk' else .08; sun.data.color = (1.0, .55, .32) if a.mood == 'dusk' else (.6, .7, 1.0)
        if a.mood == 'night':
            sun.rotation_euler = (math.radians(50), 0, math.radians(-30))
        bpy.data.worlds['Sky'].node_tree.nodes['Background'].inputs['Strength'].default_value = .5 if a.mood == 'dusk' else 1.0
        sc0 = bpy.context.scene
        ld = bpy.data.lights.new('StreetLight', 'POINT'); ld.energy = 320 if a.mood == 'night' else 220
        ld.color = (1.0, .78, .5); ld.shadow_soft_size = .35
        for i, (x, y, z) in enumerate(city.LAMP_POS):
            lo = bpy.data.objects.new(f'SL{i}', ld); lo.location = (x, y, z); sc0.collection.objects.link(lo)
        # floodlights on dome and minaret
        for i, (loc, tgt, e) in enumerate((((-9, -4, 9.0), (0, 10, 15), 9000), ((9, -4, 9.0), (0, 10, 15), 9000),
                                          ((0, 24, 9.0), (0, 10, 15), 6000), ((10.5, -3.0, 1.0), (13.8, .5, 22), 7000),
                                          ((17, 4, 1.0), (13.8, .5, 22), 5000), ((0, -22, 1.0), (0, -3, 7), 9000))):
            sd = bpy.data.lights.new(f'Flood{i}', 'SPOT'); sd.energy = e * (2.2 if a.mood == 'night' else 1.2)
            sd.spot_size = math.radians(42); sd.spot_blend = .6; sd.color = (1.0, .86, .62); sd.shadow_soft_size = .5
            so = bpy.data.objects.new(f'Flood{i}', sd); so.location = loc; sc0.collection.objects.link(so)
            dv = Vector(tgt) - Vector(loc); so.rotation_euler = dv.to_track_quat('-Z', 'Y').to_euler()
        for mn, st in (('Mashrabiya', 9.0), ('LanternGlass', 22.0)):
            for nd in bpy.data.materials[mn].node_tree.nodes:
                if nd.type == 'MATH' and nd.operation == 'MULTIPLY': nd.inputs[1].default_value = st
    else:
        world_and_sun(sun_el=s['el'], sun_az=s['az'])
    if a.shot == 'shops':
        import city as _c
        sx, sy, fx, fy = min(_c.SHOPS, key=lambda t: math.hypot(t[0] + 30, t[1] + 70))
        ux, uy = -fy, fx
        s = dict(s); s['loc'] = (sx + fx * 9 + ux * 9, sy + fy * 9 + uy * 9, 1.8); s['target'] = (sx - ux * 2, sy - uy * 2, 3.0)
        print('SHOP', sx, sy, fx, fy)
    if a.shot == 'cars':
        par = [o for o in bpy.data.objects if o.name.startswith('Parked')]
        dg = bpy.context.evaluated_depsgraph_get(); best = None
        for o in sorted(par, key=lambda o: math.hypot(o.location.x + 30, o.location.y + 70))[:12]:
            ox, oy = o.location.x, o.location.y; fx, fy = math.cos(o.rotation_euler.z), math.sin(o.rotation_euler.z)
            for sgn in (1, -1):
                loc = Vector((ox + fx * 6.5 - sgn * fy * 4.2, oy + fy * 6.5 + sgn * fx * 4.2, 1.45))
                src = Vector((ox + fx * 3.0, oy + fy * 3.0, 1.45)); d = loc - src
                hit = bpy.context.scene.ray_cast(dg, src, d.normalized(), distance=d.length + 1.0)[0]
                if not hit: best = (loc, (ox - fx * 1.5, oy - fy * 1.5, .7)); break
            if best: break
        s = dict(s); s['loc'] = tuple(best[0]); s['target'] = best[1]
    if a.shot == 'lineup':
        protos = [m for m in bpy.data.meshes if m.name.startswith('Car_')]
        cols = ['#f2f2f0', '#7d2a24', '#1c1d1f', '#2d3e52', '#c9cbcd', '#e2d2b4']
        for i, me in enumerate(protos):
            o = bpy.data.objects.new(f'Line{i}', me); o.location = (-14 + i * 6.2, -205, 0); o.rotation_euler = (0, 0, math.radians(90))
            import city as _c; c = _c.srgb(cols[i % len(cols)]); o['carcol'] = c; bpy.context.scene.collection.objects.link(o)
        g = bpy.data.objects.new('LineGround', bpy.data.meshes.new('lg')); bm = bmesh.new()
        bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=40); bm.to_mesh(g.data); bm.free()
        g.location = (0, -205, .01); g.data.materials.append(bpy.data.materials.get('Asphalt') or list(bpy.data.materials)[0])
        bpy.context.scene.collection.objects.link(g)
    cam, tr = camera(s['loc'], s['target'], s['lens'])
    render_setup(a.res, a.samples, a.out)
    if a.save: bpy.ops.wm.save_as_mainfile(filepath=a.save)
    if a.glb:
        bpy.ops.export_scene.gltf(filepath=a.glb, export_format='GLB', use_selection=False, export_apply=True)
    if a.turntable and a.shot == 'avenue':
        sc = bpy.context.scene; n = a.turntable
        sc.frame_start = 1; sc.frame_end = n
        bpy.context.preferences.edit.keyframe_new_interpolation_type = 'BEZIER'
        for f, (y, z, tz) in ((1, (-128, 1.75, 13)), (n, (-66, 2.4, 11))):
            cam.location = (3.2, y, z); cam.keyframe_insert('location', frame=f)
            tr.location = (0, 0, tz); tr.keyframe_insert('location', frame=f)
        sc.render.filepath = a.out
        bpy.ops.render.render(animation=True)
    elif a.turntable and a.shot == 'orbit':
        sc = bpy.context.scene; n = a.turntable
        sc.frame_start = 1; sc.frame_end = n
        tr.location = (0, 0, 7)
        for f in range(1, n + 1):
            t = (f - 1) / n
            ang = math.radians(-125) + math.radians(150) * t
            r = 92 - 30 * t
            cam.location = (r * math.cos(ang), -2 + r * math.sin(ang), 52 - 22 * t)
            cam.keyframe_insert('location', frame=f)
        sc.render.filepath = a.out
        bpy.ops.render.render(animation=True)
    elif a.turntable:
        sc = bpy.context.scene
        pivot = bpy.data.objects.new('Pivot', None); sc.collection.objects.link(pivot); pivot.location = (0, -2, 0)
        cam.parent = pivot; cam.constraints[0].target = tr
        sc.frame_start = 1; sc.frame_end = a.turntable
        pivot.rotation_euler = (0, 0, 0); pivot.keyframe_insert('rotation_euler', frame=1)
        pivot.rotation_euler = (0, 0, math.radians(-100)); pivot.keyframe_insert('rotation_euler', frame=a.turntable)
        for fc in (pivot.animation_data.action.fcurves if hasattr(pivot.animation_data.action, 'fcurves') else []):
            for kp in fc.keyframe_points: kp.interpolation = 'BEZIER'
        sc.render.filepath = a.out
        bpy.ops.render.render(animation=True)
    else:
        bpy.ops.render.render(write_still=True)
    print('DONE', info)

if __name__ == '__main__':
    main()
