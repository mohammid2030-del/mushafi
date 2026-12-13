import bpy, sys, math, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Vector
import characters as ch
out = sys.argv[-1]; view = sys.argv[-2]; CX = 1.5 if view == 'close' else 0
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
C = ch.materials()
specs = [('student', 0, 'kufi'), ('student', 1, 'ghutra'), ('student', 2, 'shemagh'), ('teacher', 1, 'shemagh')]
for i, (k, sk, hw) in enumerate(specs):
    me = ch.character(f'C{i}', k, sk, hw, 1.0 if k == 'student' else 1.25, C)
    o = bpy.data.objects.new(f'C{i}', me); o.location = (-1.5 + i * 1.0, 0, 0)
    o.rotation_euler = (0, 0, math.pi if view in ('front', 'close') else (0 if view == 'back' else math.radians(145)))
    sc.collection.objects.link(o)
fl = bpy.data.meshes.new('fl'); import bmesh; bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=10); bm.to_mesh(fl)
g = bpy.data.objects.new('floor', fl); sc.collection.objects.link(g); g.data.materials.append(ch._mat('FloorT', '#8a2a2e', .9))
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Color'].default_value = (.9, .85, .8, 1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = .6
for loc, e in (((-2, -3, 3), 600), ((3, -2, 2.5), 250), ((0, 3, 3), 300)):
    ld = bpy.data.lights.new('L', 'AREA'); ld.energy = e; ld.size = 2.5; lo = bpy.data.objects.new('L', ld); lo.location = loc; sc.collection.objects.link(lo)
    lo.rotation_euler = (Vector((0, 0, .5)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
cd = bpy.data.cameras.new('c'); cd.lens = 50; cam = bpy.data.objects.new('c', cd); sc.collection.objects.link(cam); sc.camera = cam
cam.location = (CX, -4.6 if view != 'close' else -1.6, 1.3 if view != 'close' else 1.0); cam.rotation_euler = (Vector((CX, 0, .85 if view == 'close' else .5)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
sc.render.engine = 'CYCLES'; sc.cycles.samples = int(sys.argv[-3]); sc.cycles.use_denoising = True
sc.render.resolution_x, sc.render.resolution_y = 1200, 600; sc.render.filepath = out
sc.view_settings.view_transform = 'AgX'
bpy.ops.render.render(write_still=True)
