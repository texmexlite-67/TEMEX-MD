#!/usr/bin/env python3
"""
KIFUKO / THE PUMZI CYCLE — Blender scene seed
=============================================

Builds the *skeleton* of the Kifuko production scene to the exact dimensions
specified in 07-blender-production-blueprint.md. It is a blockout/measurement
tool, not a finished asset: it does not sculpt, unwrap, texture-bake, rig or
claim any printability.

Usage
-----
    blender -b -P build_kifuko.py                # build in the open file
    blender -b -P build_kifuko.py -- --save      # build + save kifuko_master.blend
    blender -b -P build_kifuko.py -- --save --bay-cols 12 --bay-rows 3

Tested target: Blender 4.2 LTS (Cycles, Principled BSDF v2, AgX).
The material setter is name-tolerant so 3.x files still build.

TEXMEXLITE · NEXUS REALITY ENGINE
IMAGINATION -> CINEMATIC REALITY -> PHYSICAL FORM
"""

import math
import os
import sys

import bpy

# --------------------------------------------------------------------------- #
# CANON — all values in metres / frames. Do not "tidy" these numbers.
# --------------------------------------------------------------------------- #

SPAN = 1.72                  # the human unit everything is measured in
SUBCELLS = 12                # 12 x 12 sub-cells per panel  -> "a Twelve"
PANEL = SPAN * SUBCELLS      # 20.64 m
APEX = 0.14                  # 140 mm bulge pulled inward by the lamp-void
RIB_PITCH = SPAN * 6         # 10.32 m
HOOP_PITCH = RIB_PITCH * 0.8 # 8.24 m (kept as spec, not used everywhere)
RIVET_PITCH = 0.40
GALLERY_RADIUS = PANEL / 2   # 10.32 m -> 20.64 m diameter
GALLERY_LENGTH = 400.0
BAY_W = PANEL * 12           # 247.68 m
BAY_L = RIB_PITCH * 6        # 61.92 m
BAY_H = PANEL * 7            # 144.48 m (84 spans, 7 panel courses)
ROUNDHOUSE_D = RIB_PITCH * 6  # 61.92 m
BREATH_FRAMES = 240          # 10 s @ 24 fps (4 in / 1 hold / 5 out)
FPS = 24

OXIDE_MID = (0.262, 0.068, 0.023)
OXIDE_DEEP = (0.038, 0.011, 0.006)
COLD_STEEL = (0.156, 0.194, 0.216)
TALLOW = (0.480, 0.423, 0.333)
DERMIS = (0.888, 0.584, 0.392)
INK = (0.011, 0.021, 0.052)
SCAR = (0.694, 0.559, 0.436)
BRASS = (0.331, 0.196, 0.043)
AMBER = (1.000, 0.434, 0.254)
CHARTREUSE = (0.470, 0.653, 0.055)
DUST = (0.804, 0.760, 0.681)

COLLECTIONS = (
    "00_REFERENCE",
    "01_BLOCKOUT",
    "02_PRIMARY_FORMS",
    "03_SECONDARY",
    "04_MECHANICAL",
    "05_MATERIALS_LIGHTS",
    "06_CAMERAS",
    "07_PRINT_PARTS",
)


# --------------------------------------------------------------------------- #
# Small helpers
# --------------------------------------------------------------------------- #

def log(msg):
    print("[KIFUKO] %s" % msg)


def clear_scene():
    """Remove the default cube/light/camera (and anything else) safely."""
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.lights,
                  bpy.data.cameras, bpy.data.textures):
        for item in list(block):
            if item.users == 0:
                block.remove(item)


def setup_scene():
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    scene.unit_settings.length_unit = "METERS"
    scene.render.fps = FPS
    scene.frame_start = 1
    scene.frame_end = BREATH_FRAMES
    scene.render.resolution_x = 3840
    scene.render.resolution_y = 1608
    scene.render.resolution_percentage = 25  # preview; raise for finals

    # Colour management: AgX (4.0+). Look names drift between versions.
    try:
        scene.view_settings.view_transform = "AgX"
    except TypeError:
        log("AgX unavailable — leaving view transform at default")

    # Engine: Cycles for truth, Eevee Next for speed. Never sign off an Eevee frame.
    try:
        scene.render.engine = "CYCLES"
        scene.cycles.samples = 1024
        scene.cycles.use_adaptive_sampling = True
        scene.cycles.adaptive_threshold = 0.02
        scene.cycles.use_denoising = True
        scene.cycles.max_bounces = 12
        scene.cycles.transmission_bounces = 12
        scene.cycles.volume_bounces = 2
        scene.cycles.use_light_tree = True
    except (TypeError, AttributeError):
        log("Cycles settings partially unavailable in this build")

    scene.world = bpy.data.worlds.new("KIFUKO_WORLD") if not scene.world else scene.world
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.020, 0.017, 0.030, 1.0)  # violet, never black
        bg.inputs[1].default_value = 1.0
    log("scene: metric, 1 unit = 1 m, %d fps, frames 1-%d" % (FPS, BREATH_FRAMES))


def ensure_collections():
    out = {}
    root = bpy.context.scene.collection
    for name in COLLECTIONS:
        coll = bpy.data.collections.get(name)
        if coll is None:
            coll = bpy.data.collections.new(name)
        if coll.name not in [c.name for c in root.children]:
            root.children.link(coll)
        out[name] = coll
    log("collections: %d" % len(out))
    return out


def move_to(obj, coll):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    coll.objects.link(obj)
    return obj


# --------------------------------------------------------------------------- #
# Materials (values from 06-material-specifications.md)
# --------------------------------------------------------------------------- #

def _set(node, names, value):
    """Name-tolerant socket setter: Blender 3.x vs 4.0+ renamed many sockets."""
    for name in names:
        if name in node.inputs:
            node.inputs[name].default_value = value
            return True
    return False


def _principled(name, base, metallic=0.0, rough=0.5, **extra):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf is None:
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        out = nt.nodes.get("Material Output") or nt.nodes.new("ShaderNodeOutputMaterial")
        nt.links.new(bsdf.outputs[0], out.inputs[0])
    if len(base) == 3:
        base = (base[0], base[1], base[2], 1.0)
    _set(bsdf, ["Base Color"], base)
    _set(bsdf, ["Metallic"], metallic)
    _set(bsdf, ["Roughness"], rough)
    for socket, value in extra.items():
        _set(bsdf, [socket], value)
    return mat


def build_materials():
    mats = {}

    mats["oxide_steel"] = _principled(
        "KIF_oxide_steel", OXIDE_MID, metallic=0.85, rough=0.62,
        **{"IOR": 1.45})

    mats["cold_steel"] = _principled(
        "KIF_cold_steel_repair", COLD_STEEL, metallic=0.95, rough=0.42)

    mats["canvas"] = _principled(
        "KIF_tallow_canvas", TALLOW, metallic=0.0, rough=0.78,
        **{"Sheen Weight": 0.35})

    # The signature. Transmission + subsurface, and NO emission: the glow comes
    # from the brass lamps in the service void behind the membrane.
    mats["dermis"] = _principled(
        "KIF_backlit_dermis", DERMIS, metallic=0.0, rough=0.28,
        **{
            "IOR": 1.40,
            "Transmission Weight": 0.55,
            "Subsurface Weight": 0.35,
            "Subsurface Radius": (0.35, 0.12, 0.07),
            "Subsurface Scale": 0.03,
            "Coat Weight": 0.15,
            "Coat Roughness": 0.15,
        })

    mats["scar"] = _principled(
        "KIF_scar_welt", SCAR, metallic=0.0, rough=0.18,
        **{
            "Subsurface Weight": 0.50,
            "Subsurface Radius": (0.6, 0.25, 0.15),
            "Subsurface Scale": 0.02,
            "Coat Weight": 0.30,
        })

    mats["brass"] = _principled(
        "KIF_cast_brass", BRASS, metallic=1.0, rough=0.35)

    mats["ink"] = _principled(
        "KIF_iron_gall_ink", INK, metallic=0.0, rough=0.55)

    # Emissive backer = the lamp-void glow (geometry, so the light has a cause)
    backer = _principled(
        "KIF_lampvoid_emission", AMBER, metallic=0.0, rough=1.0,
        **{"Emission Color": (AMBER[0], AMBER[1], AMBER[2], 1.0),
           "Emission Strength": 3.0})
    mats["backer"] = backer

    mats["glass_vat"] = _principled(
        "KIF_algae_glass", CHARTREUSE, metallic=0.0, rough=0.10,
        **{"Transmission Weight": 0.90, "IOR": 1.33,
           "Emission Color": (0.784, 0.886, 0.290, 1.0),
           "Emission Strength": 0.35})

    mats["dust"] = _principled(
        "KIF_glass_dust", DUST, metallic=0.0, rough=0.95)

    log("materials: %d" % len(mats))
    return mats


# --------------------------------------------------------------------------- #
# Geometry
# --------------------------------------------------------------------------- #

def mesh_object(name, verts, faces, coll, mat=None, smooth=True):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.validate()
    mesh.update()
    if smooth:
        for poly in mesh.polygons:
            poly.use_smooth = True
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    if mat is not None:
        mesh.materials.append(mat)
    return obj


def build_membrane(name, coll, mat, size=PANEL, cells=SUBCELLS, res=6, apex=APEX):
    """
    One 20.64 m panel: 12 x 12 convex sub-cells. The membrane is pulled INWARD by
    the lamp-void behind it, so each sub-cell bulges into the room (+Z here).
    Stored as a shape key so the 10-second breath can drive it.
    """
    n = cells * res
    step = size / n
    half = size / 2.0
    cell = size / cells

    verts = []
    for j in range(n + 1):
        for i in range(n + 1):
            verts.append((-half + i * step, -half + j * step, 0.0))

    faces = []
    for j in range(n):
        for i in range(n):
            a = j * (n + 1) + i
            faces.append((a, a + 1, a + (n + 1) + 1, a + (n + 1)))

    obj = mesh_object(name, verts, faces, coll, mat)

    obj.shape_key_add(name="Basis", from_mix=False)
    key = obj.shape_key_add(name="Bulge", from_mix=False)

    for idx, (x, y, _z) in enumerate(verts):
        u = ((x + half) % cell) / cell
        v = ((y + half) % cell) / cell
        # sin*sin = 0 on every cell boundary (the clamp line) -> real creases
        bump = math.sin(math.pi * u) * math.sin(math.pi * v)
        r = math.hypot(x, y) / half
        falloff = max(0.0, 0.55 + 0.45 * (1.0 - r * r))
        key.data[idx].co = (x, y, apex * bump * falloff)

    key.slider_min = 0.0
    key.slider_max = 1.0
    key.value = 1.0

    # Breath driver — simple expression only (no Python auto-exec required).
    fc = key.driver_add("value")
    fc.driver.type = "SCRIPTED"
    fc.driver.expression = "0.72+0.28*(0.5+0.5*sin(2*pi*(frame-1)/240))"

    return obj


def build_frame_ring(name, coll, mat, size=PANEL, lip=0.06, depth=0.30, width=0.22):
    """The 9-bolt flange frame around a panel: four bars, chamfered by placement."""
    h = size / 2.0
    parts = []
    # local: X spans width, Y spans length, Z is the membrane normal (+Z inward)
    specs = [
        ("N", (0.0, h + width / 2.0, 0.0), (size + width * 2, width, depth)),
        ("S", (0.0, -h - width / 2.0, 0.0), (size + width * 2, width, depth)),
        ("E", (h + width / 2.0, 0.0, 0.0), (width, size, depth)),
        ("W", (-h - width / 2.0, 0.0, 0.0), (width, size, depth)),
    ]
    for tag, loc, scale in specs:
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0))
        bar = bpy.context.object
        bar.name = "%s_%s" % (name, tag)
        bar.scale = scale
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        bar.location = loc
        bar.data.materials.append(mat)
        move_to(bar, coll)
        parts.append(bar)
    return parts


def build_bolts(name, coll, mat, size=PANEL, count_per_side=3, radius=0.020):
    """Nine clamp bolts: 3 per side of the panel. Reads as a surgical stitch row."""
    h = size / 2.0
    bolts = []
    offsets = [(-size / 2.0 + size * (i + 0.5) / count_per_side, 0.0)
               for i in range(count_per_side)]
    coords = [(x, h) for x, _ in offsets]
    coords += [(x, -h) for x, _ in offsets]
    coords += [(h, 0.0), (-h, 0.0)]
    for i, (x, y) in enumerate(coords):
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=8, radius=radius, depth=0.08, location=(x, y, 0.02))
        bolt = bpy.context.object
        bolt.name = "%s_BOLT_%02d" % (name, i + 1)
        bolt.data.materials.append(mat)
        move_to(bolt, coll)
        bolts.append(bolt)
    return bolts


def build_panel_assembly(idx, coll_frame, coll_mem, coll_sec, mats,
                         size=PANEL, with_bolts=True, res=6):
    """
    Frame + membrane + bolts, left un-transformed at the origin.
    Returns a dict so the caller can place every part with the SAME transform.
    Parts are deliberately NOT parented: parenting plus an explicit transform is
    a classic double-transform bug, and the membrane already carries its breath
    in a shape key, so no hierarchy is needed.
    """
    parts = build_frame_ring("PANEL%s_FRAME" % idx, coll_frame,
                             mats["oxide_steel"], size=size)
    membrane = build_membrane("PANEL%s_MEMBRANE" % idx, coll_mem, mats["dermis"],
                              size=size, res=res)
    parts.append(membrane)
    if with_bolts:
        parts += build_bolts("PANEL%s" % idx, coll_sec, mats["brass"], size=size)
    return {"parts": parts, "membrane": membrane}


def place_parts(assembly, location, rotation):
    """Apply one world transform to every part of a panel assembly."""
    for part in assembly["parts"]:
        part.location = location
        part.rotation_euler = rotation
    return assembly


def add_panel_backlight(lights_coll, name, location, rotation, radius, intensity=420.0):
    """
    Brass lamp in the 700 mm service void BEHIND the membrane. This is the
    physical cause of every warm pixel in the film: an area light emissive only
    towards the room, pointing inward (-Z of the light).
    """
    light_data = bpy.data.lights.new("LIGHT_%s" % name, type="AREA")
    light_data.energy = intensity
    light_data.color = (1.0, 0.62, 0.42)
    light_data.size = radius
    light_data.shape = "SQUARE"
    obj = bpy.data.objects.new("LIGHT_PANEL_BACKER_%s" % name, light_data)
    lights_coll.objects.link(obj)
    obj.location = location
    obj.rotation_euler = rotation
    return obj


# --------------------------------------------------------------------------- #
# SET: LUMEN GALLERY
# --------------------------------------------------------------------------- #

def build_gallery(colls, mats, panels=19):
    n_panels = panels
    ring = colls["02_PRIMARY_FORMS"]
    mem = colls["03_SECONDARY"]
    sec = colls["03_SECONDARY"]
    lights = colls["05_MATERIALS_LIGHTS"]

    # Tube: 20.64 m diameter, 400 m long, axis along +Y, no end caps.
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=64, radius=GALLERY_RADIUS, depth=GALLERY_LENGTH,
        end_fill_type="NOTHING", location=(0.0, GALLERY_LENGTH / 2.0, 0.0),
        rotation=(math.radians(90.0), 0.0, 0.0))
    tube = bpy.context.object
    tube.name = "GALLERY_WALL_TUBE"
    tube.data.materials.append(mats["oxide_steel"])
    move_to(tube, ring)

    # Floor plate: narrow walk lane at the bottom of the tube.
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, GALLERY_LENGTH / 2.0, -GALLERY_RADIUS + 0.3))
    floor = bpy.context.object
    floor.name = "GALLERY_FLOOR_PLATE"
    floor.scale = (PANEL * 0.85, GALLERY_LENGTH, 0.06)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    floor.data.materials.append(mats["oxide_steel"])
    move_to(floor, ring)

    # Ribs every 10.32 m.
    n_ribs = int(GALLERY_LENGTH // RIB_PITCH)
    for i in range(n_ribs):
        bpy.ops.mesh.primitive_torus_add(
            major_radius=GALLERY_RADIUS, minor_radius=0.09,
            major_segments=48, minor_segments=8,
            location=(0.0, i * RIB_PITCH, 0.0),
            rotation=(math.radians(90.0), 0.0, 0.0))
        rib = bpy.context.object
        rib.name = "GALLERY_RIB_%03d" % (i + 1)
        rib.data.materials.append(mats["oxide_steel"])
        move_to(rib, ring)

    # Panels: alternating compass angles, one per rib-pair bay.
    angles = (0.0, math.pi / 2.0, math.pi, 3.0 * math.pi / 2.0)
    built = 0
    for i in range(n_panels):
        theta = angles[i % 4]
        y = (i + 0.5) * PANEL
        if y > GALLERY_LENGTH:
            break
        assembly = build_panel_assembly(
            "G%02d" % (i + 1), ring, mem, sec, mats, with_bolts=(i % 4 == 0), res=4)

        # Local +Z of the panel must point at the tube axis (bulge into the room).
        alpha = math.atan2(-math.cos(theta), -math.sin(theta))
        r = GALLERY_RADIUS - 0.05
        location = (r * math.cos(theta), y, r * math.sin(theta))
        place_parts(assembly, location, (0.0, alpha, 0.0))

        # Lamp lives 0.7 m further out, aimed along the inward normal.
        r_lamp = GALLERY_RADIUS + 0.65
        lamp_loc = (r_lamp * math.cos(theta), y, r_lamp * math.sin(theta))
        beta = math.atan2(math.cos(theta), math.sin(theta))
        add_panel_backlight(lights, "G%02d" % (i + 1), lamp_loc, (0.0, beta, 0.0),
                            radius=PANEL * 0.6)
        built += 1

    log("gallery: %d panels, %d ribs, %.1f m long, %.2f m diameter"
        % (built, n_ribs, GALLERY_LENGTH, GALLERY_RADIUS * 2))
    return built


# --------------------------------------------------------------------------- #
# SET: BAY TWELVE / MAIN LUNG
# --------------------------------------------------------------------------- #

def build_bay(colls, mats, cols=12, rows=3):
    ring = colls["02_PRIMARY_FORMS"]
    mem = colls["01_BLOCKOUT"]
    lights = colls["05_MATERIALS_LIGHTS"]

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, BAY_L / 2.0, BAY_H / 2.0))
    shell = bpy.context.object
    shell.name = "BAY12_SHELL_BLOCKOUT"
    shell.scale = (BAY_W, BAY_L, BAY_H)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    shell.display_type = "WIRE"
    shell.hide_render = True
    move_to(shell, mem)

    # Floor / exchange pit catwalk grid.
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, BAY_L / 2.0, 0.05))
    floor = bpy.context.object
    floor.name = "BAY12_EXCHANGE_PIT_FLOOR"
    floor.scale = (BAY_W, BAY_L, 0.10)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    floor.data.materials.append(mats["oxide_steel"])
    move_to(floor, ring)

    # Vault: rows of instanced panels on the ceiling plane.
    total = 0
    for r in range(rows):
        for c in range(cols):
            x = -BAY_W / 2.0 + PANEL / 2.0 + c * PANEL
            y = PANEL / 2.0 + r * PANEL
            if y > BAY_L:
                continue
            assembly = build_panel_assembly(
                "VAULT%02d%02d" % (r + 1, c + 1), ring, mem, ring, mats,
                with_bolts=False, res=2)
            # Rotate 180 deg about X so the bulge (+Z) faces DOWN into the hall.
            place_parts(assembly, (x, y, BAY_H), (math.radians(180.0), 0.0, 0.0))
            total += 1

    # Rib arches: a simple semicircular arch every 10.32 m across the bay width.
    n_arches = int(BAY_L // RIB_PITCH)
    for i in range(n_arches):
        bpy.ops.mesh.primitive_torus_add(
            major_radius=BAY_W / 2.0, minor_radius=0.55,
            major_segments=64, minor_segments=10,
            location=(0.0, i * RIB_PITCH + RIB_PITCH / 2.0, BAY_H - BAY_W / 2.0 * 0.0),
            rotation=(0.0, math.radians(90.0), 0.0))
        arch = bpy.context.object
        arch.name = "BAY12_RIB_ARCH_%03d" % (i + 1)
        arch.data.materials.append(mats["oxide_steel"])
        move_to(arch, ring)

    log("bay12: %.2f x %.2f x %.2f m, %d vault panels, %d arches"
        % (BAY_W, BAY_L, BAY_H, total, n_arches))
    return total


# --------------------------------------------------------------------------- #
# SET: ROUNDHOUSE (choir) — massing only
# --------------------------------------------------------------------------- #

def build_roundhouse(colls, mats, depth=96.0, levels=7):
    ring = colls["02_PRIMARY_FORMS"]
    mech = colls["04_MECHANICAL"]

    bpy.ops.mesh.primitive_cylinder_add(
        vertices=64, radius=ROUNDHOUSE_D / 2.0, depth=depth,
        end_fill_type="NOTHING", location=(0.0, 0.0, -depth / 2.0))
    shell = bpy.context.object
    shell.name = "ROUNDHOUSE_WALL"
    shell.data.materials.append(mats["oxide_steel"])
    move_to(shell, ring)

    bpy.ops.mesh.primitive_cylinder_add(
        vertices=32, radius=6.0, depth=depth, location=(0.0, 0.0, -depth / 2.0))
    column = bpy.context.object
    column.name = "ROUNDHOUSE_VALVE_COLUMN"
    column.data.materials.append(mats["brass"])
    move_to(column, mech)

    for lvl in range(levels):
        z = -12.0 * (lvl + 1)
        bpy.ops.mesh.primitive_torus_add(
            major_radius=6.5, minor_radius=0.25, major_segments=32, minor_segments=8,
            location=(0.0, 0.0, z))
        arm = bpy.context.object
        arm.name = "ROUNDHOUSE_VALVE_ARM_RING_%02d" % (lvl + 1)
        arm.data.materials.append(mats["brass"])
        move_to(arm, mech)

    log("roundhouse: %.2f m diameter, %.1f m deep, %d arm levels"
        % (ROUNDHOUSE_D, depth, levels))


# --------------------------------------------------------------------------- #
# Atmosphere, cameras, breath master
# --------------------------------------------------------------------------- #

def build_dust_domain(colls, mats, name, location, size, density=0.0016):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=location)
    box = bpy.context.object
    box.name = name
    box.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)

    mat = bpy.data.materials.new("%s_MAT" % name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    vol = nt.nodes.new("ShaderNodeVolumePrincipled")
    _set(vol, ["Density"], density)
    _set(vol, ["Color"], (DUST[0], DUST[1], DUST[2], 1.0))
    _set(vol, ["Anisotropy"], 0.35)
    nt.links.new(vol.outputs[0], out.inputs[0])
    box.data.materials.append(mat)

    move_to(box, colls["05_MATERIALS_LIGHTS"])
    log("dust domain: %s density %.4f" % (name, density))
    return box


def add_camera(colls, name, location, rotation, lens, fstop=None, phase=0.0):
    cam_data = bpy.data.cameras.new(name)
    cam_data.lens = lens
    cam_data.sensor_width = 36.0
    cam_data.clip_start = 0.1
    cam_data.clip_end = 2000.0
    if fstop is not None:
        cam_data.dof.use_dof = True
        cam_data.dof.aperture_fstop = fstop
    cam = bpy.data.objects.new(name, cam_data)
    colls["06_CAMERAS"].objects.link(cam)
    cam.location = location
    cam.rotation_euler = rotation

    # Breath-locked drift: the camera is strapped to a breathing building.
    base_z = location[2]
    fc = cam.driver_add("location", 2)
    fc.driver.type = "SCRIPTED"
    fc.driver.expression = "%.4f+0.045*sin(2*pi*(frame-1)/240+%.3f)" % (base_z, phase)
    return cam


def build_cameras(colls):
    r = math.radians
    add_camera(colls, "CAM_LUNG_WIDE", (0.0, 6.0, 1.2), (r(78.0), 0.0, 0.0),
               24.0, fstop=8.0, phase=0.0)
    add_camera(colls, "CAM_LUNG_ACROSS", (0.0, 30.0, 84.0), (r(86.0), 0.0, 0.0),
               32.0, fstop=5.6, phase=1.3)
    add_camera(colls, "CAM_GALLERY_WALK", (0.0, 2.0, 1.65), (r(90.0), 0.0, 0.0),
               40.0, fstop=4.0, phase=2.1)
    add_camera(colls, "CAM_CHOIR_EYE", (14.0, -14.0, -30.0), (r(88.0), 0.0, r(-45.0)),
               85.0, fstop=2.0, phase=3.9)
    add_camera(colls, "CAM_SEAM_MACRO", (9.8, 20.0, 1.4), (r(90.0), 0.0, r(-90.0)),
               100.0, fstop=4.0, phase=0.7)
    add_camera(colls, "CAM_HERO_PORTRAIT", (0.0, 12.0, 1.6), (r(90.0), 0.0, 0.0),
               85.0, fstop=1.8, phase=4.4)
    log("cameras: 6 (all breath-locked, 45 mm drift)")


def build_breath_master(colls):
    empty = bpy.data.objects.new("MSTR_Breath", None)
    colls["05_MATERIALS_LIGHTS"].objects.link(empty)
    empty["phase"] = 0.0
    empty["cycle_frames"] = BREATH_FRAMES

    fc = empty.driver_add("scale", 2)
    fc.driver.type = "SCRIPTED"
    fc.driver.expression = "0.72+0.28*(0.5+0.5*sin(2*pi*(frame-1)/240))"
    log("breath master: 240-frame cycle, driver active")
    return empty


# --------------------------------------------------------------------------- #
# Report
# --------------------------------------------------------------------------- #

def report():
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    verts = sum(len(o.data.vertices) for o in meshes)
    tris = sum(len(o.data.polygons) for o in meshes) * 2
    print("\n" + "=" * 62)
    print(" KIFUKO // SCENE REPORT")
    print("=" * 62)
    print(" objects            : %d" % len(bpy.data.objects))
    print("   meshes           : %d" % len(meshes))
    print("   cameras          : %d" % len([o for o in bpy.data.objects if o.type == "CAMERA"]))
    print("   lights           : %d" % len([o for o in bpy.data.objects if o.type == "LIGHT"]))
    print(" vertices           : %d" % verts)
    print(" faces (tris est.)  : %d" % tris)
    print(" materials          : %d" % len(bpy.data.materials))
    print(" collections        : %d" % len(bpy.data.collections))
    print("-" * 62)
    print(" panel module       : %.2f m  (%d x %.2f m sub-cells)" % (PANEL, SUBCELLS, SPAN))
    print(" bay                : %.1f x %.1f x %.1f m" % (BAY_W, BAY_L, BAY_H))
    print(" breath             : %d frames @ %d fps" % (BREATH_FRAMES, FPS))
    print("-" * 62)
    print(" NOT VALIDATED: no node graph has been render-tested; no asset in")
    print(" this file is watertight, manifold or printable. See 07 §9 before")
    print(" any fabrication claim.")
    print("=" * 62 + "\n")


def parse_args():
    argv = sys.argv
    args = argv[argv.index("--") + 1:] if "--" in argv else []
    opts = {"save": False, "bay_cols": 12, "bay_rows": 3, "skip_bay": False}
    i = 0
    while i < len(args):
        a = args[i]
        if a == "--save":
            opts["save"] = True
        elif a == "--bay-cols" and i + 1 < len(args):
            opts["bay_cols"] = int(args[i + 1]); i += 1
        elif a == "--bay-rows" and i + 1 < len(args):
            opts["bay_rows"] = int(args[i + 1]); i += 1
        elif a == "--skip-bay":
            opts["skip_bay"] = True
        i += 1
    return opts


def main():
    opts = parse_args()
    log("NEXUS // INITIALIZE — building Kifuko scene skeleton")
    clear_scene()
    setup_scene()
    colls = ensure_collections()
    mats = build_materials()

    build_breath_master(colls)
    build_gallery(colls, mats)
    if not opts["skip_bay"]:
        build_bay(colls, mats, cols=opts["bay_cols"], rows=opts["bay_rows"])
    build_roundhouse(colls, mats)
    build_dust_domain(colls, mats, "VOL_DUST_LUNG",
                      (0.0, BAY_L / 2.0, BAY_H / 2.0),
                      (BAY_W, BAY_L, BAY_H), density=0.0016)
    build_dust_domain(colls, mats, "VOL_DUST_GALLERY",
                      (0.0, GALLERY_LENGTH / 2.0, 0.0),
                      (PANEL * 2.0, GALLERY_LENGTH, PANEL * 2.0), density=0.0035)
    build_cameras(colls)

    bpy.context.scene.frame_set(1)
    report()

    if opts["save"]:
        out = os.path.join(os.getcwd(), "kifuko_master.blend")
        bpy.ops.wm.save_as_mainfile(filepath=out)
        log("saved: %s" % out)


if __name__ == "__main__":
    main()
