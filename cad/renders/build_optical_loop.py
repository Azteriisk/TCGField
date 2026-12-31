"""TCGField v3.4 — Realistic PBR & Seamless 360-Degree Looping Cycles Optical Animation.

Features:
  - Strict zero-adaptive-lighting & locked manual exposure preserved:
      * use_adaptive_sampling = False
      * use_light_tree = False
      * sample_clamp_direct = 0.0 / sample_clamp_indirect = 0.0
      * AgX / look='None' / exposure = 0.0 / gamma = 1.0 / use_nodes = False
  - Realistic procedural PBR materials:
      * 0.20 mm FDM horizontal Z-layer lines + Textured PEI micro-grain (PLA, PETG, keycaps)
      * Knurled brushed anodized aluminum EC11 rotary knobs
      * Fine brushed black titanium iPhone 15 Pro frames
      * Multi-octave procedural walnut wood tabletop grain + wood-pore bump
      * Woven neoprene dark fabric TCG playmat with sheen
      * Eggshell painted drywall indoor walls
  - Real synced live animated OLED gameplay image sequences captured from app/dist
    (192 frames @ 24 fps = 8.0 s seamless loop, ZERO fake floating hologram meshes)
  - Full 360-degree camera orbit starting at P1 seated eye, smoothly pulling
    10_center_blackout_divider UP (+220 mm) as we pass the side profile, sweeping
    through P2's seated view of the opposite hologram, re-inserting the divider,
    and returning seamlessly to Frame 1 (Frame 193 === Frame 1).
  - Synchronized physical MX keycap presses, EC11 knob turns (exact 360 deg loop),
    and WS2812B LED diffuser flashes timed to the live OLED gameplay actions.
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector

REPO = r"C:\Users\thera\code\TCGField"
TIER3_DIR = os.path.join(REPO, "cad", "exports", "tier3")
RENDERS_DIR = os.path.join(REPO, "cad", "renders")
LOOP_TEX_DIR = os.path.join(RENDERS_DIR, "textures", "loop")
FRAMES_OUT_DIR = r"C:\Users\thera\.gemini\antigravity\brain\46dd7cf8-cfaf-44f9-ae42-440f214dfead\scratch\loop_frames"
BLEND_OUT = os.path.join(RENDERS_DIR, "tcgfield_optical_loop.blend")

P1_SEQ_FIRST = os.path.join(LOOP_TEX_DIR, "p1_0001.png")
P2_SEQ_FIRST = os.path.join(LOOP_TEX_DIR, "p2_0001.png")

os.makedirs(RENDERS_DIR, exist_ok=True)
os.makedirs(FRAMES_OUT_DIR, exist_ok=True)
for fname in os.listdir(FRAMES_OUT_DIR):
    if fname.endswith(".png"):
        os.remove(os.path.join(FRAMES_OUT_DIR, fname))

MM = 0.001
TOTAL_FRAMES = 240
FPS = 24
YGO_ART_DIR = r"C:\Users\thera\.gemini\antigravity\brain\46dd7cf8-cfaf-44f9-ae42-440f214dfead\scratch\ygo_art"
DM_ART_PATH = os.path.join(YGO_ART_DIR, "46986414.jpg")
BE_ART_PATH = os.path.join(YGO_ART_DIR, "89631139.jpg")

# ---------------------------------------------------------------------------
# 1. Clean Blank Scene & Strict Zero-Adaptive Cycles GPU Setup
# ---------------------------------------------------------------------------
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"

prefs = bpy.context.preferences.addons.get("cycles")
gpu_enabled = False
backend_used = "CPU"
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
                backend_used = backend
                print(f"[TCGField Loop] Cycles GPU enabled: {backend} ({len(devs)} device(s))")
                break
        except Exception:
            pass
if not gpu_enabled:
    scene.cycles.device = "CPU"
    print("[TCGField Loop] WARNING: Cycles running on CPU!")

# STRICT ZERO ADAPTIVE LIGHTING / SAMPLING / CLAMPING / AUTO-EXPOSURE
scene.cycles.use_adaptive_sampling = False
if hasattr(scene.cycles, "use_light_tree"):
    scene.cycles.use_light_tree = False
if hasattr(scene.cycles, "use_auto_tile"):
    scene.cycles.use_auto_tile = False
scene.cycles.sample_clamp_direct = 0.0
scene.cycles.sample_clamp_indirect = 0.0
scene.cycles.samples = 64 if gpu_enabled else 24
scene.render.use_persistent_data = True

scene.cycles.max_bounces = 10
scene.cycles.diffuse_bounces = 4
scene.cycles.glossy_bounces = 6
scene.cycles.transmission_bounces = 8
scene.cycles.transparent_max_bounces = 8
scene.cycles.volume_bounces = 0
scene.cycles.caustics_reflective = True
scene.cycles.caustics_refractive = True

# Clean denoiser (noise removal only — zero exposure/luminance shift)
scene.cycles.use_denoising = True
denoiser_set = False
for dname in ("OPTIX", "OPENIMAGEDENOISE"):
    try:
        scene.cycles.denoiser = dname
        denoiser_set = True
        print(f"[TCGField Loop] Denoiser enabled: {dname}")
        break
    except Exception:
        pass
if not denoiser_set:
    scene.cycles.use_denoising = False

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
scene.use_nodes = False

scene.render.resolution_x = 1280
scene.render.resolution_y = 720
scene.render.resolution_percentage = 100
scene.render.fps = FPS
scene.frame_start = 1
scene.frame_end = TOTAL_FRAMES
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"

# Pitch-black exterior world (strictly calibrated ceiling lamp drives all room light)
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
# 2. Realistic Procedural PBR Materials (FDM Layer Lines, Walnut, Neoprene)
# ---------------------------------------------------------------------------
def set_sock(node, names, val):
    for n in names:
        if n in node.inputs:
            node.inputs[n].default_value = val
            return


def make_fdm_material(name, base_color, rough_min, rough_max, coat=0.0, spec=0.35, bump_layer=0.045, bump_grain=0.035):
    """Realistic 0.20 mm FDM printed filament w/ subtle Z-layer lines + Textured PEI micro-grain."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.0
    bsdf.inputs["IOR"].default_value = 1.48
    set_sock(bsdf, ["Specular IOR Level"], spec)
    if coat > 0.0:
        set_sock(bsdf, ["Coat Weight", "Clearcoat"], coat)
        set_sock(bsdf, ["Coat Roughness", "Clearcoat Roughness"], 0.24)

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")

    # 0.20 mm horizontal FDM layer lines along Object Z (scale tuned for meter-space STLs)
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"
    wave.bands_direction = "Z"
    wave.wave_profile = "SIN"
    wave.inputs["Scale"].default_value = 500.0
    wave.inputs["Distortion"].default_value = 0.35
    wave.inputs["Detail"].default_value = 1.0
    nt.links.new(tex_coord.outputs["Object"], wave.inputs["Vector"])

    # Fine Textured PEI / filament matte micro-grain
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 1850.0
    noise.inputs["Detail"].default_value = 6.0
    noise.inputs["Roughness"].default_value = 0.62
    nt.links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])

    # Map micro-grain to subtle roughness variation
    rmap = nt.nodes.new("ShaderNodeMapRange")
    rmap.inputs["From Min"].default_value = 0.25
    rmap.inputs["From Max"].default_value = 0.78
    rmap.inputs["To Min"].default_value = rough_min
    rmap.inputs["To Max"].default_value = rough_max
    nt.links.new(noise.outputs["Fac"], rmap.inputs["Value"])
    nt.links.new(rmap.outputs["Result"], bsdf.inputs["Roughness"])

    # Chain layer-line bump + fine PEI grain bump
    b_grain = nt.nodes.new("ShaderNodeBump")
    b_grain.inputs["Strength"].default_value = bump_grain
    b_grain.inputs["Distance"].default_value = 0.00018
    nt.links.new(noise.outputs["Fac"], b_grain.inputs["Height"])

    b_layer = nt.nodes.new("ShaderNodeBump")
    b_layer.inputs["Strength"].default_value = bump_layer
    b_layer.inputs["Distance"].default_value = 0.00015
    nt.links.new(wave.outputs["Fac"], b_layer.inputs["Height"])
    nt.links.new(b_grain.outputs["Normal"], b_layer.inputs["Normal"])
    nt.links.new(b_layer.outputs["Normal"], bsdf.inputs["Normal"])

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_knurled_metal_material(name, base_color=(0.055, 0.058, 0.064)):
    """Anodized aluminum EC11 rotary knob with subtle vertical knurl flutes."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.90
    bsdf.inputs["Roughness"].default_value = 0.28

    tc = nt.nodes.new("ShaderNodeTexCoord")
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"
    wave.bands_direction = "X"
    wave.inputs["Scale"].default_value = 320.0
    wave.inputs["Distortion"].default_value = 0.0
    nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.22
    bump.inputs["Distance"].default_value = 0.0004
    nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_brushed_titanium_material(name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (0.068, 0.072, 0.078, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.92

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (240.0, 22.0, 22.0)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])

    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 10.0
    noise.inputs["Detail"].default_value = 5.0
    nt.links.new(mp.outputs["Vector"], noise.inputs["Vector"])

    rmap = nt.nodes.new("ShaderNodeMapRange")
    rmap.inputs["To Min"].default_value = 0.26
    rmap.inputs["To Max"].default_value = 0.40
    nt.links.new(noise.outputs["Fac"], rmap.inputs["Value"])
    nt.links.new(rmap.outputs["Result"], bsdf.inputs["Roughness"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.05
    bump.inputs["Distance"].default_value = 0.0001
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_walnut_material(name):
    """Organic low-contrast oiled walnut wood grain tabletop (zero zebra striping)."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    set_sock(bsdf, ["Coat Weight", "Clearcoat"], 0.14)
    set_sock(bsdf, ["Coat Roughness", "Clearcoat Roughness"], 0.36)
    set_sock(bsdf, ["Specular IOR Level"], 0.40)

    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.2, 7.5, 1.0)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])

    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 3.8
    noise.inputs["Detail"].default_value = 7.0
    noise.inputs["Roughness"].default_value = 0.58
    nt.links.new(mp.outputs["Vector"], noise.inputs["Vector"])

    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"
    wave.bands_direction = "X"
    wave.inputs["Scale"].default_value = 1.1
    wave.inputs["Distortion"].default_value = 4.2
    wave.inputs["Detail"].default_value = 3.0
    nt.links.new(mp.outputs["Vector"], wave.inputs["Vector"])

    blend = nt.nodes.new("ShaderNodeMix")
    blend.data_type = "FLOAT"
    blend.inputs["Factor"].default_value = 0.28
    nt.links.new(noise.outputs["Fac"], blend.inputs["A"])
    nt.links.new(wave.outputs["Fac"], blend.inputs["B"])

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.15
    ramp.color_ramp.elements[0].color = (0.052, 0.029, 0.016, 1.0)
    e_mid = ramp.color_ramp.elements.new(0.55)
    e_mid.color = (0.082, 0.047, 0.026, 1.0)
    ramp.color_ramp.elements[1].position = 0.90
    ramp.color_ramp.elements[1].color = (0.108, 0.064, 0.036, 1.0)
    nt.links.new(blend.outputs["Result"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])

    rmap = nt.nodes.new("ShaderNodeMapRange")
    rmap.inputs["To Min"].default_value = 0.40
    rmap.inputs["To Max"].default_value = 0.54
    nt.links.new(blend.outputs["Result"], rmap.inputs["Value"])
    nt.links.new(rmap.outputs["Result"], bsdf.inputs["Roughness"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.05
    bump.inputs["Distance"].default_value = 0.0004
    nt.links.new(blend.outputs["Result"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_playmat_material(name):
    """Woven neoprene dark TCG playmat fabric with subtle cloth sheen & micro-weave bump."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.90
    set_sock(bsdf, ["Specular IOR Level"], 0.12)
    set_sock(bsdf, ["Sheen Weight", "Sheen"], 0.45)

    tc = nt.nodes.new("ShaderNodeTexCoord")
    w_x = nt.nodes.new("ShaderNodeTexWave")
    w_x.bands_direction = "X"
    w_x.inputs["Scale"].default_value = 420.0
    nt.links.new(tc.outputs["Object"], w_x.inputs["Vector"])

    w_y = nt.nodes.new("ShaderNodeTexWave")
    w_y.bands_direction = "Y"
    w_y.inputs["Scale"].default_value = 420.0
    nt.links.new(tc.outputs["Object"], w_y.inputs["Vector"])

    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "FLOAT"
    mix.inputs["Factor"].default_value = 0.5
    nt.links.new(w_x.outputs["Fac"], mix.inputs["A"])
    nt.links.new(w_y.outputs["Fac"], mix.inputs["B"])

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.2
    ramp.color_ramp.elements[0].color = (0.068, 0.075, 0.092, 1.0)
    ramp.color_ramp.elements[1].position = 0.85
    ramp.color_ramp.elements[1].color = (0.105, 0.116, 0.138, 1.0)
    nt.links.new(mix.outputs["Result"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.11
    bump.inputs["Distance"].default_value = 0.0003
    nt.links.new(mix.outputs["Result"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_drywall_material(name):
    """Painted neutral indoor drywall with subtle eggshell roller micro-stipple."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (0.41, 0.40, 0.38, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.88
    set_sock(bsdf, ["Specular IOR Level"], 0.12)

    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 65.0
    noise.inputs["Detail"].default_value = 4.0
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])

    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.04
    bump.inputs["Distance"].default_value = 0.0006
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_addressable_led_diffuser(name, base_color, wave_color, base_strength=0.65):
    """Addressable WS2812B front LED diffuser with center-outward (X=0 -> ±84 mm) wave control."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (0.88, 0.86, 0.82, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.40

    tc = nt.nodes.new("ShaderNodeNewGeometry")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Position"], sep.inputs["Vector"])

    ab = nt.nodes.new("ShaderNodeMath")
    ab.operation = "ABSOLUTE"
    nt.links.new(sep.outputs["X"], ab.inputs[0])

    norm = nt.nodes.new("ShaderNodeMath")
    norm.operation = "DIVIDE"
    norm.inputs[1].default_value = 0.084  # half width of 168 mm diffuser
    nt.links.new(ab.outputs["Value"], norm.inputs[0])

    u_wave_front = nt.nodes.new("ShaderNodeValue")
    u_wave_front.name = "u_wave_front"
    u_wave_front.outputs[0].default_value = 0.0

    # Smooth feather edge around expanding center-outward wave front
    sub = nt.nodes.new("ShaderNodeMath")
    sub.operation = "SUBTRACT"
    nt.links.new(u_wave_front.outputs[0], sub.inputs[0])
    nt.links.new(norm.outputs["Value"], sub.inputs[1])

    wave_fac = nt.nodes.new("ShaderNodeMapRange")
    wave_fac.clamp = True
    wave_fac.inputs["From Min"].default_value = -0.06
    wave_fac.inputs["From Max"].default_value = 0.14
    wave_fac.inputs["To Min"].default_value = 0.0
    wave_fac.inputs["To Max"].default_value = 1.0
    nt.links.new(sub.outputs["Value"], wave_fac.inputs["Value"])

    u_base_color = nt.nodes.new("ShaderNodeRGB")
    u_base_color.name = "u_base_color"
    u_base_color.outputs[0].default_value = (*base_color, 1.0)

    u_wave_color = nt.nodes.new("ShaderNodeRGB")
    u_wave_color.name = "u_wave_color"
    u_wave_color.outputs[0].default_value = (*wave_color, 1.0)

    col_mix = nt.nodes.new("ShaderNodeMix")
    col_mix.data_type = "RGBA"
    nt.links.new(wave_fac.outputs["Result"], col_mix.inputs[0])
    nt.links.new(u_base_color.outputs[0], col_mix.inputs[6])
    nt.links.new(u_wave_color.outputs[0], col_mix.inputs[7])

    u_base_strength = nt.nodes.new("ShaderNodeValue")
    u_base_strength.name = "u_base_strength"
    u_base_strength.outputs[0].default_value = base_strength

    u_wave_strength = nt.nodes.new("ShaderNodeValue")
    u_wave_strength.name = "u_wave_strength"
    u_wave_strength.outputs[0].default_value = base_strength

    str_mix = nt.nodes.new("ShaderNodeMix")
    str_mix.data_type = "FLOAT"
    nt.links.new(wave_fac.outputs["Result"], str_mix.inputs[0])
    nt.links.new(u_base_strength.outputs[0], str_mix.inputs[2])
    nt.links.new(u_wave_strength.outputs[0], str_mix.inputs[3])

    nt.links.new(col_mix.outputs[2], bsdf.inputs["Emission Color"])
    nt.links.new(str_mix.outputs[0], bsdf.inputs["Emission Strength"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_ygo_card_materials(tag, art_path):
    """Realistic glossy laminated Yu-Gi-Oh! front art + warm brown matte card back."""
    mat_front = bpy.data.materials.new(f"Mat_YGO_Front_{tag}")
    mat_front.use_nodes = True
    nt = mat_front.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.24
    set_sock(bsdf, ["Coat Weight", "Clearcoat"], 0.35)
    set_sock(bsdf, ["Coat Roughness", "Clearcoat Roughness"], 0.16)
    tex = nt.nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(art_path, check_existing=False)
    img.colorspace_settings.name = "sRGB"
    tex.image = img
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    mat_back = bpy.data.materials.new(f"Mat_YGO_Back_{tag}")
    mat_back.use_nodes = True
    bsdf_b = mat_back.node_tree.nodes.get("Principled BSDF")
    bsdf_b.inputs["Base Color"].default_value = (0.20, 0.10, 0.045, 1.0)
    bsdf_b.inputs["Roughness"].default_value = 0.56
    return mat_front, mat_back


mat_pla_black = make_fdm_material("Mat_PLA_Pure_AbsoluteBlack", (0.044, 0.046, 0.050), 0.62, 0.78, coat=0.0, spec=0.30, bump_layer=0.045, bump_grain=0.032)
mat_pla_divider = make_fdm_material("Mat_PLA_Blackout_Divider", (0.030, 0.032, 0.035), 0.72, 0.86, coat=0.0, spec=0.22, bump_layer=0.035, bump_grain=0.038)
mat_petg_black = make_fdm_material("Mat_PETG_Matte_Black", (0.060, 0.064, 0.072), 0.36, 0.48, coat=0.14, spec=0.46, bump_layer=0.055, bump_grain=0.025)
mat_keycap_red = make_fdm_material("Mat_PLA_Matte_ScarletRed", (0.64, 0.055, 0.035), 0.48, 0.60, coat=0.0, spec=0.36, bump_layer=0.028, bump_grain=0.035)
mat_led_ivory = make_addressable_led_diffuser("Mat_LED_Diffuser_Ivory", (0.46, 0.06, 1.0), (0.62, 0.14, 1.0), 1.05)
mat_led_ivory_p2 = make_addressable_led_diffuser("Mat_LED_Diffuser_Ivory_P2", (0.03, 0.45, 1.0), (0.0, 1.0, 0.20), 0.85)
mat_mx_body = make_fdm_material("Mat_MX_Switch_Body", (0.028, 0.028, 0.032), 0.55, 0.65, coat=0.0, spec=0.30, bump_layer=0.01, bump_grain=0.015)
mat_knob = make_knurled_metal_material("Mat_EC11_Anodized_Knob")
mat_iphone_ti = make_brushed_titanium_material("Mat_iPhone15Pro_BlackTitanium")
mat_ugreen_brick = make_fdm_material("Mat_UGREEN_X767_MatteBlack", (0.04, 0.042, 0.046), 0.46, 0.56, coat=0.0, spec=0.36, bump_layer=0.0, bump_grain=0.02)

# Real 1.9 mm Soda-Lime Tempered Glass (IOR = 1.52) w/ microscopic surface variation
mat_glass = bpy.data.materials.new("Mat_TemperedGlass_1p9mm_IOR152")
mat_glass.use_nodes = True
gnt = mat_glass.node_tree
gnt.nodes.clear()
g_out = gnt.nodes.new("ShaderNodeOutputMaterial")
g_bsdf = gnt.nodes.new("ShaderNodeBsdfGlass")
g_bsdf.inputs["Color"].default_value = (0.985, 0.996, 0.990, 1.0)
g_bsdf.inputs["IOR"].default_value = 1.52
g_tc = gnt.nodes.new("ShaderNodeTexCoord")
g_noise = gnt.nodes.new("ShaderNodeTexNoise")
g_noise.inputs["Scale"].default_value = 18.0
g_noise.inputs["Detail"].default_value = 3.0
gnt.links.new(g_tc.outputs["Object"], g_noise.inputs["Vector"])
g_rmap = gnt.nodes.new("ShaderNodeMapRange")
g_rmap.inputs["From Min"].default_value = 0.2
g_rmap.inputs["From Max"].default_value = 0.85
g_rmap.inputs["To Min"].default_value = 0.003
g_rmap.inputs["To Max"].default_value = 0.016
gnt.links.new(g_noise.outputs["Fac"], g_rmap.inputs["Value"])
gnt.links.new(g_rmap.outputs["Result"], g_bsdf.inputs["Roughness"])
gnt.links.new(g_bsdf.outputs["BSDF"], g_out.inputs["Surface"])

# Real Rabbitgoo Silver Reflective Film (VLR=55%, VLT=20%, absorbed=25%) + Subtle Real-World Imperfections:
#   - Micro squeegee wave / static-cling ripple (ultra-subtle normal shimmer during orbit)
#   - Faint anisotropic cloth wipe / smudge roughness (0.009..0.042) + soft scatter haze
#   - Scattered microscopic optical dust motes (sparse Voronoi specks masked by Noise)
#   - 2% outer clear-polyester secondary sheen (subtle realistic edge ghosting)
mat_silver_film = bpy.data.materials.new("Mat_Rabbitgoo_SilverFilm_R55_T20")
mat_silver_film.use_nodes = True
fnt = mat_silver_film.node_tree
fnt.nodes.clear()
f_out = fnt.nodes.new("ShaderNodeOutputMaterial")
f_tc = fnt.nodes.new("ShaderNodeTexCoord")

# Micro squeegee ripple bump
f_ripple = fnt.nodes.new("ShaderNodeTexNoise")
f_ripple.inputs["Scale"].default_value = 12.0
f_ripple.inputs["Detail"].default_value = 2.0
fnt.links.new(f_tc.outputs["Object"], f_ripple.inputs["Vector"])
f_bump = fnt.nodes.new("ShaderNodeBump")
f_bump.inputs["Strength"].default_value = 0.010
f_bump.inputs["Distance"].default_value = 0.00004
fnt.links.new(f_ripple.outputs["Fac"], f_bump.inputs["Height"])

# Faint anisotropic cloth wipe / edge smudge haze
f_mp_wipe = fnt.nodes.new("ShaderNodeMapping")
f_mp_wipe.inputs["Scale"].default_value = (9.0, 24.0, 9.0)
fnt.links.new(f_tc.outputs["Object"], f_mp_wipe.inputs["Vector"])
f_wipe = fnt.nodes.new("ShaderNodeTexNoise")
f_wipe.inputs["Scale"].default_value = 1.6
f_wipe.inputs["Detail"].default_value = 4.0
fnt.links.new(f_mp_wipe.outputs["Vector"], f_wipe.inputs["Vector"])

f_rough = fnt.nodes.new("ShaderNodeMapRange")
f_rough.inputs["From Min"].default_value = 0.30
f_rough.inputs["From Max"].default_value = 0.80
f_rough.inputs["To Min"].default_value = 0.009
f_rough.inputs["To Max"].default_value = 0.042
fnt.links.new(f_wipe.outputs["Fac"], f_rough.inputs["Value"])

f_smudge_mask = fnt.nodes.new("ShaderNodeMapRange")
f_smudge_mask.inputs["From Min"].default_value = 0.56
f_smudge_mask.inputs["From Max"].default_value = 0.86
f_smudge_mask.inputs["To Min"].default_value = 0.0
f_smudge_mask.inputs["To Max"].default_value = 0.012
fnt.links.new(f_wipe.outputs["Fac"], f_smudge_mask.inputs["Value"])

# Sparse microscopic dust motes (Voronoi specks masked by low-freq Noise)
f_vor = fnt.nodes.new("ShaderNodeTexVoronoi")
f_vor.inputs["Scale"].default_value = 240.0
fnt.links.new(f_tc.outputs["Object"], f_vor.inputs["Vector"])
f_dust_pts = fnt.nodes.new("ShaderNodeMapRange")
f_dust_pts.inputs["From Min"].default_value = 0.055
f_dust_pts.inputs["From Max"].default_value = 0.015
f_dust_pts.inputs["To Min"].default_value = 0.0
f_dust_pts.inputs["To Max"].default_value = 1.0
fnt.links.new(f_vor.outputs["Distance"], f_dust_pts.inputs["Value"])

f_dust_region = fnt.nodes.new("ShaderNodeTexNoise")
f_dust_region.inputs["Scale"].default_value = 7.5
f_dust_region.inputs["Detail"].default_value = 2.0
fnt.links.new(f_tc.outputs["Object"], f_dust_region.inputs["Vector"])
f_dust_rm = fnt.nodes.new("ShaderNodeMapRange")
f_dust_rm.inputs["From Min"].default_value = 0.58
f_dust_rm.inputs["From Max"].default_value = 0.72
f_dust_rm.inputs["To Min"].default_value = 0.0
f_dust_rm.inputs["To Max"].default_value = 0.35
fnt.links.new(f_dust_region.outputs["Fac"], f_dust_rm.inputs["Value"])

f_dust_mul = fnt.nodes.new("ShaderNodeMath")
f_dust_mul.operation = "MULTIPLY"
fnt.links.new(f_dust_pts.outputs["Result"], f_dust_mul.inputs[0])
fnt.links.new(f_dust_rm.outputs["Result"], f_dust_mul.inputs[1])

f_haze_add = fnt.nodes.new("ShaderNodeMath")
f_haze_add.operation = "MAXIMUM"
fnt.links.new(f_smudge_mask.outputs["Result"], f_haze_add.inputs[0])
fnt.links.new(f_dust_mul.outputs["Value"], f_haze_add.inputs[1])

f_gloss = fnt.nodes.new("ShaderNodeBsdfGlossy")
f_gloss.inputs["Color"].default_value = (0.96, 0.97, 0.98, 1.0)
fnt.links.new(f_rough.outputs["Result"], f_gloss.inputs["Roughness"])
fnt.links.new(f_bump.outputs["Normal"], f_gloss.inputs["Normal"])

f_trans = fnt.nodes.new("ShaderNodeBsdfTransparent")
f_trans.inputs["Color"].default_value = (1.0, 1.0, 1.0, 1.0)
f_abs = fnt.nodes.new("ShaderNodeBsdfDiffuse")
f_abs.inputs["Color"].default_value = (0.01, 0.01, 0.01, 1.0)
f_abs.inputs["Roughness"].default_value = 1.0
f_dust_diff = fnt.nodes.new("ShaderNodeBsdfDiffuse")
f_dust_diff.inputs["Color"].default_value = (0.72, 0.72, 0.70, 1.0)
f_dust_diff.inputs["Roughness"].default_value = 0.85

# Core energy-conserving beamsplitter: 55% glossy + 20% transparent + 25% absorbed
f_mix1 = fnt.nodes.new("ShaderNodeMixShader")
f_mix1.inputs["Fac"].default_value = 20.0 / 45.0
fnt.links.new(f_abs.outputs["BSDF"], f_mix1.inputs[1])
fnt.links.new(f_trans.outputs["BSDF"], f_mix1.inputs[2])
f_mix2 = fnt.nodes.new("ShaderNodeMixShader")
f_mix2.inputs["Fac"].default_value = 0.55
fnt.links.new(f_mix1.outputs["Shader"], f_mix2.inputs[1])
fnt.links.new(f_gloss.outputs["BSDF"], f_mix2.inputs[2])

# Subtle 2% polyester outer sheen for delicate secondary-edge realism
f_sheen = fnt.nodes.new("ShaderNodeBsdfGlossy")
f_sheen.inputs["Color"].default_value = (0.98, 0.99, 1.0, 1.0)
f_sheen.inputs["Roughness"].default_value = 0.06
f_mix_sheen = fnt.nodes.new("ShaderNodeMixShader")
f_mix_sheen.inputs["Fac"].default_value = 0.02
fnt.links.new(f_mix2.outputs["Shader"], f_mix_sheen.inputs[1])
fnt.links.new(f_sheen.outputs["BSDF"], f_mix_sheen.inputs[2])

# Layer tiny smudge haze & dust specks softly over film
f_mix_dust = fnt.nodes.new("ShaderNodeMixShader")
fnt.links.new(f_haze_add.outputs["Value"], f_mix_dust.inputs["Fac"])
fnt.links.new(f_mix_sheen.outputs["Shader"], f_mix_dust.inputs[1])
fnt.links.new(f_dust_diff.outputs["BSDF"], f_mix_dust.inputs[2])
fnt.links.new(f_mix_dust.outputs["Shader"], f_out.inputs["Surface"])


def make_oled_sequence_material(name, first_img_path, strength_100nit_units=8.5):
    """Animated live mirrored iPhone 15 Pro OLED image sequence w/ 4% AR-coated glass sheen."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    tex = nt.nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(first_img_path, check_existing=False)
    img.source = "SEQUENCE"
    img.colorspace_settings.name = "sRGB"
    tex.image = img
    tex.image_user.frame_duration = TOTAL_FRAMES
    tex.image_user.frame_start = 1
    tex.image_user.frame_offset = 0
    tex.image_user.use_cyclic = True
    tex.image_user.use_auto_refresh = True
    tex.extension = "CLIP"
    emit = nt.nodes.new("ShaderNodeEmission")
    emit.inputs["Strength"].default_value = strength_100nit_units
    nt.links.new(tex.outputs["Color"], emit.inputs["Color"])
    ar_glass = nt.nodes.new("ShaderNodeBsdfGlossy")
    ar_glass.inputs["Color"].default_value = (0.95, 0.96, 0.98, 1.0)
    ar_glass.inputs["Roughness"].default_value = 0.04
    mix_ar = nt.nodes.new("ShaderNodeMixShader")
    mix_ar.inputs["Fac"].default_value = 0.04
    nt.links.new(emit.outputs["Emission"], mix_ar.inputs[1])
    nt.links.new(ar_glass.outputs["BSDF"], mix_ar.inputs[2])
    nt.links.new(mix_ar.outputs["Shader"], out.inputs["Surface"])
    return mat


mat_oled_p1 = make_oled_sequence_material("Mat_iPhone15Pro_OLED_P1_850nit", P1_SEQ_FIRST, 8.5)
mat_oled_p2 = make_oled_sequence_material("Mat_iPhone15Pro_OLED_P2_850nit", P2_SEQ_FIRST, 8.5)

mat_wood = make_walnut_material("Mat_Table_Walnut")
mat_playmat = make_playmat_material("Mat_TCG_Playmat_DarkFabric")
mat_walls = make_drywall_material("Mat_Room_Walls_Neutral")
mat_ref_card = make_fdm_material("Mat_White_Calibration_Card", (0.86, 0.85, 0.82), 0.72, 0.82, coat=0.0, spec=0.25, bump_layer=0.0, bump_grain=0.015)


# ---------------------------------------------------------------------------
# 3. Import Real TCGField v3.4 Tier 3 CAD STLs (mm -> m)
# ---------------------------------------------------------------------------
def import_stl(filename, mat, col, rot_z=0.0, loc_mm=None, rot_x=0.0):
    fp = os.path.join(TIER3_DIR, filename)
    before = set(bpy.data.objects)
    if hasattr(bpy.ops.wm, "stl_import"):
        bpy.ops.wm.stl_import(filepath=fp, global_scale=MM)
    else:
        bpy.ops.import_mesh.stl(filepath=fp, global_scale=MM)
    obj = list(set(bpy.data.objects) - before)[0]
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

divider_obj = import_stl("10_center_blackout_divider.stl", mat_pla_divider, col_cad)

for f in ["06_top_deck_p1.stl", "07_top_deck_p2.stl", "15_power_plenum.stl", "16_power_plenum_lid.stl"]:
    import_stl(f, mat_petg_black, col_cad)

import_stl("27_glare_visor.stl", mat_pla_divider, col_cad)
v2 = import_stl("27_glare_visor.stl", mat_pla_divider, col_cad, rot_z=math.pi)
v2.name = "27_glare_visor_p2"

b1 = import_stl("28_lower_glare_baffle.stl", mat_pla_divider, col_v34_seals)
b1.name = "28_lower_glare_baffle_p1"
b2 = import_stl("28_lower_glare_baffle.stl", mat_pla_divider, col_v34_seals, rot_z=math.pi)
b2.name = "28_lower_glare_baffle_p2"
bz1 = import_stl("31_phone_bezel_6p1in.stl", mat_pla_divider, col_v34_seals, loc_mm=(0.0, -112.0, 370.5))
bz1.name = "31_phone_bezel_6p1in_p1"
bz2 = import_stl("31_phone_bezel_6p1in.stl", mat_pla_divider, col_v34_seals, loc_mm=(0.0, 112.0, 370.5))
bz2.name = "31_phone_bezel_6p1in_p2"

bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, (167.0 + 14.5) * MM))
ugreen = bpy.context.active_object
ugreen.name = "ref_UGREEN_X767_65W_GaN"
ugreen.scale = (73.0 * MM, 69.0 * MM, 29.0 * MM)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
ugreen.data.materials.append(mat_ugreen_brick)
link_only(ugreen, col_cad)

import_stl("19_led_diffuser_p1.stl", mat_led_ivory, col_cad)
import_stl("22_led_diffuser_p2.stl", mat_led_ivory_p2, col_cad)

keycaps = {}
knobs = {}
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
        keycaps[f"{side_name}_{tag}"] = cap

    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=7.8 * MM, depth=13.0 * MM, location=(ec_xy[0] * MM, ec_xy[1] * MM, (189.5 + 6.5) * MM))
    knob = bpy.context.active_object
    knob.name = f"ec11_knob_{side_name}"
    knob.data.materials.append(mat_knob)
    link_only(knob, col_cad)
    knobs[side_name] = knob


# ---------------------------------------------------------------------------
# 4. Real 1.9 mm Glass, Top-Side Silver Film & Both iPhone 15 Pros
# ---------------------------------------------------------------------------
def create_glass_and_films(tag, side):
    cy = side * 93.095 * MM
    cz = 261.095 * MM
    rx = -side * math.pi / 4.0
    n = Vector((0.0, side / math.sqrt(2.0), 1.0 / math.sqrt(2.0)))

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, cy, cz), rotation=(rx, 0.0, 0.0))
    g = bpy.context.active_object
    g.name = f"tempered_glass_{tag}_1p9mm"
    g.scale = (202.0 * MM, 252.0 * MM, 1.9 * MM)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    g.data.materials.append(mat_glass)
    link_only(g, col_glass)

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


def build_iphone15_pro(tag, side, oled_mat):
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

    half_w = 70.5 * MM
    y_inner = side * (112.0 - 32.5) * MM
    y_outer = side * (112.0 + 32.5) * MM
    x_left = -side * (-half_w) if side < 0 else half_w
    x_right = -x_left
    z_emit = z_screen - 0.1 * MM

    mesh = bpy.data.meshes.new(f"iPhone15Pro_OLED_Mesh_{tag}")
    bm = bmesh.new()
    v0 = bm.verts.new((x_left, y_inner, z_emit))
    v1 = bm.verts.new((x_left, y_outer, z_emit))
    v2 = bm.verts.new((x_right, y_outer, z_emit))
    v3 = bm.verts.new((x_right, y_inner, z_emit))
    face = bm.faces.new((v0, v1, v2, v3))
    bm.normal_update()
    if face.normal.z > 0:
        face.normal_flip()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    coord_uv = {
        (round(x_left, 5), round(y_inner, 5)): (0.0, 0.0),
        (round(x_left, 5), round(y_outer, 5)): (0.0, 1.0),
        (round(x_right, 5), round(y_outer, 5)): (1.0, 1.0),
        (round(x_right, 5), round(y_inner, 5)): (1.0, 0.0),
    }
    for loop in face.loops:
        loop[uv_layer].uv = coord_uv[(round(loop.vert.co.x, 5), round(loop.vert.co.y, 5))]
    bm.to_mesh(mesh)
    bm.free()

    scr = bpy.data.objects.new(f"iPhone15Pro_OLED_{tag}", mesh)
    scr.data.materials.append(oled_mat)
    link_only(scr, col_phones)


build_iphone15_pro("P1", -1.0, mat_oled_p1)
build_iphone15_pro("P2", +1.0, mat_oled_p2)


# ---------------------------------------------------------------------------
# 5. Environment & Calibrated Room Lamps
# ---------------------------------------------------------------------------
bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, -0.02))
table = bpy.context.active_object
table.name = "Tabletop_Surface"
table.scale = (1.8, 1.6, 0.04)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
table.data.materials.append(mat_wood)
link_only(table, col_env)

bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, 0.0012))
playmat = bpy.context.active_object
playmat.name = "TCG_Playmat_610x900"
playmat.scale = (0.61, 0.90, 0.0024)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
playmat.data.materials.append(mat_playmat)
link_only(playmat, col_env)

def build_physical_ygo_card(name, tag, art_path, loc, rot_euler):
    """Real 59 x 86 x 0.45 mm Yu-Gi-Oh! card w/ official top art & warm brown back."""
    mat_front, mat_back = make_ygo_card_materials(tag, art_path)
    hw, hh, ht = 0.059 / 2.0, 0.086 / 2.0, 0.00045 / 2.0
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm = bmesh.new()
    # 8 box verts
    v = [
        bm.verts.new((-hw, -hh, -ht)), bm.verts.new((hw, -hh, -ht)),
        bm.verts.new((hw, hh, -ht)), bm.verts.new((-hw, hh, -ht)),
        bm.verts.new((-hw, -hh, ht)), bm.verts.new((hw, -hh, ht)),
        bm.verts.new((hw, hh, ht)), bm.verts.new((-hw, hh, ht)),
    ]
    f_bot = bm.faces.new((v[0], v[3], v[2], v[1]))
    f_top = bm.faces.new((v[4], v[5], v[6], v[7]))
    f_sides = [
        bm.faces.new((v[0], v[1], v[5], v[4])),
        bm.faces.new((v[1], v[2], v[6], v[5])),
        bm.faces.new((v[2], v[3], v[7], v[6])),
        bm.faces.new((v[3], v[0], v[4], v[7])),
    ]
    f_top.material_index = 0
    f_bot.material_index = 1
    for fs in f_sides:
        fs.material_index = 1
    uv_layer = bm.loops.layers.uv.new("UVMap")
    top_uv = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
    for loop, uv in zip(f_top.loops, top_uv):
        loop[uv_layer].uv = uv
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat_front)
    obj.data.materials.append(mat_back)
    obj.location = loc
    obj.rotation_euler = rot_euler
    link_only(obj, col_env)
    return obj


# Physical Dark Magician resting face-up on P1 playmat
phys_dm = build_physical_ygo_card(
    "Physical_DarkMagician_59x86mm",
    "DM",
    DM_ART_PATH,
    (-0.04, -0.295, 0.0027),
    (0.0, 0.0, 0.08),
)

# Animated Physical Blue-Eyes White Dragon resting on P2 playmat -> taps P2 center NFC ring!
phys_be = build_physical_ygo_card(
    "Physical_BlueEyes_59x86mm",
    "BEWD",
    BE_ART_PATH,
    (0.095, 0.335, 0.0027),
    (0.0, 0.0, -0.14),
)

bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, 1.0))
room = bpy.context.active_object
room.name = "Indoor_Room_Enclosure"
room.scale = (3.2, 3.2, 2.4)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
bm = bmesh.new()
bm.from_mesh(room.data)
bmesh.ops.reverse_faces(bm, faces=bm.faces)
bm.to_mesh(room.data)
bm.free()
room.data.materials.append(mat_walls)
link_only(room, col_env)


def add_room_lamp(name, watts, col_target):
    ldata = bpy.data.lights.new(name=name, type="AREA")
    ldata.shape = "SQUARE"
    ldata.size = 2.0
    ldata.energy = watts
    ldata.color = (1.0, 0.96, 0.91)
    lobj = bpy.data.objects.new(name=name, object_data=ldata)
    lobj.location = (0.0, 0.0, 1.80)
    link_only(lobj, col_target)


add_room_lamp("CeilingLamp_50lux_Dim", 6.25, col_l50)
add_room_lamp("CeilingLamp_200lux_LivingRoom", 25.0, col_l200)
add_room_lamp("CeilingLamp_500lux_GameStore", 62.5, col_l500)


def set_collection_visible(col, visible):
    col.hide_viewport = not visible
    col.hide_render = not visible


set_collection_visible(col_v34_seals, True)
set_collection_visible(col_film_top, True)
set_collection_visible(col_film_under, False)
set_collection_visible(col_l50, False)
set_collection_visible(col_l200, True)
set_collection_visible(col_l500, False)


# ---------------------------------------------------------------------------
# 6. Seamless 192-Frame Looping Choreography (Frame 193 === Frame 1)
# ---------------------------------------------------------------------------
def smoothstep(edge0, edge1, x):
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def hermite(p0, p1, m0, m1, t):
    t2 = t * t
    t3 = t2 * t
    h00 = 2.0 * t3 - 3.0 * t2 + 1.0
    h10 = t3 - 2.0 * t2 + t
    h01 = -2.0 * t3 + 3.0 * t2
    h11 = t3 - t2
    return h00 * p0 + h10 * m0 + h01 * p1 + h11 * m1


def eval_orbit_pose(f):
    if f >= TOTAL_FRAMES + 1:
        theta_deg = 259.0
        r = 0.74
        z = 0.405
        side_w = 0.0
    else:
        frame0 = (f - 1) % TOTAL_FRAMES
        m_p1_out = (22.0 / 76.0) * 36.0  # 10.42105
        m_p2_in = (22.0 / 92.0) * 36.0   # 8.60870
        if frame0 < 76:
            t = frame0 / 76.0
            theta_deg = -101.0 + 22.0 * t
            r = 0.74
            z = 0.405 + 0.020 * math.sin(2.0 * math.pi * t) * math.sin(math.pi * t)
            side_w = 0.0
        elif frame0 < 112:
            t = (frame0 - 76) / 36.0
            theta_deg = hermite(-79.0, 79.0, m_p1_out, m_p2_in, t)
            side_w = math.sin(math.pi * t) ** 2
            r = 0.74 + 0.18 * side_w
            z = 0.405
        elif frame0 < 204:
            t = (frame0 - 112) / 92.0
            theta_deg = 79.0 + 22.0 * t
            r = 0.74
            z = 0.405 + 0.020 * math.sin(2.0 * math.pi * t) * math.sin(math.pi * t)
            side_w = 0.0
        else:
            t = (frame0 - 204) / 36.0
            theta_deg = hermite(101.0, 259.0, m_p2_in, m_p1_out, t)
            side_w = math.sin(math.pi * t) ** 2
            r = 0.74 + 0.18 * side_w
            z = 0.405
    rad = math.radians(theta_deg)
    return Vector((r * math.cos(rad), r * math.sin(rad), z)), side_w


# Orbit Camera (38 mm natural wide-normal eyeball view showing consoles + uncropped lifted divider!)
cdata = bpy.data.cameras.new("Cam_Orbit_Loop")
cdata.lens = 38.0
cdata.sensor_width = 36.0
cdata.clip_start = 0.01
cdata.clip_end = 25.0
cdata.dof.use_dof = False
cam_orbit = bpy.data.objects.new("Cam_Orbit_Loop", cdata)
link_only(cam_orbit, col_cams)
scene.camera = cam_orbit

for f in range(1, TOTAL_FRAMES + 2):  # 1..241 closed periodic loop
    loc, side_w = eval_orbit_pose(f)
    target_pt = Vector((0.0, 0.0, 0.245 + 0.030 * side_w))
    cam_orbit.location = loc
    cam_orbit.rotation_euler = (target_pt - loc).to_track_quat("-Z", "Y").to_euler()
    cam_orbit.keyframe_insert(data_path="location", frame=f)
    cam_orbit.keyframe_insert(data_path="rotation_euler", frame=f)

# Center Blackout Divider: pull UP +105 mm (entire top grab-lip stays 100% inside 16:9 frame!)
div_base_loc = divider_obj.location.copy()
for f in range(1, TOTAL_FRAMES + 2):
    lift = 0.0
    if 66 <= f < 92:
        lift = 0.105 * smoothstep(66, 92, f)
    elif 92 <= f <= 190:
        lift = 0.105
    elif 190 < f <= 216:
        lift = 0.105 * (1.0 - smoothstep(190, 216, f))
    divider_obj.location = (div_base_loc.x, div_base_loc.y, div_base_loc.z + lift)
    divider_obj.keyframe_insert(data_path="location", frame=f)

# Physical Blue-Eyes White Dragon NFC Card Tap Animation — 4-Phase Zero-Clip Trajectory:
#   Phase 1 (120..128): Lift cleanly UP in open air well in front of the console
#   Phase 2 (128..133): Glide horizontally HIGH ABOVE the console (Z = 242 mm!)
#   Phase 3 (133..137): Set straight DOWN flat onto P2's center NFC ring (Z = 190.4 mm)
#   Hold    (137..146): Hold flush on NFC ring while vivid emerald wave fires
#   Phase 4 (146..162): Mirror straight UP -> glide out high -> lower cleanly to playmat
from mathutils import Euler

be_rest = Vector((0.095, 0.335, 0.0027))
be_lift_out = Vector((0.080, 0.325, 0.242))
be_hover_nfc = Vector((0.0, 0.2095, 0.242))
be_tap = Vector((0.0, 0.2095, 0.1904))

card_local_corners = [
    Vector((sx * 0.059 / 2.0, sy * 0.086 / 2.0, sz * 0.00045 / 2.0))
    for sx in (-1.0, 1.0)
    for sy in (-1.0, 1.0)
    for sz in (-1.0, 1.0)
]

clip_count = 0
for f in range(1, TOTAL_FRAMES + 2):
    if f < 120 or f > 162:
        pos = be_rest.copy()
        rot = (0.0, 0.0, -0.14)
    elif f < 128:
        t = smoothstep(120, 128, f)
        pos = be_rest.lerp(be_lift_out, t)
        rot = (-0.16 * math.sin(math.pi * t), 0.0, -0.14 * (1.0 - 0.5 * t))
    elif f < 133:
        t = smoothstep(128, 133, f)
        pos = be_lift_out.lerp(be_hover_nfc, t)
        rot = (-0.08 * (1.0 - t), 0.0, -0.07 * (1.0 - t))
    elif f < 137:
        t = smoothstep(133, 137, f)
        pos = be_hover_nfc.lerp(be_tap, t)
        rot = (0.0, 0.0, 0.0)
    elif f <= 146:
        pos = be_tap.copy()
        rot = (0.0, 0.0, 0.0)
    elif f <= 150:
        t = smoothstep(146, 150, f)
        pos = be_tap.lerp(be_hover_nfc, t)
        rot = (0.0, 0.0, 0.0)
    elif f <= 155:
        t = smoothstep(150, 155, f)
        pos = be_hover_nfc.lerp(be_lift_out, t)
        rot = (-0.08 * t, 0.0, -0.07 * t)
    else:
        t = smoothstep(155, 162, f)
        pos = be_lift_out.lerp(be_rest, t)
        rot = (-0.14 * math.sin(math.pi * t), 0.0, -0.07 - 0.07 * t)

    phys_be.location = pos
    phys_be.rotation_euler = rot
    phys_be.keyframe_insert(data_path="location", frame=f)
    phys_be.keyframe_insert(data_path="rotation_euler", frame=f)

    if 1 <= f <= TOTAL_FRAMES:
        rmat = Euler(rot, "XYZ").to_matrix()
        for lc in card_local_corners:
            wc = pos + (rmat @ lc)
            in_console = abs(wc.x) < 0.097 and 0.184 < wc.y < 0.240 and 0.164 < wc.z < 0.1895
            in_cheek = abs(wc.x) > 0.096 and abs(wc.y) < 0.240 and wc.z < 0.380
            if in_console or in_cheek:
                clip_count += 1
                raise RuntimeError(
                    f"[TCGField Loop] Card tap collision at frame {f}: corner=({wc.x:.4f},{wc.y:.4f},{wc.z:.4f}) "
                    f"console={in_console} cheek={in_cheek}"
                )

print(f"[TCGField Loop] Card tap collision check PASSED: {clip_count} clips across {TOTAL_FRAMES} frames!")


# Physical MX Keycap Presses
def animate_keycap_press(cap_obj, press_frames, depth_m=0.0034):
    base_z = cap_obj.location.z
    cap_obj.location.z = base_z
    cap_obj.keyframe_insert(data_path="location", index=2, frame=1)
    for pf in press_frames:
        for df, dz in ((-2, 0.0), (0, -depth_m), (5, 0.0)):
            fr = pf + df
            if 1 < fr < TOTAL_FRAMES + 1:
                cap_obj.location.z = base_z + dz
                cap_obj.keyframe_insert(data_path="location", index=2, frame=fr)
    cap_obj.location.z = base_z
    cap_obj.keyframe_insert(data_path="location", index=2, frame=TOTAL_FRAMES + 1)


animate_keycap_press(keycaps["p1_action"], [18])
animate_keycap_press(keycaps["p2_action"], [172])


# EC11 Rotary Knobs (exact 360 deg turn = seamless loop!)
def animate_knob_360(knob_obj, seg1_start, seg1_end, seg2_start, seg2_end):
    for f in range(1, TOTAL_FRAMES + 2):
        ang = 0.0
        if f >= seg1_start and f < seg2_start:
            ang = math.pi * smoothstep(seg1_start, seg1_end, f)
        elif f >= seg2_start:
            ang = math.pi + math.pi * smoothstep(seg2_start, seg2_end, f)
        knob_obj.rotation_euler.z = ang
        knob_obj.keyframe_insert(data_path="rotation_euler", index=2, frame=f)


animate_knob_360(knobs["p1"], 40, 56, 218, 232)
animate_knob_360(knobs["p2"], 156, 170, 218, 232)


def key_led_node(mat, node_name, val, frame):
    node = mat.node_tree.nodes.get(node_name)
    if node:
        node.outputs[0].default_value = val
        node.outputs[0].keyframe_insert(data_path="default_value", frame=frame)


# P1 Addressable WS2812B LED Bar: Deep arcane violet standby + vivid center-outward surges!
for f in range(1, TOTAL_FRAMES + 2):
    wf = 0.0
    bcol = (0.46, 0.06, 1.0, 1.0)
    wcol = (0.62, 0.14, 1.0, 1.0)
    bstr = 1.05
    wstr = 1.05
    if 18 <= f <= 30:
        t = (f - 18) / 12.0
        wf = 1.25 * min(1.0, t * 2.0)
        wstr = 1.05 + 1.75 * math.sin(math.pi * t)
    elif 38 <= f <= 48:
        t = (f - 38) / 10.0
        wf = 1.25 * min(1.0, t * 2.2)
        wstr = 1.05 + 1.15 * math.sin(math.pi * t)
    key_led_node(mat_led_ivory, "u_base_color", bcol, f)
    key_led_node(mat_led_ivory, "u_wave_front", wf, f)
    key_led_node(mat_led_ivory, "u_wave_color", wcol, f)
    key_led_node(mat_led_ivory, "u_base_strength", bstr, f)
    key_led_node(mat_led_ivory, "u_wave_strength", wstr, f)

# P2 Addressable WS2812B LED Bar: AgX-saturated Vivid NFC Tap Acceptance Light Show!
#   1..137:   Soft breathing standby ice-blue (0.03, 0.45, 1.0) at 0.85
#   138..146: Blazing center-outward Vivid Emerald Green (0.0, 1.0, 0.20) sweep at 2.6!
#   147..155: Double crisp Ice-White/Mint confirmation blink (0.55, 1.0, 0.92), 3.6 -> 0.8 -> 3.6
#   156..170: Electric Blue-Eyes Cyan (0.02, 0.62, 1.0) summon glow (2.6 -> 1.25)
#   171..184: Burst Stream Attack bright cyan pulse (3.2)
#   218..236: Smooth ease back to standby ice-blue behind solid Side 2 cheek (f=241 === f=1)
for f in range(1, TOTAL_FRAMES + 2):
    standby_b = 0.85 + 0.14 * math.sin(2.0 * math.pi * (f - 1) / TOTAL_FRAMES)
    bcol = (0.03, 0.45, 1.0, 1.0)
    wcol = (0.0, 1.0, 0.20, 1.0)
    wf = 0.0
    bstr = standby_b
    wstr = standby_b

    if 138 <= f <= 146:
        t = (f - 138) / 8.0
        wf = 1.25 * t
        wcol = (0.0, 1.0, 0.20, 1.0)  # Saturated vivid neon emerald sweep!
        wstr = 2.6
    elif 147 <= f <= 155:
        wf = 1.35
        wcol = (0.55, 1.0, 0.92, 1.0)  # Crisp ice-white/mint double blink!
        if f in (147, 148, 149, 153, 154, 155):
            wstr = 3.6
        else:
            wstr = 0.8
    elif 156 <= f <= 170:
        t = (f - 156) / 14.0
        wf = 1.35
        wcol = (0.02, 0.62, 1.0, 1.0)  # Electric Blue-Eyes cyan summon glow!
        wstr = 2.6 - 1.35 * smoothstep(0.0, 1.0, t)
    elif 171 <= f <= 184:
        t = (f - 171) / 13.0
        wf = 1.35
        wcol = (0.02, 0.72, 1.0, 1.0)  # Burst Stream Attack pulse!
        wstr = 1.25 + 1.95 * math.sin(math.pi * t)
    elif 185 <= f <= 217:
        wf = 1.35
        wcol = (0.02, 0.62, 1.0, 1.0)
        wstr = 1.25
    elif 218 <= f <= 236:
        t = smoothstep(218, 236, f)
        wf = 1.35
        wcol = (
            0.02 + (0.03 - 0.02) * t,
            0.62 + (0.45 - 0.62) * t,
            1.0,
            1.0,
        )
        wstr = 1.25 + (standby_b - 1.25) * t

    key_led_node(mat_led_ivory_p2, "u_base_color", bcol, f)
    key_led_node(mat_led_ivory_p2, "u_wave_color", wcol, f)
    key_led_node(mat_led_ivory_p2, "u_wave_front", wf, f)
    key_led_node(mat_led_ivory_p2, "u_base_strength", bstr, f)
    key_led_node(mat_led_ivory_p2, "u_wave_strength", wstr, f)


# Keep relative paths cleanly saved in the .blend (do NOT pack 480 PNGs into 1 huge .blend)
scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
print(f"[TCGField Loop] Saved animated scene: {BLEND_OUT}")

# Render full 240-frame seamless sequence!
scene.render.filepath = os.path.join(FRAMES_OUT_DIR, "frame_")
print(f"[TCGField Loop] Rendering {TOTAL_FRAMES} frames ({scene.render.resolution_x}x{scene.render.resolution_y}, {scene.cycles.samples} smp, {backend_used})...")
bpy.ops.render.render(animation=True)
print("[TCGField Loop] All 240 animation frames rendered cleanly!")
