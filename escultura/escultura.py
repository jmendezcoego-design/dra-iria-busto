"""Escultura de la marca: membranas anidadas, abiertas en sección.

Uso:  python escultura.py --shot hero --out hero.png --w 1600 --h 1600 --samples 160 [--orbit 0]
Requiere Python 3.13 y `pip install bpy numpy`.
"""
import argparse, math, sys
import bpy, numpy as np
from mathutils import Vector

ap = argparse.ArgumentParser()
ap.add_argument('--shot', default='hero')
ap.add_argument('--out', required=True)
ap.add_argument('--w', type=int, default=800)
ap.add_argument('--h', type=int, default=800)
ap.add_argument('--samples', type=int, default=64)
ap.add_argument('--glb', default='', help='exporta el modelo en vez de renderizar')
ap.add_argument('--placa', action='store_true', help='solo el escenario, sin la pieza')
ap.add_argument('--orbit', type=float, default=0.0, help='grados de giro de cámara')
a = ap.parse_args()

def lin(h):
    c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

# ---------- materiales ----------
def glass(name, tint, density, rough=.06, trans=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(tint) if a.glb else (1, 1, 1, 1)
    b.inputs['Transmission Weight'].default_value = trans
    b.inputs['Roughness'].default_value = rough
    b.inputs['IOR'].default_value = 1.42
    v = nt.nodes.new('ShaderNodeVolumeAbsorption')
    v.inputs['Color'].default_value = lin(tint)
    v.inputs['Density'].default_value = density
    nt.links.new(v.outputs[0], nt.nodes['Material Output'].inputs['Volume'])
    return m

def solid(name, col, rough=.35, sss=0.0, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(col)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Subsurface Weight'].default_value = sss
    b.inputs['Subsurface Radius'].default_value = (.3, .15, .15)
    b.inputs['Coat Weight'].default_value = coat
    return m

def oro(rough=.24):
    m = solid('oro', 'CFA765', rough=rough)
    m.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = 1
    return m
ORO = oro()

# ---------- geometría ----------
AXIS = Vector((-.50, -.62, .60)).normalized()     # hacia dónde se abre la pieza
BODEGON = a.shot in ('perlas', 'dialogo', 'hematies', 'fibras', 'colageno', 'uvas', 'equipo')

def shell(i, r, opening, wave, thick, mat, rim, axis=None, at=(0, 0, 0)):
    """Membrana: esfera deformada, abierta con un borde ondulado."""
    eje = axis or AXIS
    rot = Vector((0, 0, 1)).rotation_difference(eje).to_matrix()
    nu, nv = (120, 52) if a.glb else (220, 110)
    ph = np.linspace(0, 2 * np.pi, nu, endpoint=False)
    edge = opening + wave * (np.sin(2 * ph + .55 * i) * .6 + np.sin(3 * ph - .8 * i + 1) * .4)
    vs = []
    for j in range(nv):
        t = (j / (nv - 1))
        th = edge + (np.pi - .012 - edge) * t
        x, y, z = np.sin(th) * np.cos(ph), np.sin(th) * np.sin(ph), np.cos(th)
        d = (1 + .085 * np.sin(2.1 * x + 1.3 * i * .35 + 1.7 * z) + .075 * np.sin(2.6 * y - 1.4 * z + .3 * i)
             + .035 * np.cos(3.2 * z + 1.5 * x))
        flare = 1 + .09 * np.exp(-t * 9)          # el borde se abre ligeramente
        R = r * d * flare
        vs.append(np.stack([R * x, R * y, R * z * 1.10], 1))
    V = np.concatenate(vs)
    V = V @ np.array(rot).T
    V += np.array(eje) * (-.07 * (r - .6)) + np.array(at)
    F = [((j + 1) * nu + k, (j + 1) * nu + (k + 1) % nu, j * nu + (k + 1) % nu, j * nu + k)
         for j in range(nv - 1) for k in range(nu)]
    F.append(tuple((nv - 1) * nu + k for k in reversed(range(nu))))
    me = bpy.data.meshes.new(f'm{i}'); me.from_pydata(V.tolist(), [], F); me.validate()
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    o = bpy.data.objects.new(f'membrana{i}', me); sc.collection.objects.link(o)
    s = o.modifiers.new('grosor', 'SOLIDIFY'); s.thickness = thick; s.offset = 0; s.use_rim = True; s.material_offset_rim = 1
    b = o.modifiers.new('canto', 'BEVEL'); b.width = thick * .45; b.segments = 2 if a.glb else 4; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(50)
    o.data.materials.append(mat); o.data.materials.append(rim)
    return o

capas = [  # radio, apertura, onda, grosor, color, densidad
    (1.50, 1.42, .20, .060, 'DCE8F2', 2.4),
    (1.27, 1.22, .19, .056, 'BFD3E6', 3.0),
    (1.05, 1.06, .18, .052, '9DB9D4', 3.8),
    (.84,  .92, .17, .048, '7596BB', 4.6),
    (.64,  .80, .16, .044, '50709B', 5.6),
]
def escultura():
    for i, (r, op, wv, th, col, den) in enumerate(capas):
        shell(i, r, op, wv, th, glass(f'g{i}', col, den, rough=.10 if i % 2 == 0 else .04),
              ORO)

    # núcleo
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=64, radius=.33, location=AXIS * .03)
    n = bpy.context.object; bpy.ops.object.shade_smooth(); n.scale = (1, .96, .93)
    n.data.materials.append(solid('nucleo', '13294B', rough=.25, coat=.6))
    return n

if not BODEGON: n = escultura()

# ---------- escenario ----------
FONDO = 'E4ECF3'
MURO = solid('muro', FONDO, rough=.9)
# suelo y fondo continuos (ciclorama)
prof = [(-14, 0), (5, 0)] + [(5 + 3 * math.sin(t), 3 - 3 * math.cos(t)) for t in np.linspace(0, math.pi / 2, 24)] + [(8, 16)]
Z0 = -2.15
vs = [(x, y, z + Z0) for y, z in prof for x in (-40, 40)]
fs = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(prof) - 1)]
me = bpy.data.meshes.new('ciclorama'); me.from_pydata(vs, [], fs)
me.polygons.foreach_set('use_smooth', [True] * len(fs))
o = bpy.data.objects.new('ciclorama', me); sc.collection.objects.link(o); o.data.materials.append(MURO)
if not BODEGON:
    # plinto de piedra
    bpy.ops.mesh.primitive_cylinder_add(vertices=160, radius=1.95, depth=.62, location=(0, 0, Z0 + .31))
    pl = bpy.context.object; bpy.ops.object.shade_smooth()
    bv = pl.modifiers.new('b', 'BEVEL'); bv.width = .035; bv.segments = 4; bv.limit_method = 'ANGLE'
    pl.data.materials.append(solid('piedra', 'D3DEE8', rough=.75))
    # la pieza descansa sobre el plinto
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    pieza = [x for x in sc.objects if x.name.startswith('membrana')] + [n]
    zmin = min((x.matrix_world @ v.co).z for x in pieza[:-1] for v in x.evaluated_get(dg).data.vertices)
    for x in pieza: x.location.z += (Z0 + .62) - zmin - .004

else:
    def bola(x, y, r, m):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=40 if a.glb else 64, ring_count=24 if a.glb else 40, radius=r, location=(x, y, Z0 + r))
        bpy.ops.object.shade_smooth(); bpy.context.object.data.materials.append(m)
    if a.shot == 'perlas':        # una entre muchas: riesgo absoluto
        claro = glass('perla', 'BCD2E6', 2.4, rough=.12); oscuro = solid('una', '13294B', rough=.25, coat=.6)
        for i in range(-7, 8):
            for j in range(-5, 9):
                bola(i * .62 + (j % 2) * .31, j * .54, .235, oscuro if (i, j) == (1, 1) else claro)
    def malla(nombre, V, F, m):
        me = bpy.data.meshes.new(nombre); me.from_pydata([tuple(map(float, v)) for v in V], [], F); me.validate()
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        o = bpy.data.objects.new(nombre, me); sc.collection.objects.link(o); o.data.materials.append(m); return o
    def tubo(puntos, r, m):
        c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 8; c.use_fill_caps = True
        sp = c.splines.new('NURBS'); sp.points.add(len(puntos) - 1); sp.use_endpoint_u = True; sp.order_u = 4
        for q, xyz in zip(sp.points, puntos): q.co = (*xyz, 1)
        o = bpy.data.objects.new('t', c); sc.collection.objects.link(o); o.data.materials.append(m)
    if a.shot == 'hematies':      # glóbulos rojos; solo algunos llevan hierro (oro)
        g = glass('hematie', 'A9C3DC', 1.9, rough=.08); rng = np.random.default_rng(4)
        nu, nv = (56, 18) if a.glb else (96, 28)
        rr = np.sin(np.linspace(0, np.pi / 2, nv))
        h = np.sqrt(np.clip(1 - rr ** 2, 0, 1)) * (.207 + 2.0 * rr ** 2 - 1.12 * rr ** 4) * .36
        for i in range(-3, 4):
            for j in range(-2, 5):
                x, y = i * 1.28 + (j % 2) * .64 + rng.uniform(-.07, .07), j * 1.1 + rng.uniform(-.07, .07)
                perfil = [(q, z) for q, z in zip(rr, h)] + [(q, -z) for q, z in zip(rr[-2::-1], h[-2::-1])]
                V = [(q * .56 * np.cos(t), q * .56 * np.sin(t), z) for q, z in perfil for t in np.linspace(0, 2 * np.pi, nu, endpoint=False)]
                F = [((k + 1) * nu + l, (k + 1) * nu + (l + 1) % nu, k * nu + (l + 1) % nu, k * nu + l) for k in range(len(perfil) - 1) for l in range(nu)]
                o = malla('h', V, F, g)
                bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
                bpy.ops.mesh.remove_doubles(threshold=.0005); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); o.select_set(False)
                o.location = (x, y, Z0 + .27); o.rotation_euler = (rng.uniform(-.2, .2), rng.uniform(-.2, .2), 0)
                if (i, j) in ((0, 0), (-1, 2), (2, 1)):
                    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=32, radius=.125, location=(x, y, Z0 + .27 + .165))
                    bpy.ops.object.shade_smooth(); bpy.context.object.data.materials.append(ORO)
    if a.shot == 'fibras':        # vientre muscular con tendones de oro, que libera mensajeras
        azul = [glass(f'fi{k}', c, d, rough=.10) for k, (c, d) in enumerate((('DCE8F2', 1.6), ('BFD3E6', 2.0), ('9DB9D4', 2.4)))]
        haz = [(0, 0)] + [(.5 * math.cos(t), .5 * math.sin(t)) for t in np.linspace(0, 2 * np.pi, 7)[:-1]] + [(.98 * math.cos(t), .98 * math.sin(t)) for t in np.linspace(.13, 2 * np.pi + .13, 13)[:-1]]
        perfil = lambda x: .16 + .84 * max(0, math.cos(x / 2.75 * math.pi / 2)) ** 1.15
        for k, (y, z) in enumerate(haz):
            c = bpy.data.curves.new('f', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = .245; c.bevel_resolution = 8; c.resolution_u = 16
            sp = c.splines.new('NURBS'); xs = np.linspace(-2.7, 2.7, 18); sp.points.add(len(xs) - 1); sp.use_endpoint_u = True; sp.order_u = 4
            for q, x in zip(sp.points, xs):
                e = perfil(x); g_ = .35 * x * .5; q.co = (x, e * (y * math.cos(g_) - z * math.sin(g_)), Z0 + 1.22 + e * (y * math.sin(g_) + z * math.cos(g_)), 1); q.radius = e
            o = bpy.data.objects.new('f', c); sc.collection.objects.link(o); o.data.materials.append(azul[k % 3])
        for sg in (-1, 1): tubo([(sg * x, 0, Z0 + 1.22 - .32 * max(0, x - 2.45) ** 1.4) for x in np.linspace(2.45, 4.6, 8)], .235, ORO)
        for x, y, r in ((.3, -1.75, .15), (1.1, -1.5, .1), (1.55, -2.15, .19), (2.5, -1.7, .12), (-.5, -2.2, .1)): bola(x, y, r, ORO)
    if a.shot == 'colageno':      # fibras paralelas «enganchadas» por puentes de oro
        g = [glass(f'co{k}', c, d, rough=.08) for k, (c, d) in enumerate((('DCE8F2', 2.0), ('BFD3E6', 2.6), ('9DB9D4', 3.0)))]
        f = lambda x, k: k * .62 + .16 * math.sin(x * 1.1 + k * .5)
        for k in range(-4, 7): tubo([(x, f(x, k), Z0 + .24) for x in np.linspace(-6, 6, 40)], .2, g[k % 3])
        for x, k in ((-1.1, -1), (.6, 0), (-.4, 1), (1.7, -2), (1.5, 2), (-1.9, 2), (.2, -3), (2.6, 0)):
            y1, y2 = f(x, k), f(x + .12, k + 1); tubo([(x, y1, Z0 + .43), (x + .03, y1 + .1, Z0 + .52), (x + .09, y2 - .1, Z0 + .52), (x + .12, y2, Z0 + .43)], .055, ORO)
    if a.shot == 'uvas':          # entera y, al lado, en cuartos a lo largo
        g = glass('uva', '9DB9D4', .75, rough=.07); R, L = .72, 1.0
        bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=80, radius=1, location=(-1.45, .1, Z0 + R))
        u = bpy.context.object; u.scale = (L, R, R); u.rotation_euler = (0, 0, .5); bpy.ops.object.shade_smooth(); u.data.materials.append(g)
        for (x, y, gz) in ((.55, -.45, .35), (1.65, -.6, .1), (.95, .75, .5), (2.1, .55, .25)):
            nt, np_ = 40, 60
            V = [(L * math.cos(p_), R * math.sin(p_) * math.cos(t), R * math.sin(p_) * math.sin(t)) for t in np.linspace(math.pi / 4, 3 * math.pi / 4, nt) for p_ in np.linspace(0, math.pi, np_)]
            F = [(i * np_ + k, i * np_ + k + 1, (i + 1) * np_ + k + 1, (i + 1) * np_ + k) for i in range(nt - 1) for k in range(np_ - 1)]
            F += [tuple(range(np_)), tuple((nt - 1) * np_ + k for k in reversed(range(np_)))]
            o = malla('cuarto', V, F, g)
            bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
            bpy.ops.mesh.remove_doubles(threshold=.0005); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); o.select_set(False)
            es = o.modifiers.new('e', 'EDGE_SPLIT'); es.split_angle = math.radians(40)
            o.data.materials[0] = g; o.rotation_euler = (math.radians(-45), 0, gz); o.location = (x, y, Z0 + .01)
    if a.shot == 'equipo':        # muchas personas distintas; cada una con su núcleo de oro
        vs = [glass(f'eq{k}', c, d, rough=.05) for k, (c, d) in enumerate((('DCE8F2', .5), ('BFD3E6', .7), ('9DB9D4', .8)))]
        for k, (x, y, r) in enumerate(((-2.55, .5, .8), (-1.15, -.55, .62), (-.55, 1.15, 1.02), (.6, -.5, .78), (1.75, .75, .9), (2.35, -.85, .55), (3.35, .3, .68), (-2.75, -1.0, .45))):
            for rad, m in ((r, vs[k % 3]), (r * .3, ORO)):
                bpy.ops.mesh.primitive_uv_sphere_add(segments=64 if a.glb else 128, ring_count=40 if a.glb else 64, radius=rad, location=(x, y, Z0 + r))
                bpy.ops.object.shade_smooth(); bpy.context.object.data.materials.append(m)
    if a.shot == 'dialogo':       # dos formas que se escuchan
        for k, sx in enumerate((-1, 1)):
            eje = Vector((-sx * .72, -.52, .34)).normalized()
            for i in ((0, 2) if k else (1, 3)):
                r = capas[i][0] * (.78 if k else .82)
                shell(i + 10 * k, r, capas[i][1], .16, .05, glass(f'e{k}{i}', capas[i][4], capas[i][5], rough=.06),
                      ORO, axis=eje, at=(sx * 1.32, 0, Z0 + (1.27 if k else 1.12)))

PIEZA = [x for x in sc.objects if x.name.split('.')[0] not in ('ciclorama', 'Cylinder')]
if a.glb:
    import addon_utils
    addon_utils.enable('io_scene_gltf2')
    for x in sc.objects: x.select_set(x in PIEZA)
    bpy.ops.export_scene.gltf(filepath=a.out, export_format='GLB', use_selection=True, export_apply=True, export_texcoords=False, export_animations=False)
    sys.exit(0)
if a.placa:
    for x in PIEZA:
        x.visible_camera = False                  # en la portada deja su sombra
        if BODEGON: x.hide_render = True

def area(loc, size, power, col=(1, 1, 1), target=(0, 0, 0), sy=None):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = power; l.color = col; l.size = size
    if sy: l.shape = 'RECTANGLE'; l.size_y = sy
    o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o
area((-4.5, 1.8, 5.2), 2.6, 430, (1, .97, .94))                 # principal, casi a contraluz
area((4.5, -4.0, 3.5), 3.5, 90, (.96, .95, 1))                 # relleno
area((-5, -3, 1.2), .5, 90, (1, 1, 1), sy=4)                    # filo vertical

w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = lin('EAF0F7')
w.node_tree.nodes['Background'].inputs[1].default_value = .62

# ---------- cámara ----------
SHOTS = {  # azimut, elevación, distancia, focal, objetivo
    'hero':   (-90, 10, 17.5, 80, (0, 0, -.22)),
    'retrato': (-90, 10, 14.5, 80, (0, 0, -.22)),
    'perlas': (-90, 34, 11, 85, (.35, .9, Z0 + .2)),
    'hematies': (-90, 38, 11, 85, (.3, .9, Z0 + .3)),
    'fibras': (-90 + 16, 20, 15.5, 85, (.3, -.3, Z0 + .95)),
    'colageno': (-90 + 12, 44, 10, 85, (.2, .5, Z0 + .3)),
    'uvas': (-90, 24, 13, 85, (.15, 0, Z0 + .45)),
    'equipo': (-90, 17, 17, 85, (.25, 0, Z0 + .75)),
    'dialogo': (-90, 13, 14, 85, (0, 0, Z0 + 1.1)),
    'macro1': (-90 + 26, 34, 5.0, 85, (.35, -.55, .45)),
    'macro2': (-90 - 38, 12, 5.2, 85, (-.75, -.2, .25)),
    'macro3': (-90 + 40, 62, 5.4, 85, (.1, -.1, .5)),
    'macro4': (-90 + 74, 16, 5.6, 85, (.85, -.15, .1)),
}
az, el, dist, foc, tgt = SHOTS[a.shot]
az, el = math.radians(az + a.orbit), math.radians(el)
c = bpy.data.cameras.new('c'); c.lens = foc
co = bpy.data.objects.new('c', c); sc.collection.objects.link(co); sc.camera = co
T = Vector(tgt)
co.location = T + dist * Vector((math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el)))
co.rotation_euler = (T - co.location).to_track_quat('-Z', 'Y').to_euler()
if a.shot == 'hero': c.shift_x = -.2            # deja aire a la izquierda para el titular
if a.shot.startswith('macro') or a.shot in ('perlas', 'hematies', 'colageno'):
    c.dof.use_dof = True; c.dof.focus_distance = dist - (.0 if BODEGON else .7); c.dof.aperture_fstop = 1.0 if BODEGON else 1.6

# ---------- render ----------
sc.render.engine = 'CYCLES'
cy = sc.cycles
cy.device = 'CPU'; cy.samples = a.samples; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .02
cy.use_denoising = True; cy.denoiser = 'OPENIMAGEDENOISE'
cy.max_bounces = 20; cy.transmission_bounces = 20; cy.transparent_max_bounces = 20; cy.diffuse_bounces = 3; cy.volume_bounces = 0
cy.caustics_refractive = True; cy.blur_glossy = 1.0; cy.sample_clamp_indirect = 6
sc.view_settings.view_transform = 'Standard'
sc.render.resolution_x, sc.render.resolution_y = a.w, a.h
sc.render.image_settings.file_format = 'PNG'
sc.render.filepath = a.out
bpy.ops.render.render(write_still=True)
