# Mushafi Journey - stylised cartoon characters (seated students and their teacher).
# Bodies are built from metaballs (soft, rounded forms) and converted to meshes; the head is an
# egg-shaped mesh with big eyes, brows, nose, smile, ears and cheeks. Each character is one mesh
# with several materials, so it can be instanced many times. Characters face +y.
import bpy, bmesh, math
from mathutils import Vector, Matrix, Quaternion

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92) if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)

def _mat(name, col, rough=.5, **kw):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*srgb(col), 1); b.inputs['Roughness'].default_value = rough
    for k, v in kw.items():
        b.inputs[k].default_value = v
    return m

def materials():
    C = {}
    for i, c in enumerate(['#f0c3a0', '#dba67e', '#c08a62', '#9b6a48']):
        C[f'skin{i}'] = _mat(f'ToonSkin{i}', c, .48, **{'Subsurface Weight': .25, 'Subsurface Radius': (1.0, .45, .3), 'Coat Weight': .08})
    C['thobe'] = _mat('ToonThobe', '#f7f5ef', .7, **{'Sheen Weight': .35})
    C['ghutra'] = _mat('ToonGhutra', '#fdfcf8', .75, **{'Sheen Weight': .3})
    C['agal'] = _mat('ToonAgal', '#151515', .55)
    C['bisht'] = _mat('ToonBisht', '#2e2118', .55, **{'Sheen Weight': .15})
    C['trim'] = _mat('ToonGoldTrim', '#e7bf6e', .3, **{'Metallic': 1.0})
    C['hair'] = _mat('ToonHair', '#2b211b', .55)
    C['eyew'] = _mat('ToonEyeWhite', '#fbfaf7', .15, **{'Coat Weight': .6})
    C['iris'] = _mat('ToonIris', '#4a2c18', .2, **{'Coat Weight': .8})
    C['pupil'] = _mat('ToonPupil', '#0d0a08', .15, **{'Coat Weight': .8})
    C['spec'] = _mat('ToonSpec', '#ffffff', .1, **{'Emission Color': (1, 1, 1, 1), 'Emission Strength': 3.0})
    C['mouth'] = _mat('ToonMouth', '#7a3229', .5)
    C['blush'] = _mat('ToonBlush', '#ec9a87', .6)
    C['brow'] = _mat('ToonBrow', '#2b211b', .7)
    m = bpy.data.materials.get('ToonShemagh')
    if not m:
        m = bpy.data.materials.new('ToonShemagh'); m.use_nodes = True; nt = m.node_tree
        ck = nt.nodes.new('ShaderNodeTexChecker'); ck.inputs['Scale'].default_value = 95
        ck.inputs['Color1'].default_value = (*srgb('#c22a24'), 1); ck.inputs['Color2'].default_value = (*srgb('#f7f2ea'), 1)
        tc = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Object'], ck.inputs['Vector'])
        b = nt.nodes['Principled BSDF']; nt.links.new(ck.outputs['Color'], b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = .75; b.inputs['Sheen Weight'].default_value = .3
    C['shemagh'] = m
    return C

# ---------------------------------------------------------------- mesh assembly
class Parts:
    """collects (mesh, material) parts and joins them into one mesh"""
    def __init__(self):
        self.bm = bmesh.new(); self.mats = []
    def mi(self, m):
        if m not in self.mats: self.mats.append(m)
        return self.mats.index(m)
    def add_mesh(self, me, m, smooth=True):
        k = self.mi(m); tmp = bmesh.new(); tmp.from_mesh(me)
        for f in tmp.faces: f.material_index = k; f.smooth = smooth
        tmp.to_mesh(me); self.bm.from_mesh(me); tmp.free(); bpy.data.meshes.remove(me)
    def add_bm(self, bm, m, smooth=True):
        me = bpy.data.meshes.new('tmp'); bm.to_mesh(me); bm.free(); self.add_mesh(me, m, smooth)
    def finish(self, name):
        me = bpy.data.meshes.new(name); self.bm.to_mesh(me); self.bm.free()
        for m in self.mats: me.materials.append(m)
        return me

_mb_count = [0]
def metaball(elems, res=.011, thresh=.6):
    """elems: list of ('ball', c, r) | ('caps', p0, p1, r) | ('ell', c, r, (sx,sy,sz), quat)"""
    _mb_count[0] += 1
    mb = bpy.data.metaballs.new(f'MBall{_mb_count[0]}'); mb.resolution = res; mb.render_resolution = res; mb.threshold = thresh
    for e in elems:
        if e[0] == 'ball':
            el = mb.elements.new(type='BALL'); el.co = e[1]; el.radius = e[2]
        elif e[0] == 'caps':
            p0, p1 = Vector(e[1]), Vector(e[2]); d = p1 - p0
            el = mb.elements.new(type='CAPSULE'); el.co = (p0 + p1) / 2; el.radius = e[3]
            el.size_x = d.length / 2; el.rotation = d.to_track_quat('X', 'Z')
        else:
            el = mb.elements.new(type='ELLIPSOID'); el.co = e[1]; el.radius = e[2]
            el.size_x, el.size_y, el.size_z = e[3]
            if len(e) > 4: el.rotation = e[4]
    o = bpy.data.objects.new(f'MBallO{_mb_count[0]}', mb); bpy.context.scene.collection.objects.link(o)
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
    bpy.data.objects.remove(o); bpy.data.metaballs.remove(mb)
    return me

def sphere_bm(c, r, scale=(1, 1, 1), seg=24, rings=14, rot=None):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1.0)
    M = Matrix.Translation(c) @ (rot.to_matrix().to_4x4() if rot else Matrix.Identity(4)) @ Matrix.Diagonal((r * scale[0], r * scale[1], r * scale[2], 1))
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    return bm

def tube_bm(pts, r, seg=10, taper=None):
    bm = bmesh.new(); rings = []
    for i, p in enumerate(pts):
        p = Vector(p)
        d = (Vector(pts[min(i + 1, len(pts) - 1)]) - Vector(pts[max(i - 1, 0)])).normalized()
        q = d.to_track_quat('Z', 'Y'); rr = r * (taper(i / (len(pts) - 1)) if taper else 1)
        rings.append([bm.verts.new(p + q @ Vector((rr * math.cos(2 * math.pi * k / seg), rr * math.sin(2 * math.pi * k / seg), 0))) for k in range(seg)])
    for i in range(len(rings) - 1):
        for k in range(seg):
            bm.faces.new([rings[i][k], rings[i][(k + 1) % seg], rings[i + 1][(k + 1) % seg], rings[i + 1][k]])
    bm.faces.new(list(reversed(rings[0]))); bm.faces.new(rings[-1])
    return bm

# ---------------------------------------------------------------- the head
class Head:
    """egg head: centre c, half sizes (a, b, h); face looks along +y, tilted down by `tilt`"""
    def __init__(self, c, a, b, h, tilt=0.0):
        self.c = Vector(c); self.a, self.b, self.h = a, b, h
        self.R = Quaternion((1, 0, 0), -tilt)
    def surf(self, d, out=0.0):
        """point on the (untilted) ellipsoid in local direction d, pushed out by `out`, then tilted"""
        d = Vector(d).normalized()
        s = 1 / math.sqrt((d.x / self.a) ** 2 + (d.y / self.b) ** 2 + (d.z / self.h) ** 2)
        p = d * s
        n = Vector((p.x / self.a ** 2, p.y / self.b ** 2, p.z / self.h ** 2)).normalized()
        return self.c + self.R @ (p + n * out), (self.R @ n).normalized()

def build_head(P, C, c, size, skin, tilt=.22, adult=False, headwear='kufi', beard=False, seed=0):
    a, b, h = size * .96, size * .9, size
    H = Head(c, a, b, h, tilt)
    # skull + soft chubby cheeks/jaw (metaball keeps it smooth), ears
    jaw = .62 if not adult else .7
    elems = [('ell', H.c, size, (a / size, b / size, h / size), H.R)]
    for sx in (-1, 1):
        cp, _ = H.surf((sx * .55, .75, -.45), -size * .35)
        elems.append(('ball', cp, size * .5))
    jp, _ = H.surf((0, .5, -1), -size * .45); elems.append(('ball', jp, size * jaw))
    me = metaball(elems, res=size * .06); P.add_mesh(me, C[skin])
    for sx in (-1, 1):
        if headwear == 'kufi':
            ep, en = H.surf((sx, -.05, -.05), -.006)
            bm = sphere_bm(ep, size * .24, (.45, .8, 1.0), 16, 10, rot=H.R); P.add_bm(bm, C[skin])
        # rosy cheeks
        cp, cn = H.surf((sx * .62, 1, -.3), -size * .02)
        bm = sphere_bm(cp, size * .13, (1, 1, .3), 14, 8, rot=cn.to_track_quat('Z', 'Y')); P.add_bm(bm, C['blush'])
    # nose
    np_, nn = H.surf((0, 1, -.22), .0); bm = sphere_bm(np_, size * .13, (1.0, .9, .85), 16, 10); P.add_bm(bm, C[skin])
    # eyes: big glossy whites, irises looking a little down, pupils, two highlights
    ex = .36 if not adult else .34; es = size * (.25 if not adult else .2)
    for sx in (-1, 1):
        p, n = H.surf((sx * ex, 1, .06), -es * .72)
        q = n.to_track_quat('Z', 'Y')
        P.add_bm(sphere_bm(p, es, (.86, .86 * (1.15 if not adult else 1.0), .62), 24, 14, rot=q), C['eyew'])
        look = (H.R @ Quaternion((1, 0, 0), -.25)) @ Vector((0, 0, 1)) if False else None
        ip = p + n * es * .52 + (H.R @ Vector((0, 0, -1))) * es * .22 + (H.R @ Vector((-sx, 0, 0))) * es * .05
        P.add_bm(sphere_bm(ip, es * .56, (1, 1, .32), 20, 10, rot=q), C['iris'])
        P.add_bm(sphere_bm(ip + n * es * .07, es * .3, (1, 1, .3), 16, 8, rot=q), C['pupil'])
        hp = ip + n * es * .16 + (H.R @ Vector((sx * -.1 - .25, 0, .35))) * es
        P.add_bm(sphere_bm(hp, es * .13, (1, 1, .5), 10, 6, rot=q), C['spec'])
        P.add_bm(sphere_bm(ip + n * es * .14 + (H.R @ Vector((.2, 0, -.25))) * es, es * .06, (1, 1, .5), 8, 6, rot=q), C['spec'])
        # brow: a soft arc above the eye
        pts = []
        for k in range(7):
            t = k / 6
            bp, _ = H.surf((sx * (ex - .18 + .36 * t), 1, .36 + .07 * math.sin(math.pi * t) + (.03 * (1 - t) if adult else 0)), .006)
            pts.append(bp)
        P.add_bm(tube_bm(pts, size * (.028 if not adult else .035), 8, taper=lambda t: .55 + .45 * math.sin(math.pi * t)), C['brow'])
    # smile
    pts = []
    for k in range(9):
        t = k / 8; u = (t - .5) * 2
        mp, _ = H.surf((u * .2, 1, -.48 - .06 * (1 - u * u)), .003)
        pts.append(mp)
    P.add_bm(tube_bm(pts, size * .022, 8, taper=lambda t: .5 + .5 * math.sin(math.pi * t)), C['mouth'])
    if beard:  # short rounded beard around the chin and jaw, a thin moustache
        # many overlapping soft balls along the jaw (from one sideburn to the other) merge into one rounded beard
        el = []
        for k in range(17):
            ang = math.radians(8 + 164 * k / 16)
            d = Vector((math.cos(ang), math.sin(ang) * .85, -.25 - .68 * math.sin(ang) ** .8))
            bp, _ = H.surf(d, -size * .1)
            el.append(('ball', bp, size * (.2 + .1 * math.sin(ang))))
        cp, _ = H.surf((0, .55, -1), -size * .04); el.append(('ball', cp, size * .27))
        bm = bmesh.new(); me = metaball(el, res=size * .04); bm.from_mesh(me); bpy.data.meshes.remove(me)
        P.add_bm(bm, C['hair'])
        mpts = [H.surf((u * .2, 1, -.36 + .02 * (1 - abs(u))), .004)[0] for u in (-1, -.5, 0, .5, 1)]
        P.add_bm(tube_bm(mpts, size * .03, 8, taper=lambda t: .4 + .6 * math.sin(math.pi * t)), C['hair'])
    # headwear
    top, _ = H.surf((0, 0, 1))
    if headwear == 'kufi':
        bm = sphere_bm(H.c + H.R @ Vector((0, -size * .06, size * .42)), 1.0, (a * .98, b * 1.0, h * .62), 32, 16, rot=H.R)
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=H.c + H.R @ Vector((0, 0, size * .42)), plane_no=H.R @ Vector((0, .2, -1)).normalized(), clear_outer=True)
        P.add_bm(bm, C['ghutra'])
        # the rim
        rim = [H.c + H.R @ Vector((a * .98 * math.cos(t), -size * .06 + b * 1.0 * math.sin(t), size * .42 + .2 * (b * math.sin(t) - size * .06))) for t in [2 * math.pi * k / 40 for k in range(41)]]
        P.add_bm(tube_bm(rim, size * .045, 8), C['ghutra'])
        # a little hair at the sides and back below the cap
        bm = sphere_bm(H.c + H.R @ Vector((0, -size * .08, size * .14)), 1.0, (a * 1.02, b * .97, h * .8), 28, 14, rot=H.R)
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=H.c + H.R @ Vector((0, size * .25, 0)), plane_no=H.R @ Vector((0, 1, 0)), clear_outer=True)
        P.add_bm(bm, C['hair'])
    else:
        cloth = C['shemagh'] if headwear == 'shemagh' else C['ghutra']
        # cap: covers crown and forehead down to just above the brows
        bm = sphere_bm(H.c + H.R @ Vector((0, -size * .02, size * .12)), 1.0, (a * 1.1, b * 1.12, h * .98), 36, 18, rot=H.R)
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=H.c + H.R @ Vector((0, 0, size * .28)), plane_no=H.R @ Vector((0, .35, -1)).normalized(), clear_outer=True)
        P.add_bm(bm, cloth)
        # drape: from the temples around the back of the head, falling onto the shoulders
        bm = bmesh.new(); rows = []
        nphi, nv = 40, 12
        for i in range(nphi + 1):
            phi = math.radians(58 + (360 - 116) * i / nphi)
            row = []
            for j in range(nv + 1):
                t = j / nv
                d = Vector((math.sin(phi), math.cos(phi), .55 - 1.1 * min(t, .5) / .5 * .5))
                p0, n0 = H.surf(Vector((math.sin(phi), math.cos(phi), .5)), size * .1)
                hang = H.c + H.R @ Vector((0, 0, 0))
                ring_r = Vector((math.sin(phi) * a * 1.16, math.cos(phi) * b * 1.12, 0))
                back = (1 - math.cos(phi)) / 2                     # 0 at the face, 1 at the middle of the back
                z = size * .5 - size * (1.15 + .75 * back ** 1.5) * t
                flare = 1 + (.25 + .2 * back) * max(0, t - .45) ** 1.2
                p = H.c + H.R @ Vector((ring_r.x * flare, ring_r.y * flare - (size * .12 * t if math.cos(phi) > .2 else 0), z))
                row.append(bm.verts.new(p))
            rows.append(row)
        for i in range(nphi):
            for j in range(nv):
                bm.faces.new([rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]])
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=size * .03)
        P.add_bm(bm, cloth)
        # agal: two black rings sitting on the cap
        for dz in (0.0, size * .085):
            ring = []
            for k in range(49):
                t = 2 * math.pi * k / 48
                ring.append(H.c + H.R @ Vector((math.sin(t) * a * 1.08, -size * .02 + math.cos(t) * b * 1.1, size * .5 + dz + size * .12 * math.cos(t))))
            P.add_bm(tube_bm(ring, size * .045, 8), C['agal'])
    return H

# ---------------------------------------------------------------- bodies
def seated_body(P, C, s, skin, teacher=False, pose='read'):
    """s: overall scale. hips at origin height ~0.15*s. returns neck top point"""
    S = lambda x, y, z: Vector((x * s, y * s, z * s))
    cloth = C['thobe']
    el = [('ell', S(0, .1, .11), .3 * s, (1.0, .72, .38)),                        # lap
          ('caps', S(-.1, -.02, .12), S(-.3, .2, .11), .1 * s), ('caps', S(.1, -.02, .12), S(.3, .2, .11), .1 * s),   # thighs
          ('caps', S(-.3, .21, .1), S(.1, .27, .08), .085 * s), ('caps', S(.3, .21, .1), S(-.1, .27, .08), .085 * s),  # shins crossing
          ('ell', S(0, -.01, .3), .21 * s, (.95, .75, 1.15)),                     # belly / torso
          ('ell', S(0, .0, .18), .24 * s, (1.0, .78, .6)),                        # hips joining the lap
          ('ell', S(0, .0, .5), .17 * s, (1.15, .78, .8)),                        # chest
          ('caps', S(-.15, .0, .56), S(.15, .0, .56), .085 * s)]                 # shoulders
    if pose == 'read':
        arms = [((-.17, .0, .55), (-.22, .14, .4), (-.15, .3, .43)), ((.17, .0, .55), (.22, .14, .4), (.15, .3, .43))]
    else:  # hands resting on the knees, one raised a little as if explaining
        arms = [((-.18, .0, .55), (-.27, .08, .34), (-.28, .2, .2)), ((.18, .0, .55), (.26, .12, .4), (.2, .3, .5))]
    for sh, elb, wr in arms:
        el.append(('caps', S(*sh), S(*elb), .06 * s)); el.append(('caps', S(*elb), S(*wr), .055 * s))
    P.add_mesh(metaball(el, res=.012 * s), cloth)
    # sleeve cuffs, collar and a placket with buttons
    for sh, elb, wr in arms:
        d = (Vector(wr) - Vector(elb)).normalized()
        P.add_bm(tube_bm([S(*wr) - d * .03 * s, S(*wr) + d * .005 * s], .064 * s, 14), cloth)
    P.add_bm(tube_bm([S(0, .01, .6), S(0, .02, .64)], .065 * s, 16), cloth)
    for k in range(3):
        P.add_bm(sphere_bm(S(0, .13 - .012 * k, .52 - .05 * k), .011 * s, (1, .6, 1), 8, 6), C['thobe'] if not teacher else C['trim'])
    if teacher:  # bisht: dark cloak over the back and the arms, open at the front, gold trim along the edges
        bel = [('ell', S(0, -.05, .38), .25 * s, (1.0, .7, 1.25)), ('caps', S(-.17, -.02, .56), S(.17, -.02, .56), .1 * s)]
        for sh, elb, wr in arms:
            bel.append(('caps', S(*sh), S(*elb), .075 * s)); bel.append(('caps', S(*elb), (S(*wr) * .85 + S(*elb) * .15), .072 * s))
        bel.append(('ell', S(0, -.02, .14), .3 * s, (1.05, .8, .4)))
        me = metaball(bel, res=.012 * s)
        bm = bmesh.new(); bm.from_mesh(me); bpy.data.meshes.remove(me)
        front = [v for v in bm.verts if v.co.y > .06 * s and abs(v.co.x) < .09 * s and v.co.z > .2 * s]
        bmesh.ops.delete(bm, geom=front, context='VERTS')
        P.add_bm(bm, C['bisht'])
    # neck
    P.add_mesh(metaball([('caps', S(0, .02, .57), S(0, .035, .65), .072 * s)], res=.01 * s), C[skin])
    # mitten hands with a thumb and three soft fingers
    for sh, elb, wr in arms:
        w = S(*wr); d = (S(*wr) - S(*elb)).normalized()
        side = Vector((1 if wr[0] > 0 else -1, 0, 0))
        hel = [('ell', w + d * .045 * s, .05 * s, (1.0, .7, 1.0)), ('caps', w + d * .03 * s - side * .03 * s, w + d * .06 * s - side * .055 * s, .018 * s)]
        for f in (-1, 0, 1):
            base = w + d * .08 * s + Vector((0, 0, f * .022 * s))
            hel.append(('caps', base, base + d * .04 * s + Vector((0, 0, -.01 * s)), .015 * s))
        P.add_mesh(metaball(hel, res=.006 * s), C[skin])
    return S(0, .04, .64)

def character(name, kind='student', skin=0, headwear='kufi', scale=1.0, C=None):
    C = C or materials()
    P = Parts(); sk = f'skin{skin}'
    if kind == 'student':
        neck = seated_body(P, C, scale, sk, teacher=False, pose='read')
        build_head(P, C, neck + Vector((0, .03 * scale, .15 * scale)), .2 * scale, sk, tilt=.3, adult=False, headwear=headwear)
    else:
        neck = seated_body(P, C, scale, sk, teacher=True, pose='teach')
        build_head(P, C, neck + Vector((0, .03 * scale, .13 * scale)), .165 * scale, sk, tilt=.12, adult=True, headwear=headwear, beard=True)
    me = P.finish(name)
    return me
