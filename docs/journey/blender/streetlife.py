# Mushafi Journey - street life: Arabic shop signs, cars (parked + moving), pedestrians, birds.
import bpy, bmesh, math, random, os
from mathutils import Vector, Matrix
import city
from city import srgb

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = os.path.join(HERE, 'ui-arabic.ttf')

SHOP_NAMES = ['مخبز الحي', 'بقالة النور', 'مكتبة المصحف', 'عطارة الأمين', 'صيدلية الشفاء', 'مطعم البيت',
              'حلويات السمر', 'خيّاط الحي', 'مقهى الواحة', 'تمور الرحمة', 'مغسلة النقاء', 'حلاق الأناقة',
              'ساعات الزمن', 'ملابس السنابل', 'مكتبة الأطفال', 'عسل الجبل']
SIGN_STYLES = [('#232528', '#e7c47c'), ('#efe3cc', '#3a2f22'), ('#2c2a27', '#f3ead8'), ('#d9b98a', '#2e241a'), ('#f6f2ea', '#7a5a2a')]
ATLAS_COLS, ATLAS_ROWS, CW, CH = 2, 8, 1200, 200

def make_atlas(path):
    from PIL import Image, ImageDraw, ImageFont
    im = Image.new('RGB', (CW * ATLAS_COLS, CH * ATLAS_ROWS), (0, 0, 0)); d = ImageDraw.Draw(im)
    font = ImageFont.truetype(FONT, 118, layout_engine=ImageFont.Layout.RAQM)
    for i, name in enumerate(SHOP_NAMES):
        c, r = i % ATLAS_COLS, i // ATLAS_COLS
        bg, fg = SIGN_STYLES[i % len(SIGN_STYLES)]
        x0, y0 = c * CW, r * CH
        d.rectangle([x0, y0, x0 + CW - 1, y0 + CH - 1], fill=bg)
        d.rectangle([x0 + 14, y0 + 14, x0 + CW - 15, y0 + CH - 15], outline=fg, width=5)
        d.text((x0 + CW / 2, y0 + CH / 2 + 6), name, font=font, fill=fg, anchor='mm', direction='rtl', language='ar')
    im.save(path)

def sign_uv(i):
    c, r = i % ATLAS_COLS, i // ATLAS_COLS
    u0, u1 = c / ATLAS_COLS, (c + 1) / ATLAS_COLS
    v1 = 1 - r / ATLAS_ROWS; v0 = 1 - (r + 1) / ATLAS_ROWS
    return u0, u1, v0, v1

def sign_material(M):
    path = os.path.join(HERE, 'signs.png'); make_atlas(path)
    m = bpy.data.materials.new('ShopSigns'); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links; b = N['Principled BSDF']
    im = N.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(path)
    uv = N.new('ShaderNodeUVMap'); uv.uv_map = 'UVMap'; L.new(uv.outputs['UV'], im.inputs['Vector'])
    L.new(im.outputs['Color'], b.inputs['Base Color']); L.new(im.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Roughness'].default_value = .35
    ng = city._night_node(nt); mm = N.new('ShaderNodeMath'); mm.operation = 'MULTIPLY'; mm.inputs[1].default_value = 1.6
    L.new(ng.outputs[0], mm.inputs[0]); L.new(mm.outputs[0], b.inputs['Emission Strength'])
    M['csignt'] = m

# ---------------------------------------------------------------- materials
def mats(M):
    def basic(name, col, r=.6, mt=0.0, **kw):
        m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (*srgb(col), 1); b.inputs['Roughness'].default_value = r
        b.inputs['Metallic'].default_value = mt
        for k, v in kw.items(): b.inputs[k].default_value = v
        return m
    # car paint from the object's custom property 'carcol'
    m = bpy.data.materials.new('CarPaintObj'); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links; b = N['Principled BSDF']
    at = N.new('ShaderNodeAttribute'); at.attribute_type = 'OBJECT'; at.attribute_name = 'carcol'
    L.new(at.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .22; b.inputs['Metallic'].default_value = .5; b.inputs['Coat Weight'].default_value = 1.0
    M['paint'] = m
    for key, col, st in (('headl', '#fff3dc', 14.0), ('taill', '#ff2a1a', 6.0)):
        m = basic('Car_' + key, '#d8d8d8' if key == 'headl' else '#6a1410', .1)
        nt = m.node_tree; N = nt.nodes; L = nt.links; b = N['Principled BSDF']
        b.inputs['Emission Color'].default_value = (*srgb(col), 1)
        ng = city._night_node(nt); mm = N.new('ShaderNodeMath'); mm.operation = 'MULTIPLY'; mm.inputs[1].default_value = st
        L.new(ng.outputs[0], mm.inputs[0]); L.new(mm.outputs[0], b.inputs['Emission Strength'])
        M[key] = m
    M['glass'] = basic('CarGlass2', '#1a1e23', .04, .3)
    M['tyre'] = basic('Tyre2', '#121212', .85)
    M['rim'] = basic('Rim', '#b9bcc0', .3, 1.0)
    M['thobe'] = basic('Thobe', '#f5f3ee', .85, **{'Sheen Weight': .3})
    M['abaya'] = basic('Abaya', '#121212', .7, **{'Sheen Weight': .5})
    M['skin'] = basic('Skin', '#c49a76', .55, **{'Subsurface Weight': .15})
    M['agal'] = basic('Agal', '#0e0e0e', .6)
    M['bird'] = basic('Bird', '#8d8f93', .7)
    M['bench'] = basic('BenchWood', '#7a5434', .6)
    # red-white checked shemagh
    m = bpy.data.materials.new('Shemagh'); m.use_nodes = True
    nt = m.node_tree; N = nt.nodes; L = nt.links; b = N['Principled BSDF']
    ck = N.new('ShaderNodeTexChecker'); ck.inputs['Scale'].default_value = 60
    ck.inputs['Color1'].default_value = (*srgb('#b3201c'), 1); ck.inputs['Color2'].default_value = (*srgb('#f3efe8'), 1)
    L.new(ck.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .85
    M['shemagh'] = m
    M['ghutra'] = basic('Ghutra', '#fbfaf6', .85)

# ---------------------------------------------------------------- mesh helpers
def bm_prism_xz(bm, pts, y0, y1, mi=0):
    f = [bm.verts.new((x, y0, z)) for x, z in pts]; b = [bm.verts.new((x, y1, z)) for x, z in pts]
    n = len(pts)
    faces = [bm.faces.new(f), bm.faces.new(list(reversed(b)))]
    for i in range(n):
        j = (i + 1) % n; faces.append(bm.faces.new([f[i], b[i], b[j], f[j]]))
    for fc in faces: fc.material_index = mi

def bm_wheel(bm, x, y, z, r, w, mi_t, mi_r, seg=14):
    for (y0, y1, rr, mi) in ((y - w / 2, y + w / 2, r, mi_t), ((y + w / 2 + .005) if y > 0 else (y - w / 2 - .02), (y + w / 2 + .02) if y > 0 else (y - w / 2 - .005), r * .6, mi_r)):
        a = [bm.verts.new((x + rr * math.cos(2 * math.pi * k / seg), y0, z + rr * math.sin(2 * math.pi * k / seg))) for k in range(seg)]
        c = [bm.verts.new((x + rr * math.cos(2 * math.pi * k / seg), y1, z + rr * math.sin(2 * math.pi * k / seg))) for k in range(seg)]
        fs = [bm.faces.new(a), bm.faces.new(list(reversed(c)))] + [bm.faces.new([a[k], c[k], c[(k + 1) % seg], a[(k + 1) % seg]]) for k in range(seg)]
        for fc in fs: fc.material_index = mi

def bm_box(bm, x0, x1, y0, y1, z0, z1, mi):
    v = [bm.verts.new(p) for p in [(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)]]
    for f in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
        bm.faces.new([v[i] for i in f]).material_index = mi

def bm_lathe(bm, prof, seg, mi, cx=0, cy=0, sx=1.0, sy=1.0):
    rings = []
    for r, z in prof:
        rings.append([bm.verts.new((cx + r * sx * math.cos(2 * math.pi * k / seg), cy + r * sy * math.sin(2 * math.pi * k / seg), z)) for k in range(seg)])
    for i in range(len(rings) - 1):
        for k in range(seg):
            bm.faces.new([rings[i][k], rings[i][(k + 1) % seg], rings[i + 1][(k + 1) % seg], rings[i + 1][k]]).material_index = mi
    if prof[-1][0] > 1e-4: bm.faces.new(rings[-1]).material_index = mi

def mesh(name, bm, matlist, smooth=False):
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in matlist: me.materials.append(m)
    if smooth: me.shade_smooth()
    return me

# ---------------------------------------------------------------- car prototypes (length along +x)
def car_protos(M):
    ml = [M['paint'], M['glass'], M['tyre'], M['rim'], M['headl'], M['taill']]
    protos = []
    for kind in ('sedan', 'suv', 'pickup', 'sedan'):
        bm = bmesh.new()
        if kind == 'sedan':
            L2, W, belt, roof = 2.3, .88, .95, 1.44
            bm_prism_xz(bm, [(-L2, .32), (L2, .32), (L2 + .05, .72), (L2 - .35, .92), (-L2 + .1, belt), (-L2, .8)], -W, W, 0)
            bm_prism_xz(bm, [(.95, belt - .02), (.4, roof - .04), (-1.0, roof - .02), (-1.7, belt - .02)], -W + .08, W - .08, 1)
            bm_prism_xz(bm, [(.42, roof - .06), (-1.0, roof - .04), (-1.0, roof + .02), (.42, roof)], -W + .1, W - .1, 0)
            wx = 1.45
        elif kind == 'suv':
            L2, W, belt, roof = 2.45, .95, 1.1, 1.82
            bm_prism_xz(bm, [(-L2, .4), (L2, .4), (L2 + .05, .9), (L2 - .5, 1.08), (-L2 + .05, belt), (-L2, .95)], -W, W, 0)
            bm_prism_xz(bm, [(1.9, belt - .02), (1.25, roof - .06), (-2.3, roof - .04), (-2.35, belt - .02)], -W + .06, W - .06, 1)
            bm_prism_xz(bm, [(1.25, roof - .08), (-2.3, roof - .06), (-2.3, roof + .02), (1.25, roof)], -W + .08, W - .08, 0)
            wx = 1.6
        else:  # pickup
            L2, W, belt, roof = 2.55, .92, 1.05, 1.78
            bm_prism_xz(bm, [(-L2, .42), (L2, .42), (L2 + .05, .9), (L2 - .45, 1.05), (-L2, belt)], -W, W, 0)
            bm_prism_xz(bm, [(1.95, belt - .02), (1.35, roof - .06), (.05, roof - .04), (-.05, belt - .02)], -W + .06, W - .06, 1)
            bm_prism_xz(bm, [(1.35, roof - .08), (.05, roof - .06), (.05, roof + .02), (1.35, roof)], -W + .08, W - .08, 0)
            bm_box(bm, -L2, -.1, -W, -W + .08, belt, belt + .35, 0); bm_box(bm, -L2, -.1, W - .08, W, belt, belt + .35, 0)
            bm_box(bm, -L2, -L2 + .08, -W, W, belt, belt + .35, 0)
            wx = 1.7
        r = .34 if kind == 'sedan' else .4
        for sx in (-1, 1):
            for sy in (-1, 1):
                bm_wheel(bm, sx * wx, sy * (W - .05), r, r, .24, 2, 3)
        for sy in (-1, 1):
            bm_box(bm, L2 - .02, L2 + .07, sy * .52 - .14, sy * .52 + .14, .62, .76, 4)
            bm_box(bm, -L2 - .06, -L2 + .02, sy * .6 - .15, sy * .6 + .15, .68 if kind == 'sedan' else .85, .82 if kind == 'sedan' else 1.0, 5)
        protos.append(mesh('Car_' + kind, bm, ml))
    return protos

CAR_COLS = ['#f2f2f0', '#f2f2f0', '#f2f2f0', '#c9cbcd', '#9a9da1', '#1c1d1f', '#e2d2b4', '#7d2a24', '#2d3e52', '#b8a27a', '#5b6066']

def place_car(protos, rnd, link, x, y, rot, name):
    o = bpy.data.objects.new(name, rnd.choice(protos))
    o.location = (x, y, 0); o.rotation_euler = (0, 0, rot)
    c = srgb(rnd.choice(CAR_COLS)); o['carcol'] = (c[0], c[1], c[2])
    link(o); return o

# ---------------------------------------------------------------- people
def people_protos(M):
    ml = [M['thobe'], M['skin'], M['ghutra'], M['shemagh'], M['agal'], M['abaya']]
    P = []
    for kind in ('man_w', 'man_r', 'woman', 'man_w'):
        bm = bmesh.new()
        if kind.startswith('man'):
            bm_lathe(bm, [(.02, 0), (.2, 0), (.21, .1), (.18, .8), (.2, 1.2), (.21, 1.36), (.15, 1.44), (.06, 1.5), (.05, 1.55)], 12, 0, sy=.75)
            for sd in (-1, 1):  # arms
                bm_lathe(bm, [(.0, .82), (.055, .84), (.06, 1.33), (.0, 1.38)], 6, 0, cy=sd * .2, sx=1, sy=1)
            bm_lathe(bm, [(0, 1.5), (.085, 1.53), (.105, 1.62), (.1, 1.71), (.0, 1.77)], 10, 1)
            gm = 3 if kind == 'man_r' else 2
            bm_lathe(bm, [(.13, 1.36), (.15, 1.5), (.125, 1.66), (.12, 1.74), (.06, 1.8), (0, 1.81)], 12, gm, cx=-.05, sy=.95)
            bm_lathe(bm, [(.118, 1.7), (.125, 1.71), (.125, 1.74), (.118, 1.75)], 12, 4, cx=-.05)
            for v in bm.verts:  # open the face of the headdress
                pass
        else:
            bm_lathe(bm, [(.02, 0), (.27, 0), (.25, .3), (.2, .9), (.2, 1.25), (.2, 1.36), (.13, 1.45), (.06, 1.5)], 12, 5, sy=.78)
            for sd in (-1, 1):
                bm_lathe(bm, [(.0, .8), (.07, .82), (.07, 1.32), (.0, 1.37)], 6, 5, cy=sd * .21)
            bm_lathe(bm, [(0, 1.48), (.1, 1.52), (.125, 1.62), (.115, 1.72), (.05, 1.79), (0, 1.8)], 10, 5)
            bm_lathe(bm, [(0, 1.56), (.05, 1.58), (.055, 1.66), (0, 1.69)], 8, 1, cx=.085, sx=.35)
        P.append(mesh('Person_' + kind, bm, ml, smooth=True))
    # face patch for men (skin disc in front of the headdress opening)
    return P

def place_person(protos, rnd, link, x, y, rot, name, scale=1.0):
    o = bpy.data.objects.new(name, rnd.choice(protos))
    o.location = (x, y, .17); o.rotation_euler = (0, 0, rot); o.scale = (scale,) * 3
    link(o); return o

# ---------------------------------------------------------------- birds
def bird_proto(M):
    bm = bmesh.new()
    v = [bm.verts.new(p) for p in [(.18, 0, 0), (-.12, 0, 0), (0, .32, .08), (0, -.32, .08), (-.2, 0, .02)]]
    bm.faces.new([v[0], v[2], v[1]]); bm.faces.new([v[0], v[1], v[3]]); bm.faces.new([v[1], v[4], v[0]])
    return mesh('Bird', bm, [M['bird']])

# ---------------------------------------------------------------- populate
def populate(M, ci, link, nframes=160, seed=11):
    rnd = random.Random(seed)
    mats(M)
    cars = car_protos(M); ppl = people_protos(M)
    k = 0
    for (x, y, rot) in ci['parked']:
        place_car(cars, rnd, link, x, y, rot + (math.pi if rnd.random() < .5 else 0), f'Parked{k}'); k += 1
    # moving traffic along lanes
    prefs = bpy.context.preferences.edit; prefs.keyframe_new_interpolation_type = 'LINEAR'
    X0, X1, Y0, Y1 = ci['bounds']; spd = .55
    moving = 0
    for x in ci['xs']:
        for lane in (-1, 1):
            for j in range(3):
                y0 = rnd.uniform(Y0, Y1); d = lane
                o = place_car(cars, rnd, link, x + lane * 2.4, y0, math.pi / 2 if d > 0 else -math.pi / 2, f'Move{moving}'); moving += 1
                o.keyframe_insert('location', frame=1)
                o.location.y = y0 + d * spd * nframes; o.keyframe_insert('location', frame=nframes)
    for y in ci['ys']:
        for lane in (-1, 1):
            for j in range(3):
                x0 = rnd.uniform(X0, X1); d = -lane
                o = place_car(cars, rnd, link, x0, y + lane * 2.4, 0 if d > 0 else math.pi, f'Move{moving}'); moving += 1
                o.keyframe_insert('location', frame=1)
                o.location.x = x0 + d * spd * nframes; o.keyframe_insert('location', frame=nframes)
    for (a0, a1) in ci['avenue']:
        for lane in (-1, 1):
            for j in range(2):
                y0 = rnd.uniform(a0, a1); d = lane
                o = place_car(cars, rnd, link, lane * 3.6, y0, math.pi / 2 if d > 0 else -math.pi / 2, f'Move{moving}'); moving += 1
                o.keyframe_insert('location', frame=1)
                o.location.y = y0 + d * spd * .6 * nframes; o.keyframe_insert('location', frame=nframes)
    # pedestrians: sidewalks (some walking) and worshippers heading to the mosque
    n = 0
    for (x, y, ux, uy, busy) in ci['sidewalks']:
        if rnd.random() > (.75 if busy else .3): continue
        for g in range(rnd.randint(1, 3 if busy else 2)):
            px = x + ux * rnd.uniform(-3, 3); py = y + uy * rnd.uniform(-3, 3)
            walk = rnd.random() < .6
            d = 1 if rnd.random() < .5 else -1
            rot = math.atan2(uy * d, ux * d) if walk else rnd.uniform(0, 2 * math.pi)
            o = place_person(ppl, rnd, link, px, py, rot - math.pi / 2 + math.pi / 2, f'P{n}', scale=rnd.choice([1, 1, 1, .97, 1.04, .7])); n += 1
            if walk:
                o.keyframe_insert('location', frame=1)
                o.location.x += ux * d * .065 * nframes; o.location.y += uy * d * .065 * nframes
                o.keyframe_insert('location', frame=nframes)
    for i in range(46):  # courtyard / plaza
        ang = rnd.uniform(0, 2 * math.pi); r = rnd.uniform(4, 22)
        px, py = r * math.cos(ang) * .7, -14 + r * math.sin(ang) * .9
        if abs(px) < 3.2 and -15 < py < -10: continue
        z = .6 if (abs(px) < 18.7 and -26.7 < py < 22.7) else .17
        o = place_person(ppl, rnd, link, px, py, 0, f'W{i}', scale=rnd.choice([1, 1, .7]))
        o.location.z = z
        tgt = Vector((0, -3.5, z)); dv = tgt - o.location
        o.rotation_euler = (0, 0, math.atan2(dv.y, dv.x))
        o.keyframe_insert('location', frame=1)
        o.location += dv.normalized() * min(dv.length - 1.5, .05 * nframes); o.keyframe_insert('location', frame=nframes)
    # pigeons circling the minaret and dome
    bp = bird_proto(M)
    for i in range(36):
        o = bpy.data.objects.new(f'Bird{i}', bp); link(o)
        cx, cy = (13.8, .5) if i % 2 else (0, 8)
        R = rnd.uniform(7, 18); h = rnd.uniform(18, 32); ph = rnd.uniform(0, 2 * math.pi); w = rnd.uniform(.025, .04) * (1 if i % 3 else -1)
        for f in range(1, nframes + 1, 4):
            a = ph + w * f
            o.location = (cx + R * math.cos(a), cy + R * math.sin(a), h + math.sin(f * .07 + ph) * 1.5)
            o.rotation_euler = (0, 0, a + (math.pi / 2 if w > 0 else -math.pi / 2))
            o.scale = (1.2, 1.2, 1.2 if (f // 4) % 2 else -0.6)
            o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_euler', frame=f); o.keyframe_insert('scale', frame=f)
    return dict(cars=moving + k, people=n + 46)
