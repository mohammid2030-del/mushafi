# Mushafi Journey - Tahfiz Mosque interior: prayer hall, inner dome, mihrab, minbar,
# Mushaf shelves, a Quran memorisation circle (halaqa) and lighting.
# Built in its own scene (floor at z=0); called from mosque.py for the in_* shots.
import bpy, bmesh, math, random, os
from mathutils import Vector, Matrix
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
HX, Y0, Y1, H = 9.6, 2.4, 17.6, 7.6       # inner room: x in [-HX,HX], y in [Y0,Y1], ceiling H
CY = (Y0 + Y1) / 2                          # dome centre
BAY = 5.5                                   # half size of the square bay under the dome
DR = 5.4                                    # inner dome radius
def _font(name):
    for d in (HERE, os.path.join(HERE, '..', '..', '..', 'android', 'assets')):
        if os.path.exists(os.path.join(d, name)): return os.path.join(d, name)
    raise FileNotFoundError(name)

VERSES = [('إِنَّا نَحْنُ نَزَّلْنَا الذِّكْرَ وَإِنَّا لَهُ لَحَافِظُونَ', 'band_qibla.png'),
          ('وَلَقَدْ يَسَّرْنَا الْقُرْآنَ لِلذِّكْرِ فَهَلْ مِنْ مُدَّكِرٍ', 'band_front.png')]


# ---------------------------------------------------------------- textures
def make_band(text, path, w=6000, h=300):
    f = ImageFont.truetype(_font('quran.ttf'), 170, layout_engine=ImageFont.Layout.RAQM)
    im = Image.new('RGB', (w, h), (35, 37, 40)); d = ImageDraw.Draw(im)
    gold = (232, 192, 112)
    d.rectangle((0, 10, w, 18), fill=gold); d.rectangle((0, h - 18, w, h - 10), fill=gold)
    bb = d.textbbox((0, 0), text, font=f, direction='rtl', language='ar')
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    d.text(((w - tw) / 2 - bb[0], (h - th) / 2 - bb[1] + 6), text, font=f, fill=gold, direction='rtl', language='ar')
    for sx in (1, -1):  # eight-point star ornaments either side
        for k in range(4):
            cx = w / 2 + sx * (tw / 2 + 180 + k * 360); cy = h / 2
            for rot in (0, 45):
                pts = []
                for j in range(4):
                    a = math.radians(rot + 90 * j)
                    pts += [(cx + 60 * math.cos(a), cy + 60 * math.sin(a))]
                d.polygon(pts, outline=gold, width=6)
    im.save(path)

def make_page(path):
    W, Hh = 1400, 1000
    im = Image.new('RGB', (W, Hh), (243, 234, 214)); d = ImageDraw.Draw(im)
    f = ImageFont.truetype(_font('quran.ttf'), 40, layout_engine=ImageFont.Layout.RAQM)
    # the first two pages of the Mushaf: al-Fatiha on the right page, the opening of al-Baqarah (1-5) on the left
    pages = {1: 'بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ ۝ الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ ۝ الرَّحْمَنِ الرَّحِيمِ ۝ مَالِكِ يَوْمِ الدِّينِ ۝ إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ ۝ اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ ۝ صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ ۝',
             0: 'الم ۝ ذَلِكَ الْكِتَابُ لَا رَيْبَ فِيهِ هُدًى لِلْمُتَّقِينَ ۝ الَّذِينَ يُؤْمِنُونَ بِالْغَيْبِ وَيُقِيمُونَ الصَّلَاةَ وَمِمَّا رَزَقْنَاهُمْ يُنْفِقُونَ ۝ وَالَّذِينَ يُؤْمِنُونَ بِمَا أُنْزِلَ إِلَيْكَ وَمَا أُنْزِلَ مِنْ قَبْلِكَ وَبِالْآخِرَةِ هُمْ يُوقِنُونَ ۝ أُولَئِكَ عَلَى هُدًى مِنْ رَبِّهِمْ وَأُولَئِكَ هُمُ الْمُفْلِحُونَ ۝'}
    for half in (0, 1):
        x0, x1 = (90, W / 2 - 80) if half == 0 else (W / 2 + 80, W - 90)
        d.rectangle((x0 - 30, 50, x1 + 30, Hh - 50), outline=(196, 152, 74), width=8)
        d.rectangle((x0 - 18, 62, x1 + 18, Hh - 62), outline=(196, 152, 74), width=3)
        d.rectangle((x0 + 40, 90, x1 - 40, 170), fill=(214, 182, 112))          # sura title panel
        words = pages[half].split(' '); line = []; y = 220
        def flush(ws, y):
            t = ' '.join(ws); bb = d.textbbox((0, 0), t, font=f, direction='rtl', language='ar')
            d.text(((x0 + x1) / 2 - (bb[2] - bb[0]) / 2 - bb[0], y), t, font=f, fill=(40, 34, 28), direction='rtl', language='ar')
        for wd in words:
            t = ' '.join(line + [wd]); bb = d.textbbox((0, 0), t, font=f, direction='rtl', language='ar')
            if bb[2] - bb[0] > x1 - x0 and line:
                flush(line, y); y += 66; line = [wd]
            else:
                line.append(wd)
        if line: flush(line, y)
    d.line((W / 2, 0, W / 2, Hh), fill=(205, 192, 168), width=8)
    im.save(path)

def make_carpet(path):
    """One prayer place: 1.0 m wide x 1.2 m deep. Wine field, cream arch outline, gold row line."""
    W, Hh = 500, 600
    im = Image.new('RGB', (W, Hh), (112, 28, 34)); d = ImageDraw.Draw(im)
    d.rectangle((0, 0, W, 26), fill=(201, 162, 90))          # the saff line at the back of each row
    d.rectangle((0, 26, W, 34), fill=(70, 18, 22))
    # arch (pointing to the qibla = +v)
    cx, base, top, half = W / 2, 90, 540, 200
    pts = [(cx - half, base)]
    for i in range(21):
        t = i / 20; a = math.pi * t
        x = cx - half * math.cos(a); y = base + 300 + (top - base - 300) * math.sin(a) ** .7
        pts.append((x, y))
    pts.append((cx + half, base))
    d.polygon(pts, fill=(132, 36, 42), outline=(226, 205, 160), width=8)
    inner = [(cx + (x - cx) * .8, base + 30 + (y - base) * .82) for x, y in pts]
    d.polygon(inner, outline=(201, 162, 90), width=4)
    for k in range(6):  # small medallions
        y = 170 + k * 55
        d.ellipse((cx - 14, y - 14, cx + 14, y + 14), outline=(226, 205, 160), width=4)
    d.rectangle((0, 0, 10, Hh), fill=(90, 22, 27)); d.rectangle((W - 10, 0, W, Hh), fill=(90, 22, 27))
    im = im.transpose(Image.FLIP_TOP_BOTTOM)  # image rows go down, v goes up
    im.save(path)


# ---------------------------------------------------------------- materials
def materials(mq, M):
    srgb = mq.srgb
    def img_mat(name, path, rough=.6, metal=0.0, emit=0.0):
        m = bpy.data.materials.new(name); m.use_nodes = True
        nt = m.node_tree; N = nt.nodes; L = nt.links; b = N['Principled BSDF']
        im = N.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(path)
        uv = N.new('ShaderNodeUVMap'); uv.uv_map = 'UVMap'; L.new(uv.outputs['UV'], im.inputs['Vector'])
        L.new(im.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough
        b.inputs['Metallic'].default_value = metal
        if emit:
            L.new(im.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = emit
        return m, im
    for t, p in VERSES:
        make_band(t, os.path.join(HERE, p))
    make_carpet(os.path.join(HERE, 'carpet.png'))
    make_page(os.path.join(HERE, 'page.png'))
    M['page'], _ = img_mat('MushafPage', os.path.join(HERE, 'page.png'), .75)
    M['band_q'], _ = img_mat('BandQibla', os.path.join(HERE, 'band_qibla.png'), .35)
    M['band_f'], _ = img_mat('BandFront', os.path.join(HERE, 'band_front.png'), .35)
    m, im = img_mat('Carpet', os.path.join(HERE, 'carpet.png'), .95)
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Sheen Weight'].default_value = .8; b.inputs['Sheen Roughness'].default_value = .4
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 900
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .25
    nt.links.new(nz.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    M['carpet'] = m
    M['plaster'] = mq.mat_stone('Plaster', srgb('#f1e6d2'), srgb('#eadcc4'), scale=1.2, bump=.08)
    M['marble'] = mq.mat_stone('Marble', srgb('#f4efe6'), srgb('#e3d7c4'), scale=2.5, bump=.02)
    mq._p(M['marble']).inputs['Roughness'].default_value = .22
    M['dado'] = mq.mat_tiles('DadoTiles', srgb('#e8d6b0'), srgb('#dcc79c'), srgb('#9a7a4c'), size=.3)
    M['dome_in'] = mq.mat_pattern('DomeInner', srgb('#e2b866'), srgb('#f1e4c8'), scale=.55, line_metal=1.0, bg_metal=0.0)
    M['mihrab_in'] = mq.mat_pattern('MihrabTile', srgb('#e2b866'), srgb('#2b2d31'), scale=2.2)
    M['wood'] = mq.mat_basic('DarkWood', srgb('#4a3020'), rough=.45)
    M['wood_light'] = mq.mat_basic('Walnut', srgb('#7a5434'), rough=.5)
    # paper with faint lines of script (bands broken into words by noise), in object space
    m = mq.mat_basic('Paper', srgb('#f3ead6'), rough=.8); nt = m.node_tree; N = nt.nodes; L = nt.links
    tc = N.new('ShaderNodeTexCoord')
    wv = N.new('ShaderNodeTexWave'); wv.wave_type = 'BANDS'; wv.bands_direction = 'Y'; wv.inputs['Scale'].default_value = 45
    L.new(tc.outputs['Object'], wv.inputs['Vector'])
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 140; L.new(tc.outputs['Object'], nz.inputs['Vector'])
    th = N.new('ShaderNodeMath'); th.operation = 'GREATER_THAN'; th.inputs[1].default_value = .8; L.new(wv.outputs['Fac'], th.inputs[0])
    th2 = N.new('ShaderNodeMath'); th2.operation = 'GREATER_THAN'; th2.inputs[1].default_value = .42; L.new(nz.outputs['Fac'], th2.inputs[0])
    mul = N.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; L.new(th.outputs[0], mul.inputs[0]); L.new(th2.outputs[0], mul.inputs[1])
    mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = (*srgb('#f3ead6'), 1); mx.inputs[7].default_value = (*srgb('#3a332b'), 1)
    L.new(mul.outputs[0], mx.inputs[0]); L.new(mx.outputs[2], N['Principled BSDF'].inputs['Base Color'])
    M['paper'] = m
    M['cushion'] = mq.mat_basic('Cushion', srgb('#8a2a2e'), rough=.9, **{'Sheen Weight': .6})
    # daylight seen through lattice windows: gold lattice over glowing glass
    M['win_in'] = mq.mat_pattern('WindowLight', srgb('#3a2a1c'), srgb('#fff1d8'), scale=.75, line_metal=0.0, bg_metal=0.0,
                                 bg_emit=srgb('#ffe9c4'), emit_str=2.5)
    M['outside'] = mq.mat_basic('OutsideGlow', srgb('#ffffff'), rough=1.0, **{'Emission Color': (*srgb('#fff3dc'), 1), 'Emission Strength': 6.0})
    M['bulb'] = mq.mat_basic('Bulb', srgb('#ffffff'), rough=.2, **{'Emission Color': (*srgb('#ffd59a'), 1), 'Emission Strength': 40.0})
    M['thobe'] = mq.mat_basic('ThobeIn', srgb('#f5f3ee'), rough=.85, **{'Sheen Weight': .3})
    M['skin'] = mq.mat_basic('SkinIn', srgb('#c49a76'), rough=.55, **{'Subsurface Weight': .15})
    M['skin2'] = mq.mat_basic('SkinIn2', srgb('#a87c58'), rough=.55, **{'Subsurface Weight': .15})
    M['ghutra'] = mq.mat_basic('GhutraIn', srgb('#fbfaf6'), rough=.85)
    M['agal'] = mq.mat_basic('AgalIn', srgb('#111111'), rough=.6)
    M['bisht'] = mq.mat_basic('Bisht', srgb('#3a2a1e'), rough=.7, **{'Sheen Weight': .5})
    M['beard'] = mq.mat_basic('Beard', srgb('#2a2622'), rough=.9)
    m = bpy.data.materials.new('ShemaghIn'); m.use_nodes = True
    nt = m.node_tree; ck = nt.nodes.new('ShaderNodeTexChecker'); ck.inputs['Scale'].default_value = 70
    ck.inputs['Color1'].default_value = (*srgb('#b3201c'), 1); ck.inputs['Color2'].default_value = (*srgb('#f3efe8'), 1)
    nt.links.new(ck.outputs['Color'], nt.nodes['Principled BSDF'].inputs['Base Color']); M['shemagh'] = m
    # Mushaf covers: deep colours, gold-stamped
    M['covers'] = []
    for i, c in enumerate(['#3a1517', '#1d2a3a', '#2a2420', '#14171a', '#4a1e1a', '#243326', '#3b2a18']):
        M['covers'].append(mq.mat_basic(f'Cover{i}', srgb(c), rough=.5, **{'Coat Weight': .4}))


# ---------------------------------------------------------------- small builders
def bm_box(bm, x0, x1, y0, y1, z0, z1, mi=0):
    vs = [bm.verts.new(v) for v in [(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)]]
    for f in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
        bm.faces.new([vs[i] for i in f]).material_index = mi

def quad_uv(bm, uvl, pts, uvs, mi):
    vs = [bm.verts.new(p) for p in pts]; f = bm.faces.new(vs); f.material_index = mi
    for lp, uv in zip(f.loops, uvs): lp[uvl].uv = uv
    return f

def obj(mq, name, bm, mats, smooth=False):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    if smooth: me.shade_smooth()
    return mq.link(bpy.data.objects.new(name, me), 'Interior')

def cylinder(bm, x, y, z0, z1, r, mi, seg=24):
    b = [bm.verts.new((x + r * math.cos(2 * math.pi * i / seg), y + r * math.sin(2 * math.pi * i / seg), z0)) for i in range(seg)]
    t = [bm.verts.new((x + r * math.cos(2 * math.pi * i / seg), y + r * math.sin(2 * math.pi * i / seg), z1)) for i in range(seg)]
    for i in range(seg):
        bm.faces.new([b[i], b[(i + 1) % seg], t[(i + 1) % seg], t[i]]).material_index = mi
    bm.faces.new(t).material_index = mi; bm.faces.new(list(reversed(b))).material_index = mi


# ---------------------------------------------------------------- the hall
def build_interior(mq, M):
    rnd = random.Random(3)
    materials(mq, M)
    srgb = mq.srgb
    arch = mq.arch_outline

    # --- floor carpet (UV repeats one prayer place per 1.0 x 1.2 m)
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap')
    quad_uv(bm, uvl, [(-HX, Y0, 0), (HX, Y0, 0), (HX, Y1, 0), (-HX, Y1, 0)],
            [(0, 0), (2 * HX / 1.0, 0), (2 * HX / 1.0, (Y1 - Y0) / 1.2), (0, (Y1 - Y0) / 1.2)], 0)
    obj(mq, 'Carpet', bm, [M['carpet']])
    mq.box('MarbleFloor', -HX - .5, HX + .5, Y0 - 3, Y1 + 1.2, -.1, -.005, M['marble'], coll='Interior')

    # --- walls (thick boxes outside the room) with arched windows and doors cut through
    T = .5
    walls = [('WallL', -HX - T, -HX, Y0 - T, Y1 + T), ('WallR', HX, HX + T, Y0 - T, Y1 + T),
             ('WallB', -HX, HX, Y1, Y1 + T), ('WallF', -HX, HX, Y0 - T, Y0)]
    win = arch(1.7, 2.6, 1.2); hi = arch(.9, .7, 1.2)
    cuts = {n: [] for n, *_ in walls}
    for side, n in ((-1, 'WallL'), (1, 'WallR')):
        for y in (4.7, 8.5, 11.5, 15.3):
            cuts[n].append((win, Vector((side * (HX - .2), y, 1.5)), Vector((0, side, 0)), Vector((side, 0, 0)), T + .5, 0, 0))
    for x in (-7.2, -3.6, 3.6, 7.2):
        cuts['WallB'].append((win, Vector((x, Y1 - .2, 1.5)), Vector((-1, 0, 0)), Vector((0, 1, 0)), T + .5, 0, 0))
    cuts['WallB'].append((arch(1.6, 2.6, 1.2), Vector((0, Y1 - .3, 0)), Vector((-1, 0, 0)), Vector((0, 1, 0)), T + .6, 0, 0))  # mihrab niche
    for x, w, s in ((-6.5, 1.9, 2.6), (0, 2.6, 3.4), (6.5, 1.9, 2.6)):
        cuts['WallF'].append((arch(w, s, 1.15), Vector((x, Y0 + .2, -.01)), Vector((1, 0, 0)), Vector((0, -1, 0)), T + .5, 0, 0))
    for n, x0, x1, y0, y1 in walls:
        o = mq.box(n, x0, x1, y0, y1, 0, H + .3, M['plaster'], coll='Interior')
        mq.boolean_cut(o, [mq.cutter_obj(n + 'Cut', cuts[n], [M['plaster']])]); mq.bake(o)
    # lattice panels in the window openings (glowing with daylight) and the bright outside beyond the doors
    bm = bmesh.new()
    for side in (-1, 1):
        for y in (4.7, 8.5, 11.5, 15.3):
            mq.bm_prism(bm, arch(1.72, 2.62, 1.2), Vector((side * (HX + .25), y, 1.49)), Vector((0, side, 0)), Vector((side, 0, 0)), .04, 0, 0)
    for x in (-7.2, -3.6, 3.6, 7.2):
        mq.bm_prism(bm, arch(1.72, 2.62, 1.2), Vector((x, Y1 + .25, 1.49)), Vector((-1, 0, 0)), Vector((0, 1, 0)), .04, 0, 0)
    obj(mq, 'WindowPanels', bm, [M['win_in']])
    mq.box('OutsideLight', -HX, HX, Y0 - 3.0, Y0 - 2.9, 0, 6, M['outside'], coll='Interior')
    # dado tiles, gold rails, frieze bands (verses on qibla and entrance walls, girih on the sides)
    d = .03
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap')
    for (x0, x1, y0, y1) in ((-HX, -HX + d, Y0, Y1), (HX - d, HX, Y0, Y1), (-HX, HX, Y1 - d, Y1), (-HX, HX, Y0, Y0 + d)):
        bm_box(bm, x0, x1, y0, y1, 0, 1.2, 0)
        bm_box(bm, x0 - .01, x1 + .01, y0 - .01, y1 + .01, 1.2, 1.26, 1)
        bm_box(bm, x0 - .01, x1 + .01, y0 - .01, y1 + .01, 6.75, 6.81, 1)
        bm_box(bm, x0 - .01, x1 + .01, y0 - .01, y1 + .01, 6.05, 6.11, 1)
    for x0, x1, y0, y1 in ((-HX, -HX + d, Y0, Y1), (HX - d, HX, Y0, Y1)):
        bm_box(bm, x0, x1, y0, y1, 6.11, 6.75, 2)
    # verse bands as UV-mapped quads facing into the room
    zb0, zb1 = 6.11, 6.75
    quad_uv(bm, uvl, [(HX, Y1 - d - .002, zb0), (-HX, Y1 - d - .002, zb0), (-HX, Y1 - d - .002, zb1), (HX, Y1 - d - .002, zb1)],
            [(1, 0), (0, 0), (0, 1), (1, 1)], 3)
    quad_uv(bm, uvl, [(-HX, Y0 + d + .002, zb0), (HX, Y0 + d + .002, zb0), (HX, Y0 + d + .002, zb1), (-HX, Y0 + d + .002, zb1)],
            [(1, 0), (0, 0), (0, 1), (1, 1)], 4)
    obj(mq, 'WallTrim', bm, [M['dado'], M['gold'], M['frieze'], M['band_q'], M['band_f']])
    # the dado cuts would cover windows/doors on the walls: their sills start above 1.26, doors are trimmed below
    _cut_dado_doors(mq, M)

    # --- ceiling with a square opening under the dome, corner pendentives, ring cornice
    bm = bmesh.new()
    for (x0, x1, y0, y1) in ((-HX, HX, Y0, CY - BAY), (-HX, HX, CY + BAY, Y1), (-HX, -BAY, CY - BAY, CY + BAY), (BAY, HX, CY - BAY, CY + BAY)):
        bm_box(bm, x0, x1, y0, y1, H, H + .25, 0)
    obj(mq, 'Ceiling', bm, [M['plaster']])
    _square_fill(mq, M)
    # coffer beams in the aisles
    bm = bmesh.new()
    for y in [Y0 + 1.9 * k for k in range(1, 8)]:
        for x0, x1 in ((-HX, -BAY - .3), (BAY + .3, HX)):
            bm_box(bm, x0, x1, y - .12, y + .12, H - .3, H, 0)
    for y in (Y0 + 1.0, Y1 - 1.0):
        bm_box(bm, -BAY, BAY, y - .12, y + .12, H - .3, H, 0)
    obj(mq, 'Beams', bm, [M['wood']])
    mq.lathe('RingCornice', [(DR + .02, 0), (DR + .3, 0), (DR + .3, .14), (DR + .12, .3), (DR + .02, .3)], 96, [M['gold']], cap=False, smooth=False,
             coll='Interior', center=(0, CY, H + .2))

    # --- drum with 16 glowing windows, inner dome with girih pattern, apex medallion
    zd = H + .5
    mq.lathe('DrumIn', [(DR, 0), (DR, 2.4)], 96, [M['plaster']], cap=False, smooth=True, coll='Interior', center=(0, CY, zd))
    bm = bmesh.new()
    for k in range(16):
        a = 2 * math.pi * (k + .5) / 16
        nrm = Vector((math.cos(a), math.sin(a), 0)); u = Vector((-math.sin(a), math.cos(a), 0))
        o = Vector((DR * .985 * math.cos(a), CY + DR * .985 * math.sin(a), zd + .35))
        mq.bm_prism(bm, arch(.8, .85, 1.25), o, u, nrm, .03, 0, 1)
    obj(mq, 'DrumWindows', bm, [M['win_in'], M['gold']])
    mq.lathe('DrumBand', [(DR - .02, 0), (DR - .08, 0), (DR - .08, .18), (DR - .02, .18)], 96, [M['gold']], cap=False, smooth=False,
             coll='Interior', center=(0, CY, zd + 2.4))
    prof, Hd = mq.pointed_dome_profile(DR, 1.28, 40)
    mq.lathe('DomeIn', prof, 128, [M['dome_in']], cap=False, smooth=True, coll='Interior', center=(0, CY, zd + 2.58))
    mq.lathe('Medallion', [(0, -.05), (1.0, -.05), (.95, .05), (0, .1)], 48, [M['gold']], coll='Interior',
             center=(0, CY, zd + 2.58 + Hd - .55))
    # gold ribs
    bm = bmesh.new()
    for k in range(16):
        a = 2 * math.pi * k / 16
        pts = []
        for r, z in prof[:-3]:
            pts.append(Vector(((r - .03) * math.cos(a), CY + (r - .03) * math.sin(a), zd + 2.58 + z)))
        side = Vector((-math.sin(a), math.cos(a), 0)) * .05
        for i in range(len(pts) - 1):
            vs = [bm.verts.new(p) for p in (pts[i] - side, pts[i] + side, pts[i + 1] + side, pts[i + 1] - side)]
            bm.faces.new(vs)
    obj(mq, 'DomeRibs', bm, [M['gold']])

    # --- arcades on both sides of the central bay
    for side in (-1, 1):
        x = side * BAY
        o = mq.box(f'Arcade{side}', x - .3, x + .3, Y0, Y1, 0, H, M['plaster'], coll='Interior')
        cs = []
        piers = [Y0 + (Y1 - Y0) * k / 4 for k in range(5)]
        for k in range(4):
            yc = (piers[k] + piers[k + 1]) / 2
            cs.append((arch(3.0, 3.7, 1.2), Vector((x - .5, yc, 0)), Vector((0, 1, 0)), Vector((1, 0, 0)), 1.0, 0, 0))
        mq.boolean_cut(o, [mq.cutter_obj(f'ArcCut{side}', cs, [M['plaster']])]); mq.bake(o)
        bm = bmesh.new()
        for yp in piers[1:-1]:
            cylinder(bm, x, yp, 0, .35, .42, 1, 8)               # base
            cylinder(bm, x, yp, .35, 3.45, .3, 0, 32)            # shaft
            cylinder(bm, x, yp, 3.45, 3.75, .4, 1, 8)            # capital
        bm_box(bm, x - .32, x + .32, Y0, Y1, 5.6, 5.7, 1)        # gold string course
        for k in range(4):                                       # gold arch rims
            yc = (piers[k] + piers[k + 1]) / 2
            for sx in (-1, 1):
                pts = arch(3.0, 3.7, 1.2)
                for i in range(2, len(pts) - 1):
                    (u0, v0), (u1, v1) = pts[i], pts[i + 1]
                    xx = x + sx * .305
                    vs = [bm.verts.new(p) for p in ((xx, yc + u0, v0), (xx, yc + u1, v1), (xx, yc + u1 * 1.06, v1 + .1), (xx, yc + u0 * 1.06, v0 + .1))]
                    bm.faces.new(vs).material_index = 1
        obj(mq, f'Columns{side}', bm, [M['marble'], M['gold']])

    # --- mihrab: framed niche with a half dome, girih tiles inside
    bm = bmesh.new()
    pts = arch(2.5, 2.9, 1.2)
    mq.bm_prism(bm, pts, Vector((0, Y1 - .02, 0)), Vector((-1, 0, 0)), Vector((0, -1, 0)), .18, 0, 0)
    obj_frame = obj(mq, 'MihrabFrame', bm, [M['titanium']])
    mq.boolean_cut(obj_frame, [mq.cutter_obj('MihrabFrameCut', [(arch(1.6, 2.6, 1.2), Vector((0, Y1 + .2, -.01)), Vector((-1, 0, 0)), Vector((0, -1, 0)), .6, 0, 0)], [M['titanium']])])
    mq.bake(obj_frame)
    bm = bmesh.new()
    seg = 24; rr = .8; depth_c = Y1 + .05
    for i in range(seg):
        a0, a1 = math.pi * i / seg, math.pi * (i + 1) / seg
        p = [(rr * math.cos(a0), depth_c + rr * math.sin(a0)), (rr * math.cos(a1), depth_c + rr * math.sin(a1))]
        vs = [bm.verts.new((p[0][0], p[0][1], 0)), bm.verts.new((p[1][0], p[1][1], 0)), bm.verts.new((p[1][0], p[1][1], 2.6)), bm.verts.new((p[0][0], p[0][1], 2.6))]
        bm.faces.new(vs).material_index = 0
    for j in range(8):  # quarter-sphere hood
        b0, b1 = (math.pi / 2) * j / 8, (math.pi / 2) * (j + 1) / 8
        for i in range(seg):
            a0, a1 = math.pi * i / seg, math.pi * (i + 1) / seg
            q = lambda a, b: (rr * math.cos(b) * math.cos(a), depth_c + rr * math.cos(b) * math.sin(a), 2.6 + rr * 1.15 * math.sin(b))
            bm.faces.new([bm.verts.new(q(a0, b0)), bm.verts.new(q(a1, b0)), bm.verts.new(q(a1, b1)), bm.verts.new(q(a0, b1))]).material_index = 1
    bm_box(bm, -1.4, 1.4, Y1 + .5, Y1 + .6, 0, 4.2, 0)  # backing
    obj(mq, 'MihrabNiche', bm, [M['mihrab_in'], M['gold']], smooth=True)
    bm = bmesh.new()
    pts = arch(2.5, 2.9, 1.2)
    for i in range(len(pts)):                               # gold outline of the frame
        (u0, v0), (u1, v1) = pts[i], pts[(i + 1) % len(pts)]
        if v0 < .01 and v1 < .01: continue
        vs = [bm.verts.new(p) for p in ((-u0, Y1 - .205, v0), (-u1, Y1 - .205, v1), (-u1 * 1.04, Y1 - .205, v1 + .06), (-u0 * 1.04, Y1 - .205, v0 + .06))]
        bm.faces.new(vs)
    for sx in (-1, 1):
        cylinder(bm, sx * .86, Y1 - .25, 0, 2.6, .07, 0, 16)  # slim columns flanking the niche
    obj(mq, 'MihrabGold', bm, [M['gold']])
    mq.lathe('MihrabLamp', [(0, 0), (.12, .05), (.16, .25), (.1, .42), (0, .45)], 16, [M['lantern']], coll='Interior', center=(0, Y1 - .6, 3.6))

    # --- minbar to the right of the mihrab (stairs rise towards the qibla wall)
    _minbar(mq, M, x=2.6)

    # --- Mushaf cabinets along the side walls (under the windows) and tall shelves on the entrance wall
    books = bmesh.new(); case = bmesh.new()
    for side in (-1, 1):
        x_wall = side * HX
        for (ya, yb) in ((Y0 + .3, 6.0), (6.9, 10.1), (10.9, 13.9), (14.7, Y1 - .3)):
            _cabinet(case, books, rnd, min(x_wall - side * .42, x_wall), max(x_wall - side * .42, x_wall), ya, yb, 1.05, 2, along='y', front=-side)
    for (xa, xb) in ((-4.85, -2.0), (2.0, 4.85), (-HX + .3, -7.7), (7.7, HX - .3)):
        _cabinet(case, books, rnd, xa, xb, Y0, Y0 + .42, 2.4, 5, along='x', front=1)
    obj(mq, 'Cabinets', case, [M['wood_light'], M['gold']])
    obj(mq, 'Mushafs', books, M['covers'] + [M['gold'], M['paper']])

    # --- halaqa: rehals with open Mushafs in a circle under the dome, cushions; a second one in the aisle
    rehal = _rehal_mesh(M)
    cushion = _cushion_mesh(M)
    sitters = [_sitter_mesh(M, 'SitKufi', 'kufi'), _sitter_mesh(M, 'SitGhutra', 'ghutra'), _sitter_mesh(M, 'SitShemagh', 'shemagh'),
               _sitter_mesh(M, 'SitKufi2', 'kufi', skin='skin2'), _sitter_mesh(M, 'SitGhutra2', 'ghutra', skin='skin2')]
    teacher = _sitter_mesh(M, 'Teacher', 'shemagh', teacher=True)
    for (cx, cy, rad, n) in ((0, CY - 1.2, 1.55, 8), (-7.6, 12.6, 1.2, 5)):
        for k in range(n):
            a = 2 * math.pi * k / n + .2
            px, py = cx + rad * math.cos(a), cy + rad * math.sin(a)
            o = bpy.data.objects.new(f'Rehal{cx}_{k}', rehal); o.location = (px, py, 0); o.rotation_euler = (0, 0, a + math.pi / 2)
            mq.link(o, 'Interior')
            c = bpy.data.objects.new(f'Cushion{cx}_{k}', cushion)
            c.location = (cx + (rad + .55) * math.cos(a), cy + (rad + .55) * math.sin(a), 0); mq.link(c, 'Interior')
            if rnd.random() < (.9 if n == 8 else .7):   # a student on most cushions
                sm = sitters[rnd.randrange(len(sitters))]
                st = bpy.data.objects.new(f'Student{cx}_{k}', sm)
                st.location = (cx + (rad + .6) * math.cos(a), cy + (rad + .6) * math.sin(a), .04)
                st.rotation_euler = (0, 0, a + math.pi / 2); st.scale = (rnd.choice([.72, .78, .85, .9]),) * 3
                mq.link(st, 'Interior')
        if n == 8:  # the teacher's place, a little apart, facing the circle
            c = bpy.data.objects.new('TeacherCushion', cushion); c.location = (cx, cy + rad + 1.4, 0); c.scale = (1.3, 1.3, 1.0); mq.link(c, 'Interior')
            t = bpy.data.objects.new('TeacherSeat', teacher); t.location = (cx, cy + rad + 1.45, .05); t.rotation_euler = (0, 0, math.pi); mq.link(t, 'Interior')
            r = bpy.data.objects.new('TeacherRehal', rehal); r.location = (cx, cy + rad + .9, 0); r.rotation_euler = (0, 0, math.pi); mq.link(r, 'Interior')

    # --- chandelier on a chain from the dome apex, aisle lanterns
    _chandelier(mq, M, 0, CY, 5.4, zd + 2.58 + Hd - .6)
    lan = [(r * .9, h * .9) for r, h in [(0, 0), (.05, 0), (.05, .05), (.18, .12), (.2, .3), (.17, .5), (.1, .58), (.03, .62), (.03, .8), (0, .8)]]
    for side in (-1, 1):
        for y in (Y0 + 2.85, Y0 + 6.65, Y0 + 10.45, Y0 + 13.3):
            x = side * (BAY + 2.05)
            mq.lathe(f'AisleLantern{side}_{y}', lan, 16, [M['lantern']], smooth=False, coll='Interior', center=(x, y, 5.0))
            mq.box(f'AisleChain{side}_{y}', x - .01, x + .01, y - .01, y + .01, 5.7, H - .3, M['titanium'], coll='Interior')
    _lights(mq, M, zd, Hd)
    return dict(interior=True)


def _square_fill(mq, M):
    """the flat ceiling between the square opening edge and the pendentive corners is part of the pendentive fan;
    a thin gold border marks the square."""
    bm = bmesh.new()
    for (x0, x1, y0, y1) in ((-BAY, BAY, CY - BAY - .1, CY - BAY), (-BAY, BAY, CY + BAY, CY + BAY + .1),
                             (-BAY - .1, -BAY, CY - BAY, CY + BAY), (BAY, BAY + .1, CY - BAY, CY + BAY)):
        bm_box(bm, x0, x1, y0, y1, H - .12, H + .01, 0)
    obj(mq, 'BayBorder', bm, [M['gold']])
    # fill the four flat strips between the square edge and the ring (outside the pendentive fans)
    bm = bmesh.new()
    n = 48
    for k in range(n):
        a0, a1 = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
        def edge(a):
            c, s = math.cos(a), math.sin(a)
            t = BAY / max(abs(c), abs(s))
            return Vector((t * c, CY + t * s, H))
        def ringp(a): return Vector((DR * math.cos(a), CY + DR * math.sin(a), H + .25))
        bm.faces.new([bm.verts.new(edge(a0)), bm.verts.new(edge(a1)), bm.verts.new(ringp(a1)), bm.verts.new(ringp(a0))])
    obj(mq, 'Transition', bm, [M['plaster']], smooth=True)


def _cut_dado_doors(mq, M):
    o = bpy.data.objects['WallTrim']
    cs = [(mq.arch_outline(w, s, 1.15), Vector((x, Y0 + .3, -.01)), Vector((1, 0, 0)), Vector((0, -1, 0)), .6, 0, 0)
          for x, w, s in ((-6.5, 1.9, 2.6), (0, 2.6, 3.4), (6.5, 1.9, 2.6))]
    for side in (-1, 1):
        for y in (4.7, 8.5, 11.5, 15.3):
            cs.append((mq.arch_outline(1.7, 2.6, 1.2), Vector((side * (HX - .3), y, 1.5)), Vector((0, side, 0)), Vector((side, 0, 0)), .6, 0, 0))
    for x in (-7.2, -3.6, 3.6, 7.2):
        cs.append((mq.arch_outline(1.7, 2.6, 1.2), Vector((x, Y1 - .3, 1.5)), Vector((-1, 0, 0)), Vector((0, 1, 0)), .6, 0, 0))
    cs.append((mq.arch_outline(2.5, 2.9, 1.2), Vector((0, Y1 - .3, -.01)), Vector((-1, 0, 0)), Vector((0, 1, 0)), .6, 0, 0))
    mq.boolean_cut(o, [mq.cutter_obj('TrimCut', cs, [M['dado']])]); mq.bake(o)


def _cabinet(case, books, rnd, x0, x1, y0, y1, h, shelves, along, front):
    """open-front case; books stand on each shelf with their spines to the room"""
    t = .03
    bm_box(case, x0, x1, y0, y1, 0, .08, 0)
    bm_box(case, x0, x1, y0, y1, h - .04, h, 0)
    bm_box(case, x0 - .01, x1 + .01, y0 - .01, y1 + .01, h, h + .03, 1)
    if along == 'y':
        back = x1 if front < 0 else x0
        bm_box(case, back - t if front < 0 else back, back if front < 0 else back + t, y0, y1, 0, h, 0)
        L0, L1 = y0, y1
    else:
        back = y0 if front > 0 else y1
        bm_box(case, x0, x1, back, back + t, 0, h, 0)
        L0, L1 = x0, x1
    nb = max(1, round((L1 - L0) / 1.0))
    for k in range(nb + 1):  # uprights
        u = L0 + (L1 - L0) * k / nb
        if along == 'y': bm_box(case, x0, x1, u - .02, u + .02, 0, h, 0)
        else: bm_box(case, u - .02, u + .02, y0, y1, 0, h, 0)
    sh = (h - .12) / shelves
    for s in range(shelves):
        z = .08 + s * sh
        if s:
            if along == 'y': bm_box(case, x0, x1, y0, y1, z - .025, z, 0)
            else: bm_box(case, x0, x1, y0, y1, z - .025, z, 0)
        u = L0 + .05
        while u < L1 - .1:
            w = rnd.uniform(.045, .065); bh = min(sh - .04, rnd.uniform(.25, .29)); dep = rnd.uniform(.19, .22)
            if abs(((u - L0) % ((L1 - L0) / nb))) < .04: u += .05; continue
            if rnd.random() < .05: u += rnd.uniform(.05, .15); continue
            mi = rnd.randrange(7)
            if along == 'y':
                fx = x0 if front < 0 else x1
                xa, xb = (fx + .02, fx + .02 + dep) if front < 0 else (fx - .02 - dep, fx - .02)
                bm_box(books, xa, xb, u, u + w, z, z + bh, mi)
                gx = xa - .002 if front < 0 else xb + .002
                for gz in (z + bh * .18, z + bh * .78):  # gold bands on the spine
                    bm_box(books, min(gx, gx + front * -.0) - .001, max(gx, gx) + .001, u + .004, u + w - .004, gz, gz + .012, 7)
            else:
                fy = y1 if front > 0 else y0
                ya, yb = (fy - .02 - dep, fy - .02) if front > 0 else (fy + .02, fy + .02 + dep)
                bm_box(books, u, u + w, ya, yb, z, z + bh, mi)
                gy = yb + .002 if front > 0 else ya - .002
                for gz in (z + bh * .18, z + bh * .78):
                    bm_box(books, u + .004, u + w - .004, gy - .001, gy + .001, gz, gz + .012, 7)
            u += w + .004


def _rehal_mesh(M):
    """folding wooden X stand (seen from the reader as an X) with an open Mushaf lying in its V.
    local: the reader sits on -y, the spine runs along y, pages open to -x and +x."""
    bm = bmesh.new()
    def slab(angle, w=.3, L=.5, t=.016):
        ca, sa = math.cos(angle), math.sin(angle)
        vs = []
        for (l, d, y) in [(0, 0, -w / 2), (L, 0, -w / 2), (L, 0, w / 2), (0, 0, w / 2), (0, t, -w / 2), (L, t, -w / 2), (L, t, w / 2), (0, t, w / 2)]:
            x = l * sa + d * ca; z = l * ca - d * sa
            vs.append(bm.verts.new((x - L * sa / 2, y, z)))
        for f in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
            bm.faces.new([vs[i] for i in f]).material_index = 0
    slab(math.radians(36)); slab(math.radians(-36))
    # carved hinge pin
    for y in (-.15, .15):
        bm_box(bm, -.02, .02, y - .005, y + .005, .19, .23, 0)
    # the book: cover (slightly larger, dark) + curved page block, both halves
    tilt = math.radians(30); ct, st = math.cos(tilt), math.sin(tilt)
    z0 = .405; PW, PL, n = .17, .25, 10        # page width (out from spine), page length (along y), segments
    def place(s, u, z):                         # u: distance from the spine along the page, z: height above the page plane
        return (s * (u * ct - z * st), z0 + u * st + z * ct)
    for s in (-1, 1):
        # cover board
        c0 = [bm.verts.new((place(s, u, -.006)[0], y, place(s, u, -.006)[1])) for u in (0, PW + .012) for y in (-PL / 2 - .012, PL / 2 + .012)]
        c1 = [bm.verts.new((place(s, u, 0)[0], y, place(s, u, 0)[1])) for u in (0, PW + .012) for y in (-PL / 2 - .012, PL / 2 + .012)]
        for f in ((0, 1, 3, 2), (4, 6, 7, 5)):
            vv = c0 + c1; bm.faces.new([vv[i] for i in f]).material_index = 2
        for (i, j) in ((0, 1), (1, 3), (3, 2), (2, 0)):
            bm.faces.new([c0[i], c0[j], c1[j], c1[i]]).material_index = 2
        # page block: top surface rises from the spine and flattens (classic open-book curve)
        top = []; bot = []
        for k in range(n + 1):
            u = PW * k / n
            h = .022 * math.sin(math.pi * min(1, u / (PW * .55)) / 2) - .004 * (u / PW) ** 3
            row_t = [bm.verts.new((place(s, u, .002 + h)[0], y, place(s, u, .002 + h)[1])) for y in (-PL / 2, PL / 2)]
            row_b = [bm.verts.new((place(s, u, .002)[0], y, place(s, u, .002)[1])) for y in (-PL / 2, PL / 2)]
            top.append(row_t); bot.append(row_b)
        uvl = bm.loops.layers.uv.get('UVMap') or bm.loops.layers.uv.new('UVMap')
        for k in range(n):
            f = bm.faces.new([top[k][0], top[k + 1][0], top[k + 1][1], top[k][1]] if s > 0 else [top[k][1], top[k + 1][1], top[k + 1][0], top[k][0]])
            f.material_index = 1
            u0, u1 = k / n, (k + 1) / n
            uvs = [(u0, 0), (u1, 0), (u1, 1), (u0, 1)] if s > 0 else [(u0, 1), (u1, 1), (u1, 0), (u0, 0)]
            for lp, uv in zip(f.loops, uvs):
                lp[uvl].uv = ((1 - uv[0]) * .5 if s < 0 else .5 + uv[0] * .5, uv[1])
            for j in (0, 1):  # page edges (top and bottom of the block)
                bm.faces.new([top[k][j], top[k + 1][j], bot[k + 1][j], bot[k][j]]).material_index = 3
        bm.faces.new([top[n][0], top[n][1], bot[n][1], bot[n][0]]).material_index = 3
    me = bpy.data.meshes.new('Rehal'); bm.to_mesh(me); bm.free()
    for m in (M['wood'], M['page'], M['covers'][0], M['paper']): me.materials.append(m)
    return me


def _sitter_mesh(M, name, head='kufi', teacher=False, skin='skin'):
    """a person sitting cross-legged, leaning slightly forward over a rehal; faces +y"""
    bm = bmesh.new()
    def lathe(prof, cx, cy, z0, mi, seg=20, sx=1.0, sy=1.0, lean=0.0):
        rings = []
        for r, z in prof:
            rings.append([bm.verts.new((cx + r * sx * math.cos(2 * math.pi * k / seg), cy + r * sy * math.sin(2 * math.pi * k / seg) + lean * z, z0 + z)) for k in range(seg)])
        for i in range(len(rings) - 1):
            for k in range(seg):
                bm.faces.new([rings[i][k], rings[i][(k + 1) % seg], rings[i + 1][(k + 1) % seg], rings[i + 1][k]]).material_index = mi
        if prof[-1][0] > 1e-4: bm.faces.new(rings[-1]).material_index = mi
        if prof[0][0] > 1e-4: bm.faces.new(list(reversed(rings[0]))).material_index = mi
    def limb(p0, p1, r0, r1, mi, seg=10):
        p0, p1 = Vector(p0), Vector(p1); q = (p1 - p0).to_track_quat('Z', 'Y')
        a = [bm.verts.new(p0 + q @ Vector((r0 * math.cos(2 * math.pi * k / seg), r0 * math.sin(2 * math.pi * k / seg), 0))) for k in range(seg)]
        b = [bm.verts.new(p1 + q @ Vector((r1 * math.cos(2 * math.pi * k / seg), r1 * math.sin(2 * math.pi * k / seg), 0))) for k in range(seg)]
        for k in range(seg):
            bm.faces.new([a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]]).material_index = mi
        bm.faces.new(list(reversed(a))).material_index = mi; bm.faces.new(b).material_index = mi
    def ball(c, r, mi, sz=1.0, sub=2):
        res = bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r, matrix=Matrix.Translation(c) @ Matrix.Diagonal((1, 1, sz, 1)))
        for f in {f for v in res['verts'] for f in v.link_faces}: f.material_index = mi
    T, SK, GH, SH, AG, BI, BE = 0, 1, 2, 3, 4, 5, 6
    body = BI if teacher else T
    # crossed legs: a wide low mound of cloth, knees out to the sides
    lathe([(.0, .0), (.36, .0), (.4, .06), (.36, .14), (.2, .19), (0, .2)], 0, .1, .08, T, 28, 1.0, .72)
    for sx in (-1, 1):
        ball((sx * .3, .16, .16), .1, T, .8)
    # torso: thobe (teacher wears a bisht over it)
    lathe([(.2, 0), (.21, .2), (.2, .4), (.17, .52), (.08, .58), (0, .6)], 0, -.02, .2, body, 24, 1.0, .75, lean=.12)
    if teacher:  # white thobe collar showing at the chest
        bm_box(bm, -.06, .06, .095, .13, .62, .76, T)
    # neck + head
    limb((0, .05, .76), (0, .07, .84), .05, .05, SK)
    ball((0, .09, .93), .1, SK, 1.12)
    if teacher:  # beard
        ball((0, .14, .86), .07, BE, .9)
    # arms reaching to the stand / resting on the knees
    for sx in (-1, 1):
        sh = (sx * .2, .04, .7)
        el = (sx * .24, .14, .48)
        hd = (sx * .13, .34, .42) if not teacher else (sx * .22, .3, .3)
        limb(sh, el, .065, .055, body); limb(el, hd, .055, .045, body)
        ball(hd, .045, SK, 1.0, 1)
    # headwear
    if head == 'kufi':
        lathe([(.1, 0), (.1, .05), (.07, .08), (0, .09)], 0, .09, .98, GH, 20)
    else:
        mat = SH if head == 'shemagh' else GH
        lathe([(.115, 0), (.12, .05), (.1, .1), (.05, .13), (0, .135)], 0, .085, .96, mat, 24)
        # drape over the shoulders and back
        lathe([(.12, 0), (.15, -.12), (.2, -.26), (.24, -.32)], 0, .06, 1.02, mat, 24, 1.0, .9)
        lathe([(.122, 0), (.122, .025), (0, .03)], 0, .085, 1.04, AG, 24)  # agal ring (approximate)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.shade_smooth()
    for k in ('thobe', skin, 'ghutra', 'shemagh', 'agal', 'bisht', 'beard'): me.materials.append(M[k])
    return me


def _cushion_mesh(M):
    bm = bmesh.new()
    res = bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=12, radius=.32)
    for v in res['verts']:
        v.co.z = max(-.06, min(.06, v.co.z * .3)) + .07
    me = bpy.data.meshes.new('Cushion'); bm.to_mesh(me); bm.free(); me.shade_smooth()
    me.materials.append(M['cushion'])
    return me


def _minbar(mq, M, x):
    bm = bmesh.new()
    n = 9; rise, run, w = .26, .32, 1.0
    yb = Y1 - .3 - n * run - .9          # bottom step position (stairs go +y)
    for i in range(n):
        y0 = yb + i * run
        bm_box(bm, x - w / 2, x + w / 2, y0, Y1 - .3, 0, (i + 1) * rise, 0)
    top = n * rise
    # side panels (triangular, girih pattern)
    for sx in (-1, 1):
        xx = x + sx * (w / 2 + .03)
        pts = [(yb - .05, 0), (Y1 - .3, 0), (Y1 - .3, top + 1.0), (yb - .05, 1.0)]
        mq.bm_prism(bm, [(p[0], p[1]) for p in pts], Vector((xx - .03, 0, 0)), Vector((0, 1, 0)), Vector((1, 0, 0)), .06, 1, 1)
    # gateway at the bottom and canopy at the top
    for sx in (-1, 1):
        bm_box(bm, x + sx * (w / 2 + .03) - .05, x + sx * (w / 2 + .03) + .05, yb - .2, yb - .1, 0, 2.6, 0)
        for sy in (Y1 - 1.25, Y1 - .4):
            bm_box(bm, x + sx * .45 - .04, x + sx * .45 + .04, sy - .04, sy + .04, top, top + 1.7, 0)
    gw = w / 2 + .03
    arc = mq.arch_outline(w - .1, 1.95, 1.2)                          # opening
    pan = [(gw + .05, 1.95), (gw + .05, 2.75), (-gw - .05, 2.75), (-gw - .05, 1.95)]
    pts = [(u, v) for (u, v) in arc[2:-1]] + pan[:1]                   # from the right spring over the apex to the left
    poly = [(-gw - .05, 1.95)] + [p for p in reversed(arc[2:-1])] + [(gw + .05, 1.95), (gw + .05, 2.75), (-gw - .05, 2.75)]
    mq.bm_prism(bm, poly, Vector((x, yb - .2, 0)), Vector((1, 0, 0)), Vector((0, 1, 0)), .1, 1, 0)
    bm_box(bm, x - gw - .12, x + gw + .12, yb - .24, yb - .06, 2.75, 2.85, 2)      # gold cornice
    for sx in (-1, 1):                                                              # post caps
        bm_box(bm, x + sx * gw - .08, x + sx * gw + .08, yb - .23, yb - .07, 2.85, 2.95, 2)
    bm_box(bm, x - .55, x + .55, Y1 - 1.35, Y1 - .3, top + 1.7, top + 1.8, 2)
    o = obj(mq, 'Minbar', bm, [M['wood'], M['door'], M['gold']])
    prof, Hh = mq.pointed_dome_profile(.2, 1.3, 10)
    mq.lathe('MinbarGateDome', prof, 24, [M['gold']], coll='Interior', center=(x, yb - .15, 2.85))
    prof, Hh = mq.pointed_dome_profile(.55, 1.3, 14)
    mq.lathe('MinbarDome', prof, 32, [M['gold']], coll='Interior', center=(x, Y1 - .82, top + 1.8))


def _chandelier(mq, M, x, y, z, ztop):
    bm = bmesh.new(); bulbs = bmesh.new()
    cylinder(bm, x, y, z + 1.4, ztop, .025, 0, 8)                       # chain
    for (r, dz, nb) in ((2.6, 0, 28), (1.8, .5, 20), (1.0, 1.0, 12)):
        tube = []
        for i in range(48):
            a = 2 * math.pi * i / 48
            tube.append([bm.verts.new((x + (r + .05 * math.cos(b)) * math.cos(a), y + (r + .05 * math.cos(b)) * math.sin(a), z + dz + .05 * math.sin(b)))
                         for b in [2 * math.pi * j / 6 for j in range(6)]])
        for i in range(48):
            for j in range(6):
                bm.faces.new([tube[i][j], tube[(i + 1) % 48][j], tube[(i + 1) % 48][(j + 1) % 6], tube[i][(j + 1) % 6]]).material_index = 0
        for k in range(nb):
            a = 2 * math.pi * k / nb
            bx, by = x + r * math.cos(a), y + r * math.sin(a)
            cylinder(bm, bx, by, z + dz, z + dz + .14, .045, 0, 8)
            bmesh.ops.create_icosphere(bulbs, subdivisions=2, radius=.07, matrix=Matrix.Translation((bx, by, z + dz + .22)))
        for k in range(6):                                              # hanging rods to the chain
            a = 2 * math.pi * k / 6
            p0 = Vector((x + r * math.cos(a), y + r * math.sin(a), z + dz)); p1 = Vector((x, y, z + 1.4))
            d = (p1 - p0); q = d.to_track_quat('Z', 'Y')
            ring0 = [bm.verts.new(p0 + q @ Vector((.012 * math.cos(t), .012 * math.sin(t), 0))) for t in [2 * math.pi * j / 6 for j in range(6)]]
            ring1 = [bm.verts.new(p1 + q @ Vector((.012 * math.cos(t), .012 * math.sin(t), 0))) for t in [2 * math.pi * j / 6 for j in range(6)]]
            for j in range(6):
                bm.faces.new([ring0[j], ring0[(j + 1) % 6], ring1[(j + 1) % 6], ring1[j]]).material_index = 0
    obj(mq, 'Chandelier', bm, [M['gold']], smooth=True)
    obj(mq, 'ChandelierBulbs', bulbs, [M['bulb']], smooth=True)


def _lights(mq, M, zd, Hd):
    sc = bpy.context.scene
    w = bpy.data.worlds.new('InteriorWorld'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (*mq.srgb('#fff1dc'), 1)
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = .3
    def light(name, kind, loc, energy, col=(1.0, .86, .66), size=.5, rot=None, shape=None, sx=1, sy=1):
        ld = bpy.data.lights.new(name, kind); ld.energy = energy; ld.color = col
        if kind == 'AREA':
            ld.shape = shape or 'RECTANGLE'; ld.size = sx; ld.size_y = sy
        else:
            ld.shadow_soft_size = size
        o = bpy.data.objects.new(name, ld); o.location = loc
        if rot: o.rotation_euler = rot
        mq.link(o, 'Interior'); return o
    light('Chand', 'POINT', (0, CY, 5.9), 2600, size=1.4)
    light('DomeWash', 'POINT', (0, CY, zd + 1.2), 1600, col=(1.0, .9, .74), size=2.0)
    # daylight coming in through the side and back windows (soft area lights just inside each opening)
    for side in (-1, 1):
        for y in (4.7, 8.5, 11.5, 15.3):
            light(f'Win{side}{y}', 'AREA', (side * (HX - .15), y, 2.6), 420, col=(1.0, .9, .76),
                  rot=(0, side * math.radians(90), 0), shape='RECTANGLE', sx=2.6, sy=1.6)
    for x in (-7.2, -3.6, 3.6, 7.2):
        light(f'WinB{x}', 'AREA', (x, Y1 - .15, 2.6), 380, col=(1.0, .9, .76), rot=(math.radians(-90), 0, 0), sx=1.6, sy=2.6)
    for x in (-6.5, 0, 6.5):
        light(f'Door{x}', 'AREA', (x, Y0 + .2, 2.0), 600, col=(1.0, .93, .82), rot=(math.radians(90), 0, 0), sx=2.2, sy=3.0)
    for side in (-1, 1):  # aisle lanterns
        for y in (Y0 + 2.85, Y0 + 6.65, Y0 + 10.45, Y0 + 13.3):
            light(f'Lan{side}{y}', 'POINT', (side * (BAY + 2.05), y, 5.3), 90, col=(1.0, .76, .45), size=.15)
    light('MihrabGlow', 'POINT', (0, Y1 - .5, 2.4), 120, col=(1.0, .8, .55), size=.3)
