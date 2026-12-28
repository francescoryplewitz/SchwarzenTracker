# Start page image: a dark gym with the athletes of the old app icon as a neon sign
# blender -b --factory-startup -P scene.py -- <scale%> <samples>   writes app/src/assets/start.webp
import bpy, math, sys, os
import numpy as np
from mathutils import Vector

here = os.path.dirname(os.path.abspath(__file__))
scale, samples = sys.argv[sys.argv.index('--') + 1:][:2]

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c] + [1]

def material(name, color, metallic, rough, bump=0, bump_scale=200, stretch=(1, 1, 1), rough_var=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = color
    b.inputs['Metallic'].default_value = metallic
    b.inputs['Roughness'].default_value = rough
    if bump or rough_var:
        tc = nt.nodes.new('ShaderNodeTexCoord')
        mp = nt.nodes.new('ShaderNodeMapping')
        mp.inputs['Scale'].default_value = stretch
        n = nt.nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = bump_scale
        n.inputs['Detail'].default_value = 6
        nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
        nt.links.new(mp.outputs['Vector'], n.inputs['Vector'])
        if bump:
            bp = nt.nodes.new('ShaderNodeBump')
            bp.inputs['Strength'].default_value = bump
            bp.inputs['Distance'].default_value = .001
            nt.links.new(n.outputs[0], bp.inputs['Height'])
            nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
        if rough_var:
            n2 = nt.nodes.new('ShaderNodeTexNoise')
            n2.inputs['Scale'].default_value = 14
            n2.inputs['Detail'].default_value = 8
            r = nt.nodes.new('ShaderNodeMapRange')
            r.inputs['From Min'].default_value = .3
            r.inputs['From Max'].default_value = .7
            r.inputs['To Min'].default_value = rough - rough_var
            r.inputs['To Max'].default_value = rough + rough_var
            nt.links.new(tc.outputs['Object'], n2.inputs['Vector'])
            nt.links.new(n2.outputs[0], r.inputs['Value'])
            nt.links.new(r.outputs[0], b.inputs['Roughness'])
    return m

IRON = material('iron', srgb('1B232C'), .75, .5, bump=.55, bump_scale=420, rough_var=.12)
STEEL = material('steel', srgb('B9C2CC'), 1, .24, bump=.12, bump_scale=60, stretch=(40, 1, 40), rough_var=.08)
KNURL = material('knurl', srgb('7E8894'), 1, .3, rough_var=.06)
MINT = material('mint', srgb('00A884'), .1, .38, bump=.1, bump_scale=500)

def mesh_grid(name, co, rows, cols, mat, smooth=True):
    # closed around the columns
    i = np.arange((rows - 1) * cols)
    r, c = i // cols, i % cols
    n = (c + 1) % cols
    quads = np.stack([r * cols + c, r * cols + n, (r + 1) * cols + n, (r + 1) * cols + c], 1)
    me = bpy.data.meshes.new(name)
    me.from_pydata(co.tolist(), [], quads.tolist())
    me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons))
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    return ob

def lathe(name, profile, mat, y=0, seg=360, bevel=.0012):
    # profile: (radius, y) around the Y axis; corners get bevelled by a modifier
    a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
    co = np.concatenate([np.stack([r * np.cos(a), np.full(seg, yy + y), r * np.sin(a)], 1) for r, yy in profile])
    ob = mesh_grid(name, co, len(profile), seg, mat)
    if bevel:
        b = ob.modifiers.new('b', 'BEVEL')
        b.width = bevel
        b.segments = 3
        b.angle_limit = math.radians(25)
    ob.modifiers.new('n', 'WEIGHTED_NORMAL')
    return ob

def plate(y, R=.225, T=.05, ring=True):
    f = -T / 2
    lathe('plate', [(.0258, -f), (.0258, f - .004), (.052, f - .004), (.058, f + .012), (.150, f + .012), (.158, f + .003),
                    (.164, f + .003), (.164, f + .007), (.176, f + .007), (.176, f + .003), (.182, f), (R - .006, f), (R, f + .006), (R, -f - .006), (R - .006, -f), (.0258, -f)], IRON, y)
    if ring:
        lathe('ring', [(.1645, f + .008), (.1645, f + .0035), (.1755, f + .0035), (.1755, f + .008)], MINT, y, bevel=.0008)

def knurled(y0, y1, r=.0145, pitch=.0034, depth=.0009):
    rows = int((y1 - y0) / .00028)
    cols = 420
    y = np.linspace(y0, y1, rows)[:, None]
    a = np.linspace(0, 2 * np.pi, cols, endpoint=False)[None, :]
    k = round(2 * np.pi * r / pitch)
    u = a * k / (2 * np.pi) + y / pitch
    v = a * k / (2 * np.pi) - y / pitch
    tri = lambda t: np.abs((t % 1) - .5) * 2
    h = np.minimum(1 - tri(u) ** 3, 1 - tri(v) ** 3)
    rr = r - depth + depth * h
    co = np.stack([rr * np.cos(a), np.broadcast_to(y, rr.shape), rr * np.sin(a)], 2).reshape(-1, 3)
    mesh_grid('knurl', co, rows, cols, KNURL, smooth=False)

def area(name, loc, target, sx, sy, power, color='FFFFFF'):
    l = bpy.data.lights.new(name, 'AREA')
    l.shape = 'RECTANGLE'
    l.size, l.size_y, l.energy = sx, sy, power
    l.color = srgb(color)[:3]
    ob = bpy.data.objects.new(name, l)
    scene.collection.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()

def camera(loc, target, lens, fstop, focus, shift_y=0, roll=0):
    c = bpy.data.cameras.new('cam')
    c.lens = lens
    c.sensor_fit = 'HORIZONTAL'
    c.clip_start = .01
    c.shift_y = shift_y
    c.dof.use_dof = True
    c.dof.aperture_fstop = fstop
    c.dof.focus_distance = (Vector(focus) - Vector(loc)).length
    ob = bpy.data.objects.new('cam', c)
    scene.collection.objects.link(ob)
    ob.location = loc
    q = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y')
    ob.rotation_euler = q.to_euler()
    if roll:
        ob.rotation_euler.rotate_axis('Z', math.radians(roll))
    scene.camera = ob

def box(name, size, loc, mat, bevel=.004):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    ob = bpy.context.object
    ob.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    ob.data.materials.append(mat)
    b = ob.modifiers.new('b', 'BEVEL')
    b.width, b.segments = bevel, 3
    return ob

def nodes(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, m.node_tree, next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')

def wall_material():
    m, nt, b = nodes('brick')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Rotation'].default_value = (math.pi / 2, 0, 0)
    br = nt.nodes.new('ShaderNodeTexBrick')
    br.inputs['Scale'].default_value = 1
    br.inputs['Brick Width'].default_value = .25
    br.inputs['Row Height'].default_value = .078
    br.inputs['Mortar Size'].default_value = .007
    br.inputs['Mortar Smooth'].default_value = .35
    br.inputs['Color1'].default_value = srgb('55616E')
    br.inputs['Color2'].default_value = srgb('3B4651')
    br.inputs['Mortar'].default_value = srgb('2A333C')
    n = nt.nodes.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value = 28
    n.inputs['Detail'].default_value = 10
    mix = nt.nodes.new('ShaderNodeMath')
    mix.operation = 'MULTIPLY_ADD'
    mix.inputs[1].default_value = -1.0
    add = nt.nodes.new('ShaderNodeMath')
    add.operation = 'MULTIPLY'
    add.inputs[1].default_value = .55
    bp = nt.nodes.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = .9
    bp.inputs['Distance'].default_value = .012
    L = nt.links.new
    L(tc.outputs['Object'], mp.inputs['Vector'])
    L(mp.outputs['Vector'], br.inputs['Vector'])
    L(tc.outputs['Object'], n.inputs['Vector'])
    L(n.outputs[0], add.inputs[0])
    L(br.outputs['Fac'], mix.inputs[0])
    L(add.outputs[0], mix.inputs[2])
    L(mix.outputs[0], bp.inputs['Height'])
    L(bp.outputs['Normal'], b.inputs['Normal'])
    L(br.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .55
    return m

def neon_material(strength):
    m, nt, b = nodes('neon')
    img = nt.nodes.new('ShaderNodeTexImage')
    img.image = bpy.data.images.load(os.path.join(here, 'lines.png'))
    img.image.alpha_mode = 'CHANNEL_PACKED'
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = (.0, .82, .50, 1)
    em.inputs['Strength'].default_value = strength
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    mx = nt.nodes.new('ShaderNodeMixShader')
    out_node = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    L = nt.links.new
    L(img.outputs['Alpha'], mx.inputs[0])
    L(tr.outputs[0], mx.inputs[1])
    L(em.outputs[0], mx.inputs[2])
    L(mx.outputs[0], out_node.inputs['Surface'])
    return m

FLOOR = material('floor', srgb('1C232B'), 0, .3, bump=.35, bump_scale=160, rough_var=.05)

# room: camera looks along +Y at the wall
WALL = 3.0
box('wall', (9, .2, 7), (0, WALL + .1, 3), wall_material(), 0.001)
box('floor', (9, 9, .1), (0, 0, -.05), FLOOR, .001)

SIGN_W, SIGN_Z = 2.42, 1.72
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, WALL - .07, SIGN_Z), rotation=(math.pi / 2, 0, 0))
sign = bpy.context.object
sign.scale = (SIGN_W, SIGN_W * 669 / 685, 1)
sign.data.materials.append(neon_material(7))

# name below the athletes as outline tubes
cu = bpy.data.curves.new('title', 'FONT')
cu.body, cu.font = 'SCHWARZENTRACKER', bpy.data.fonts.load(os.path.join(here, 'BarlowCondensed-SemiBold.ttf'))
cu.align_x = cu.align_y = 'CENTER'
cu.space_character = 1.2
name = bpy.data.objects.new('title', cu)
scene.collection.objects.link(name)
bpy.context.view_layer.update()
cu.size = 2.36 / name.dimensions.x
cu.fill_mode, cu.bevel_depth, cu.bevel_resolution = 'NONE', .0042, 3
tube, nt, _ = nodes('title')
em = nt.nodes.new('ShaderNodeEmission')
em.inputs['Color'].default_value = (.0, .82, .50, 1)
em.inputs['Strength'].default_value = 9
nt.links.new(em.outputs[0], next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL').inputs['Surface'])
cu.materials.append(tube)
name.location = (0, WALL - .07, .53)
name.rotation_euler = (math.pi / 2, 0, 0)

# loaded barbell on the floor
before = set(bpy.data.objects)
knurled(-.655, .655, pitch=.0034, depth=.0007)
for s in (-1, 1):
    lathe('collar', [(.0145, s * .655), (.038, s * .655), (.038, s * .685), (.025, s * .685), (.025, s * 1.08), (.0001, s * 1.08)], STEEL, bevel=.0008)
plate(-.715)
plate(-.768)
plate(.715)
plate(.768)
bar = bpy.data.objects.new('bar', None)
scene.collection.objects.link(bar)
for ob in set(bpy.data.objects) - before - {bar}:
    ob.parent = bar
bar.location = (.21, 2.22, .225)
bar.rotation_euler = (0, math.radians(12), math.radians(-58))

# the wall takes more of the neon than the thin tubes alone give
for x, z, p in ((-.55, 2.0, 17), (.5, 1.9, 17), (0, 1.3, 13)):
    l = bpy.data.lights.new('wash', 'POINT')
    l.energy, l.shadow_soft_size, l.color = p, .12, (.0, .85, .55)
    ob = bpy.data.objects.new('wash', l)
    scene.collection.objects.link(ob)
    ob.location = (x, WALL - .28, z)
    ob.visible_camera = False
    ob.visible_glossy = False
area('top', (-1.0, .5, 2.6), (.1, 2.0, .2), .3, 1.4, 34, 'DCE8FF')
area('rim', (1.9, 1.0, 1.4), (-.2, 1.8, .2), .12, 1.2, 60, 'DCE8FF')
area('edge', (-1.7, 1.6, 1.3), (-.2, 1.9, .25), .1, 1.0, 30, 'DCE8FF')
# the cool lights shape only barbell and floor, the wall belongs to the neon
lit = bpy.data.collections.new('lit')
for ob in scene.objects:
    if ob.type == 'MESH' and ob.name not in ('Cube', sign.name):
        lit.objects.link(ob)
for name in ('top', 'rim', 'edge'):
    bpy.data.objects[name].light_linking.receiver_collection = lit
camera((0, -.05, 1.52), (0, 3, 1.52), 38, 5.6, (0, 2.0, 1.5), shift_y=-.47)

w = bpy.data.worlds.new('w')
scene.world = w
w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
bg.inputs[0].default_value = srgb('5B6B7D')
bg.inputs[1].default_value = .012
scene.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'METAL'
prefs.get_devices()
for d in prefs.devices:
    d.use = True
scene.cycles.device = 'GPU'
scene.cycles.samples = int(samples)
scene.cycles.use_denoising = True
scene.render.film_transparent = False
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.render.resolution_x, scene.render.resolution_y = 1206, 2622
scene.render.resolution_percentage = int(scale)
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.filepath = os.path.join(here, 'start.png')
bpy.ops.render.render(write_still=True)

# bloom of the neon tubes
im = bpy.data.images.load(scene.render.filepath)
W, H = im.size
a = np.array(im.pixels[:], np.float64).reshape(H, W, 4)
hot = np.clip(a[..., 1] - .55, 0, 1)[..., None] * a[..., :3]
fy, fx = np.fft.fftfreq(H)[:, None], np.fft.fftfreq(W)[None]
glow = 0
for sigma, gain in ((.008, .55), (.03, .45), (.09, .4)):
    k = np.exp(-2 * (np.pi * sigma * W) ** 2 * (fx ** 2 + fy ** 2))
    glow = glow + gain * np.stack([np.fft.ifft2(np.fft.fft2(hot[..., c]) * k).real for c in range(3)], 2)
a[..., :3] = 1 - (1 - np.clip(a[..., :3], 0, 1)) * (1 - np.clip(glow, 0, 1))
im.pixels.foreach_set(a.astype(np.float32).ravel())
s = scene.render.image_settings
s.file_format, s.color_mode, s.quality = 'WEBP', 'RGB', 86
scene.view_settings.view_transform, scene.view_settings.look = 'Standard', 'None'
im.save_render(os.path.join(here, '../../src/assets/start.webp'), scene=scene)
os.remove(scene.render.filepath)
