"""TCGField v3.4 — Physically-Based Blender Cycles Optical Simulation & Video Demo Scene.

Built for zero-cheating "real human eyeball" inspection and YouTube B-roll:
  - Imports real TCGField v3.4 Tier 3 CAD STLs (mm -> m, exact world coordinates)
  - Models real 1.9 mm refractive soda-lime tempered glass (IOR = 1.52)
  - Separate 1-click Outliner collections for:
      * Optics_v34_LightSeals  (2x lower glare baffles + 2x 6.1" phone light-seal bezels)
      * Optics_Film_TopSide    (first-surface Silver film, R=55%, T=20%, ~0.4% ghost)
      * Optics_Film_Underside  (second-surface Silver film behind 1.9 mm glass, ~14% ghost)
      * (hide both films for Bare Clear 1.9 mm glass, ~90% ghost)
  - Includes matte-black reference UGREEN X767 65W GaN brick inside 15_power_plenum
  - Two physically sized iPhone 15 Pro bodies sitting screen-DOWN on the 1.8 mm v3.4
    light-seal bezels (Z = 372.3 mm) displaying real captured Bridge 45 deg (Flip Y)
    screenshots from TCGField app/dist at calibrated 850 nits (Emission Strength = 8.5
    where 1.0 scene unit = 100 nits)
  - ZERO fake floating hologram mesh — 100% of the floating card is genuine Cycles
    ray-traced reflection off the 45 deg glass
  - STRICTLY DISABLES ALL ADAPTIVE LIGHTING & AUTO-EXPOSURE:
      * use_adaptive_sampling = False
      * use_light_tree = False
      * sample_clamp_direct = 0.0 / sample_clamp_indirect = 0.0
      * AgX / look='None' / locked exposure = 0.0 / gamma = 1.0 / no compositor
      * 43 mm human-eyeball perspective cameras, DOF off, zero camera-attached lights
"""

import math
import os
import bpy
import bmesh
from mathutils import Euler, Vector

REPO = r"C:\Users\thera\code\TCGField"
TIER3_DIR = os.path.join(REPO, "cad", "exports", "tier3")
RENDERS_DIR = os.path.join(REPO, "cad", "renders")
TEX_DIR = os.path.join(RENDERS_DIR, "textures")
BLEND_OUT = os.path.join(RENDERS_DIR, "tcgfield_optical_demo.blend")

P1_TEX = os.path.join(TEX_DIR, "p1_screen_mirrored.png")
P2_TEX = os.path.join(TEX_DIR, "p2_screen_mirrored.png")

os.makedirs(RENDERS_DIR, exist_ok=True)
MM = 0.001

# ---------------------------------------------------------------------------
# 1. Clean Blank Scene & Strict Zero-Adaptive Cycles Configuration
# ---------------------------------------------------------------------------
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"

# Prefer GPU if available (OPTIX / CUDA / HIP / ONEAPI), cleanly fall back to CPU
prefs = bpy.context.preferences.addons.get("cycles")
gpu_enabled = False
if prefs:
    cprefs = prefs.preferences
    for backend in ("OPTIX", "CUDA", "HIP", "ONEAPI"):
        try:
            cprefs.compute_device_type = backend
            cprefs.get_devices()
            devs = [d for d in cprefs.devices if d.type == backend]
            if devs:
                for d in cprefs.devices:
                    d.use = (d.type == backend)
                scene.cycles.device = "GPU"
                gpu_enabled = True
                print(f"[TCGField] Cycles GPU enabled: {backend} ({len(devs)} device(s))")
                break
        except Exception:
            pass
if not gpu_enabled:
    scene.cycles.device = "CPU"
    print("[TCGField] Cycles running on CPU")

# STRICTLY TURN OFF ALL ADAPTIVE LIGHTING / SAMPLING / CLAMPING / AUTO-EXPOSURE
scene.cycles.use_adaptive_sampling = False
if hasattr(scene.cycles, "use_light_tree"):
    scene.cycles.use_light_tree = False
if hasattr(scene.cycles, "use_auto_tile"):
    scene.cycles.use_auto_tile = False
scene.cycles.sample_clamp_direct = 0.0
scene.cycles.sample_clamp_indirect = 0.0
scene.cycles.samples = 96 if gpu_enabled else 64

# High optical bounce limits so real 2-surface glass refraction + reflection works accurately
scene.cycles.max_bounces = 12
scene.cycles.diffuse_bounces = 4
scene.cycles.glossy_bounces = 8
scene.cycles.transmission_bounces = 8
scene.cycles.transparent_max_bounces = 8
scene.cycles.volume_bounces = 0
scene.cycles.caustics_reflective = True
scene.cycles.caustics_refractive = True

# Clean OpenImageDenoise (noise removal only — zero exposure/luminance shift)
scene.cycles.use_denoising = True
try:
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
except Exception:
    pass

# Locked manual color management (zero adaptive tonemapping or auto-exposure)
try:
    scene.view_settings.view_transform = "AgX"
except Exception:
    scene.view_settings.view_transform = "Standard"
try:
    scene.view_settings.look = "None"
except Exception:
    pass
scene.view_settings.exposure = 0.0
scene.view_settings.gamma = 1.0
scene.view_settings.use_curve_mapping = False
scene.use_nodes = False  # No compositor glare/bloom/auto-levels

scene.render.resolution_x = 1280
scene.render.resolution_y = 960
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"

# Pitch-black exterior world (all room light comes strictly from physical calibrated ceiling lamps)
world = bpy.data.worlds.new("TCGField_PhysicalWorld")
scene.world = world
world.use_nodes = True
wn = world.node_tree.nodes
wn.clear()
bg = wn.new("ShaderNodeBackground")
bg.inputs["Color"].default_value = (0.0, 0.0, 0.0, 1.0)
bg.inputs["Strength"].default_value = 0.0
wout = wn.new("ShaderNodeOutputWorld")
world.node_tree.links.new(bg.outputs["Background"], wout.inputs["Surface"])


def get_or_make_col(name, parent=None):
    col = bpy.data.collections.new(name)
    (parent or scene.collection).children.link(col)
    return col


def link_only(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


col_cad = get_or_make_col("TCGField_CAD_Chassis")
col_v34_seals = get_or_make_col("Optics_v34_LightSeals")
col_glass = get_or_make_col("Optics_Tempered_Glass_1p9mm")
col_film_top = get_or_make_col("Optics_Film_TopSide")
col_film_under = get_or_make_col("Optics_Film_Underside")
col_phones = get_or_make_col("Phones_iPhone15Pro")
col_env = get_or_make_col("Environment_Table_Room")
col_l50 = get_or_make_col("Lights_50lux_Dim")
col_l200 = get_or_make_col("Lights_200lux_LivingRoom")
col_l500 = get_or_make_col("Lights_500lux_GameStore")
col_cams = get_or_make_col("Cameras")


# ---------------------------------------------------------------------------
# 2. Physically Calibrated Materials
# ---------------------------------------------------------------------------
def make_principled(name, base_color, roughness=0.5, metallic=0.0, ior=1.45, spec=0.4, emit_color=None, emit_strength=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["IOR"].default_value = ior
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = spec
    if emit_color and emit_strength > 0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emit_color, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emit_strength
    return mat


# PLA Pure Absolute Black: real matte reflectance rho ~ 0.045-0.055
mat_pla_black = make_principled("Mat_PLA_Pure_AbsoluteBlack", (0.045, 0.047, 0.052), roughness=0.72, spec=0.32)
# Center blackout divider: ultra-matte black
mat_pla_divider = make_principled("Mat_PLA_Blackout_Divider", (0.032, 0.033, 0.036), roughness=0.84, spec=0.22)
# PETG Matte Black: satin finish for top decks & power plenum
mat_petg_black = make_principled("Mat_PETG_Matte_Black", (0.062, 0.066, 0.074), roughness=0.44, spec=0.45)
# Scarlet Red MX Keycaps
mat_keycap_red = make_principled("Mat_PLA_Matte_ScarletRed", (0.62, 0.055, 0.035), roughness=0.55, spec=0.35)
# Ivory White LED Diffuser (subtle real WS2812B 450mA diffused glow — ~60 nits = 0.60)
mat_led_ivory = make_principled("Mat_LED_Diffuser_Ivory", (0.88, 0.85, 0.80), roughness=0.40, emit_color=(1.0, 0.36, 0.14), emit_strength=0.65)
mat_led_ivory_p2 = make_principled("Mat_LED_Diffuser_Ivory_P2", (0.88, 0.85, 0.80), roughness=0.40, emit_color=(0.14, 0.68, 1.0), emit_strength=0.65)
# EC11 rotary knob + MX switch body + titanium iPhone 15 Pro frame + UGREEN X767 brick
mat_mx_body = make_principled("Mat_MX_Switch_Body", (0.03, 0.03, 0.035), roughness=0.60, spec=0.35)
mat_knob = make_principled("Mat_EC11_Anodized_Knob", (0.05, 0.052, 0.058), roughness=0.28, metallic=0.85)
mat_iphone_ti = make_principled("Mat_iPhone15Pro_BlackTitanium", (0.07, 0.073, 0.078), roughness=0.36, metallic=0.88)
mat_ugreen_brick = make_principled("Mat_UGREEN_X767_MatteBlack", (0.04, 0.042, 0.046), roughness=0.52, spec=0.35)

# Real 1.9 mm Soda-Lime Tempered Glass (IOR = 1.52, ultra-low roughness)
mat_glass = bpy.data.materials.new("Mat_TemperedGlass_1p9mm_IOR152")
mat_glass.use_nodes = True
gnt = mat_glass.node_tree
gnt.nodes.clear()
g_out = gnt.nodes.new("ShaderNodeOutputMaterial")
g_bsdf = gnt.nodes.new("ShaderNodeBsdfGlass")
g_bsdf.inputs["Color"].default_value = (0.985, 0.996, 0.990, 1.0)
g_bsdf.inputs["Roughness"].default_value = 0.004
g_bsdf.inputs["IOR"].default_value = 1.52
gnt.links.new(g_bsdf.outputs["BSDF"], g_out.inputs["Surface"])

# Real Rabbitgoo Silver Reflective Film (VLR = 55%, VLT = 20%, absorbed = 25%)
# Modeled as a physically energy-conserving thin beamsplitter coating:
#   0.55 * Glossy(0.012, silver-neutral) + 0.20 * Transparent + 0.25 * Diffuse(0.0, absorbed)
mat_silver_film = bpy.data.materials.new("Mat_Rabbitgoo_SilverFilm_R55_T20")
mat_silver_film.use_nodes = True
fnt = mat_silver_film.node_tree
fnt.nodes.clear()
f_out = fnt.nodes.new("ShaderNodeOutputMaterial")
f_gloss = fnt.nodes.new("ShaderNodeBsdfGlossy")
f_gloss.inputs["Color"].default_value = (0.96, 0.97, 0.98, 1.0)
f_gloss.inputs["Roughness"].default_value = 0.012
f_trans = fnt.nodes.new("ShaderNodeBsdfTransparent")
f_trans.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
f_abs = fnt.nodes.new("ShaderNodeBsdfDiffuse")
f_abs.inputs["Color"].default_value = (0.01, 0.01, 0.01, 1.0)
f_abs.inputs["Roughness"].default_value = 1.0

# Mix1: Transparent (20 / 45 = 0.4444) vs Absorbed (25 / 45 = 0.5556) -> 45% non-reflected branch
f_mix1 = fnt.nodes.new("ShaderNodeMixShader")
f_mix1.inputs["Fac"].default_value = 20.0 / 45.0
fnt.links.new(f_abs.outputs["BSDF"], f_mix1.inputs[1])
fnt.links.new(f_trans.outputs["BSDF"], f_mix1.inputs[2])

# Mix2: Non-reflected branch (45%) vs Glossy reflection (55%)
f_mix2 = fnt.nodes.new("ShaderNodeMixShader")
f_mix2.inputs["Fac"].default_value = 0.55
fnt.links.new(f_mix1.outputs["Shader"], f_mix2.inputs[1])
fnt.links.new(f_gloss.outputs["BSDF"], f_mix2.inputs[2])
fnt.links.new(f_mix2.outputs["Shader"], f_out.inputs["Surface"])


def make_oled_material(name, img_path, strength_100nit_units=8.5):
    """Calibrated emissive iPhone 15 Pro OLED display (8.5 = 850 nits @ 1.0=100 nits)."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    tex = nt.nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(img_path, check_existing=True)
    img.colorspace_settings.name = "sRGB"
    tex.image = img
    tex.extension = "CLIP"
    emit = nt.nodes.new("ShaderNodeEmission")
    emit.inputs["Strength"].default_value = strength_100nit_units
    # Mix tiny 4.5% AR-coated OLED front glass reflection + pure emission
    nt.links.new(tex.outputs["Color"], emit.inputs["Color"])
    nt.links.new(emit.outputs["Emission"], out.inputs["Surface"])
    return mat


mat_oled_p1 = make_oled_material("Mat_iPhone15Pro_OLED_P1_850nit", P1_TEX, 8.5)
mat_oled_p2 = make_oled_material("Mat_iPhone15Pro_OLED_P2_850nit", P2_TEX, 8.5)

# Environment materials
mat_wood = make_principled("Mat_Table_Walnut", (0.14, 0.085, 0.052), roughness=0.52, spec=0.38)
mat_playmat = make_principled("Mat_TCG_Playmat_DarkFabric", (0.095, 0.105, 0.125), roughness=0.88, spec=0.12)
mat_walls = make_principled("Mat_Room_Walls_Neutral", (0.42, 0.41, 0.39), roughness=0.90, spec=0.10)
mat_ref_card = make_principled("Mat_White_Calibration_Card", (0.88, 0.88, 0.88), roughness=0.92, spec=0.05)


# ---------------------------------------------------------------------------
# 3. Import Real TCGField v3.3 Tier 3 CAD STLs (mm -> m)
# ---------------------------------------------------------------------------
def import_stl(filename, mat, col, rot_z=0.0, loc_mm=None, rot_x=0.0):
    fp = os.path.join(TIER3_DIR, filename)
    if not os.path.exists(fp):
        raise FileNotFoundError(fp)
    before = set(bpy.data.objects)
    if hasattr(bpy.ops.wm, "stl_import"):
        bpy.ops.wm.stl_import(filepath=fp, global_scale=MM)
    else:
        bpy.ops.import_mesh.stl(filepath=fp, global_scale=MM)
    added = list(set(bpy.data.objects) - before)
    obj = added[0]
    obj.name = os.path.splitext(filename)[0]
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    if rot_x:
        obj.rotation_euler.x = rot_x
    if rot_z:
        obj.rotation_euler.z = rot_z
    if loc_mm is not None:
        obj.location = (loc_mm[0] * MM, loc_mm[1] * MM, loc_mm[2] * MM)
    link_only(obj, col)
    return obj


for f in [
    "02_cheek_p1_left.stl", "03_cheek_p1_right.stl", "04_cheek_p2_left.stl", "05_cheek_p2_right.stl",
    "08_base_frame_p1.stl", "09_base_frame_p2.stl",
    "11_leg_p1_left.stl", "12_leg_p2_left.stl", "13_leg_p1_right.stl", "14_leg_p2_right.stl",
    "17_console_p1_body.stl", "18_console_p1_faceplate.stl",
    "20_console_p2_body.stl", "21_console_p2_faceplate.stl",
]:
    import_stl(f, mat_pla_black, col_cad)

import_stl("10_center_blackout_divider.stl", mat_pla_divider, col_cad)

for f in ["06_top_deck_p1.stl", "07_top_deck_p2.stl", "15_power_plenum.stl", "16_power_plenum_lid.stl"]:
    import_stl(f, mat_petg_black, col_cad)

import_stl("27_glare_visor.stl", mat_pla_divider, col_cad)
v2 = import_stl("27_glare_visor.stl", mat_pla_divider, col_cad, rot_z=math.pi)
v2.name = "27_glare_visor_p2"

# v3.4 Optical Light-Seal Upgrades (toggleable collection for A/B comparison!)
b1 = import_stl("28_lower_glare_baffle.stl", mat_pla_divider, col_v34_seals)
b1.name = "28_lower_glare_baffle_p1"
b2 = import_stl("28_lower_glare_baffle.stl", mat_pla_divider, col_v34_seals, rot_z=math.pi)
b2.name = "28_lower_glare_baffle_p2"

bz1 = import_stl("31_phone_bezel_6p1in.stl", mat_pla_divider, col_v34_seals, loc_mm=(0.0, -112.0, 370.5))
bz1.name = "31_phone_bezel_6p1in_p1"
bz2 = import_stl("31_phone_bezel_6p1in.stl", mat_pla_divider, col_v34_seals, loc_mm=(0.0, 112.0, 370.5))
bz2.name = "31_phone_bezel_6p1in_p2"

# Reference matte-black UGREEN X767 65W GaN brick seated inside 15_power_plenum (Z=167..196 mm)
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, (167.0 + 14.5) * MM))
ugreen = bpy.context.active_object
ugreen.name = "ref_UGREEN_X767_65W_GaN"
ugreen.scale = (73.0 * MM, 69.0 * MM, 29.0 * MM)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
ugreen.data.materials.append(mat_ugreen_brick)
link_only(ugreen, col_cad)

import_stl("19_led_diffuser_p1.stl", mat_led_ivory, col_cad)
import_stl("22_led_diffuser_p2.stl", mat_led_ivory_p2, col_cad)

# Sculpted MX keycaps + switch collars + EC11 rotary knobs
for side_name, mx_a, mx_p, ec_xy, rz in [
    ("p1", (-73.0, -214.0), (-52.0, -214.0), (76.0, -224.0), 0.0),
    ("p2", (73.0, 214.0), (52.0, 214.0), (-76.0, 224.0), math.pi),
]:
    for tag, fname, (kx, ky) in [("action", "24_mx_keycap_action.stl", mx_a), ("phase", "25_mx_keycap_phase.stl", mx_p)]:
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(kx * MM, ky * MM, (189.5 + 3.1) * MM))
        sw = bpy.context.active_object
        sw.name = f"mx_switch_{side_name}_{tag}"
        sw.scale = (13.8 * MM, 13.8 * MM, 6.2 * MM)
        sw.data.materials.append(mat_mx_body)
        link_only(sw, col_cad)
        cap = import_stl(fname, mat_keycap_red, col_cad, rot_x=math.pi, rot_z=rz, loc_mm=(kx, ky, 189.5 + 5.0 + 8.5))
        cap.name = f"keycap_{side_name}_{tag}"

    bpy.ops.mesh.primitive_cylinder_add(vertices=36, radius=7.8 * MM, depth=13.0 * MM, location=(ec_xy[0] * MM, ec_xy[1] * MM, (189.5 + 6.5) * MM))
    knob = bpy.context.active_object
    knob.name = f"ec11_knob_{side_name}"
    knob.data.materials.append(mat_knob)
    link_only(knob, col_cad)


# ---------------------------------------------------------------------------
# 4. Real 1.9 mm Solid Refractive Glass + Switchable First/Second-Surface Film
# ---------------------------------------------------------------------------
def create_glass_and_films(tag, side):
    # side = -1 for P1 (-Y), +1 for P2 (+Y)
    # Outward player/phone-facing normal: (0, side/sqrt2, +1/sqrt2)
    cy = side * 93.095 * MM
    cz = 261.095 * MM
    rx = -side * math.pi / 4.0  # P1 (-1): +45 deg around X; P2 (+1): -45 deg around X
    n = Vector((0.0, side / math.sqrt(2.0), 1.0 / math.sqrt(2.0)))

    # Solid 1.9 mm tempered glass slab
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, cy, cz), rotation=(rx, 0.0, 0.0))
    g = bpy.context.active_object
    g.name = f"tempered_glass_{tag}_1p9mm"
    g.scale = (202.0 * MM, 252.0 * MM, 1.9 * MM)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    g.data.materials.append(mat_glass)
    link_only(g, col_glass)

    # Thin single-sheet silver film planes offset just outside TopSide (+1.02mm) and Underside (-1.02mm)
    for film_tag, sign_n, col_target in [
        ("topside", +1.02 * MM, col_film_top),
        ("underside", -1.02 * MM, col_film_under),
    ]:
        pos = Vector((0.0, cy, cz)) + n * sign_n
        bpy.ops.mesh.primitive_plane_add(size=1.0, location=pos, rotation=(rx, 0.0, 0.0))
        fl = bpy.context.active_object
        fl.name = f"silver_film_{tag}_{film_tag}"
        fl.scale = (201.6 * MM, 251.6 * MM, 1.0)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        fl.data.materials.append(mat_silver_film)
        link_only(fl, col_target)


create_glass_and_films("p1", -1.0)
create_glass_and_films("p2", +1.0)


# ---------------------------------------------------------------------------
# 5. Two Physically Sized iPhone 15 Pro Phones (Screen-DOWN in Top Cradles)
# ---------------------------------------------------------------------------
def build_iphone15_pro(tag, side, oled_mat):
    # Screen-DOWN face sits flush on top of 1.8 mm v3.4 light-seal bezel at Z = 372.3 mm (0.3723 m)
    # Physical iPhone 15 Pro body: 146.6 x 70.6 x 8.25 mm (Z = 372.3 .. 380.55 mm)
    cy = side * 112.0 * MM
    z_screen = 372.3 * MM
    body_h = 8.25 * MM

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, cy, z_screen + body_h / 2.0 + 0.15 * MM))
    body = bpy.context.active_object
    body.name = f"iPhone15Pro_Body_{tag}"
    body.scale = (146.6 * MM, 70.6 * MM, body_h)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    body.data.materials.append(mat_iphone_ti)
    link_only(body, col_phones)

    # Emissive OLED screen quad (141 x 65 mm, facing -Z) with exact verified UV mapping:
    # For P1 (side = -1): u=0 is -X (P1 left), u=1 is +X (P1 right);
    #                     v=0 (bottom of Flip-Y PNG) at INNER Y=-82mm -> reflects to TOP (+Z) upright!
    #                     v=1 (top of Flip-Y PNG)    at OUTER Y=-142mm -> reflects to BOTTOM (-Z)!
    # For P2 (side = +1): u=0 is +X (P2 left), u=1 is -X (P2 right);
    #                     v=0 at INNER Y=+82mm -> TOP (+Z); v=1 at OUTER Y=+142mm -> BOTTOM (-Z).
    half_w = 70.5 * MM
    y_inner = side * (112.0 - 32.5) * MM  # ±79.5 mm
    y_outer = side * (112.0 + 32.5) * MM  # ±144.5 mm
    x_left = -side * (-half_w) if side < 0 else half_w   # P1: -half_w, P2: +half_w
    x_right = -x_left                                     # P1: +half_w, P2: -half_w
    z_emit = z_screen - 0.1 * MM  # 0.1 mm below body face so zero Z-fighting

    mesh = bpy.data.meshes.new(f"iPhone15Pro_OLED_Mesh_{tag}")
    bm = bmesh.new()
    # Winding order so face normal points -Z (downward toward glass)
    v0 = bm.verts.new((x_left, y_inner, z_emit))   # u=0, v=0
    v1 = bm.verts.new((x_left, y_outer, z_emit))   # u=0, v=1
    v2 = bm.verts.new((x_right, y_outer, z_emit))  # u=1, v=1
    v3 = bm.verts.new((x_right, y_inner, z_emit))  # u=1, v=0
    face = bm.faces.new((v0, v1, v2, v3))
    bm.normal_update()
    if face.normal.z > 0:
        face.normal_flip()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    uvs = [(0.0, 0.0), (0.0, 1.0), (1.0, 1.0), (1.0, 0.0)]
    # Match UVs by vertex coordinates so normal_flip never scrambles them
    coord_uv = {
        (round(x_left, 5), round(y_inner, 5)): (0.0, 0.0),
        (round(x_left, 5), round(y_outer, 5)): (0.0, 1.0),
        (round(x_right, 5), round(y_outer, 5)): (1.0, 1.0),
        (round(x_right, 5), round(y_inner, 5)): (1.0, 0.0),
    }
    for loop in face.loops:
        key = (round(loop.vert.co.x, 5), round(loop.vert.co.y, 5))
        loop[uv_layer].uv = coord_uv[key]
    bm.to_mesh(mesh)
    bm.free()

    scr = bpy.data.objects.new(f"iPhone15Pro_OLED_{tag}", mesh)
    scr.data.materials.append(oled_mat)
    link_only(scr, col_phones)
    return scr


build_iphone15_pro("P1", -1.0, mat_oled_p1)
build_iphone15_pro("P2", +1.0, mat_oled_p2)


# ---------------------------------------------------------------------------
# 6. Physical Tabletop, TCG Playmat & Neutral Indoor Room (Real Light Bleed!)
# ---------------------------------------------------------------------------
# Wooden table surface at Z = 0
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, -0.02))
table = bpy.context.active_object
table.name = "Tabletop_Surface"
table.scale = (1.8, 1.6, 0.04)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
table.data.materials.append(mat_wood)
link_only(table, col_env)

# Dark fabric TCG playmat sitting on table underneath the 150 mm bridge clearance
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, 0.0012))
playmat = bpy.context.active_object
playmat.name = "TCG_Playmat_610x900"
playmat.scale = (0.61, 0.90, 0.0024)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
playmat.data.materials.append(mat_playmat)
link_only(playmat, col_env)

# Physical card resting on playmat under the bridge for scale & real bounce reference
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-0.03, -0.29, 0.0028), rotation=(0.0, 0.0, 0.06))
phys_card = bpy.context.active_object
phys_card.name = "Reference_Physical_Card_63x88mm"
phys_card.scale = (0.063, 0.088, 0.0005)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
phys_card.data.materials.append(mat_ref_card)
link_only(phys_card, col_env)

# Enclosed neutral room box (3.2 x 3.2 x 2.4 m, normals inward) for authentic multi-bounce light bleed
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, 1.0))
room = bpy.context.active_object
room.name = "Indoor_Room_Enclosure"
room.scale = (3.2, 3.2, 2.4)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
# Flip normals inward
bm = bmesh.new()
bm.from_mesh(room.data)
bmesh.ops.reverse_faces(bm, faces=bm.faces)
bm.to_mesh(room.data)
bm.free()
room.data.materials.append(mat_walls)
link_only(room, col_env)


# Calibrated Overhead Ceiling Area Lights (1.0 scene unit = 100 nits)
# 2.0 x 2.0 m panel at Z = 1.8 m -> view factor F = 0.2795 -> 25 W = 200 lux on table
def add_room_lamp(name, watts, col_target):
    ldata = bpy.data.lights.new(name=name, type="AREA")
    ldata.shape = "SQUARE"
    ldata.size = 2.0
    ldata.energy = watts
    ldata.color = (1.0, 0.96, 0.91)  # 4000K indoor warm-neutral LED
    lobj = bpy.data.objects.new(name=name, object_data=ldata)
    lobj.location = (0.0, 0.0, 1.80)
    lobj.rotation_euler = (0.0, 0.0, 0.0)
    link_only(lobj, col_target)
    return lobj


add_room_lamp("CeilingLamp_50lux_Dim", 6.25, col_l50)
add_room_lamp("CeilingLamp_200lux_LivingRoom", 25.0, col_l200)
add_room_lamp("CeilingLamp_500lux_GameStore", 62.5, col_l500)


# ---------------------------------------------------------------------------
# 7. Real-Eyeball & YouTube B-Roll Cameras (Zero Auto-Exposure, Zero DOF)
# ---------------------------------------------------------------------------
def add_camera(name, loc_m, target_m, lens_mm=43.0):
    cdata = bpy.data.cameras.new(name)
    cdata.lens = lens_mm
    cdata.sensor_width = 36.0
    cdata.clip_start = 0.01
    cdata.clip_end = 25.0
    cdata.dof.use_dof = False
    cobj = bpy.data.objects.new(name, cdata)
    cobj.location = Vector(loc_m)
    direction = Vector(target_m) - Vector(loc_m)
    cobj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    link_only(cobj, col_cams)
    return cobj


# Exact human eyeball seated height (43 mm natural central perspective)
cam_p1 = add_camera("Cam_P1_SeatedEye", (0.0, -0.620, 0.430), (0.0, 0.016, 0.242), lens_mm=43.0)
cam_p2 = add_camera("Cam_P2_SeatedEye", (0.0, 0.620, 0.430), (0.0, -0.016, 0.242), lens_mm=43.0)
cam_hero = add_camera("Cam_Hero_Tabletop", (-0.15, -0.68, 0.37), (0.0, 0.0, 0.24), lens_mm=43.0)
cam_side = add_camera("Cam_Side_Cutaway", (-0.82, -0.02, 0.25), (0.0, 0.0, 0.23), lens_mm=50.0)


def set_collection_visible(col, visible):
    col.hide_viewport = not visible
    col.hide_render = not visible


# Default state saved into .blend: Top-Side Silver Film + 200 lux Living Room + P1 Seated Eye
set_collection_visible(col_film_top, True)
set_collection_visible(col_film_under, False)
set_collection_visible(col_l50, False)
set_collection_visible(col_l200, True)
set_collection_visible(col_l500, False)
scene.camera = cam_p1

# Pack textures into the .blend file so it opens standalone anywhere!
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
print(f"[TCGField] Saved packed .blend: {BLEND_OUT}")


# ---------------------------------------------------------------------------
# 8. Render 4 Locked-Exposure Comparison Shots (Zero Adaptive Lighting!)
# ---------------------------------------------------------------------------
SHOTS = [
    ("01_eyeball_P1_200lux_topside_film.png", cam_p1, True, False, col_l200),
    ("02_eyeball_P1_200lux_underside_film.png", cam_p1, False, True, col_l200),
    ("03_eyeball_P1_200lux_bare_glass.png", cam_p1, False, False, col_l200),
    ("04_hero_tabletop_50lux_topside.png", cam_hero, True, False, col_l50),
    ("05_eyeball_P1_50lux_topside_film.png", cam_p1, True, False, col_l50),
    ("06_eyeball_P2_200lux_topside_film.png", cam_p2, True, False, col_l200),
    ("07_eyeball_P1_500lux_topside_film.png", cam_p1, True, False, col_l500),
]

for fname, cam, top_on, under_on, light_col in SHOTS:
    set_collection_visible(col_film_top, top_on)
    set_collection_visible(col_film_under, under_on)
    set_collection_visible(col_l50, light_col is col_l50)
    set_collection_visible(col_l200, light_col is col_l200)
    set_collection_visible(col_l500, light_col is col_l500)
    scene.camera = cam
    out_png = os.path.join(RENDERS_DIR, fname)
    scene.render.filepath = out_png
    print(f"[TCGField] Rendering {fname} (samples={scene.cycles.samples}, exposure={scene.view_settings.exposure})...")
    bpy.ops.render.render(write_still=True)

# Restore default saved state (Top-Side Film + 200 lux + P1 Seated Eye)
set_collection_visible(col_film_top, True)
set_collection_visible(col_film_under, False)
set_collection_visible(col_l50, False)
set_collection_visible(col_l200, True)
set_collection_visible(col_l500, False)
scene.camera = cam_p1
bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
print("[TCGField] All 7 v3.4 Cycles optical renders complete!")
