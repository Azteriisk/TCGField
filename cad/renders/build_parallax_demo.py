"""TCGField v3.4 — True Off-Axis Kooima Parallax Window Cycles Demo (144 frames @ 24 fps).

Reuses the exact realistic procedural PBR materials, subtle glass/film/OLED imperfections,
and strict zero-adaptive-lighting OptiX Cycles setup from `build_optical_loop.py`.
Syncs the physical 3D eyeball camera in front of Player 1's 45 deg glass window 1:1
with the live Kooima off-axis projection rendered on Player 1's iPhone 15 Pro OLED!
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector

REPO = r"C:\Users\thera\code\TCGField"
TIER3_DIR = os.path.join(REPO, "cad", "exports", "tier3")
RENDERS_DIR = os.path.join(REPO, "cad", "renders")
PRLX_TEX_DIR = os.path.join(RENDERS_DIR, "textures", "parallax")
FRAMES_OUT_DIR = r"C:\Users\thera\.gemini\antigravity\brain\46dd7cf8-cfaf-44f9-ae42-440f214dfead\scratch\parallax_frames"
BLEND_OUT = os.path.join(RENDERS_DIR, "tcgfield_parallax_demo.blend")

P1_SEQ_FIRST = os.path.join(PRLX_TEX_DIR, "p1_0001.png")
P2_STATIC = os.path.join(PRLX_TEX_DIR, "p2_0001.png")

os.makedirs(RENDERS_DIR, exist_ok=True)
os.makedirs(FRAMES_OUT_DIR, exist_ok=True)
for fname in os.listdir(FRAMES_OUT_DIR):
    if fname.endswith(".png"):
        os.remove(os.path.join(FRAMES_OUT_DIR, fname))

MM = 0.001
TOTAL_FRAMES = 144
FPS = 24

# ---------------------------------------------------------------------------
# 1. Clean Scene & Strict Zero-Adaptive Cycles GPU Setup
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
                print(f"[TCGField Parallax] Cycles GPU enabled: {backend}")
                break
        except Exception:
            pass
if not gpu_enabled:
    scene.cycles.device = "CPU"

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

scene.cycles.use_denoising = True
denoiser_set = False
for dname in ("OPTIX", "OPENIMAGEDENOISE"):
    try:
        scene.cycles.denoiser = dname
        denoiser_set = True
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


def make_col(name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c


def link_only(obj, col):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)


col_cad = make_col("TCGField_CAD_Chassis")
col_v34_seals = make_col("Optics_v34_LightSeals")
col_glass = make_col("Optics_Tempered_Glass_1p9mm")
col_film_top = make_col("Optics_Film_TopSide")
col_film_under = make_col("Optics_Film_Underside")
col_phones = make_col("Phones_iPhone15Pro")
col_env = make_col("Environment_Table_Room")
col_l200 = make_col("Lights_200lux_LivingRoom")
col_cams = make_col("Cameras")


# ---------------------------------------------------------------------------
# 2. Realistic Procedural PBR Materials & Subtle Glass/Film Imperfections
# ---------------------------------------------------------------------------
def set_sock(node, names, val):
    for n in names:
        if n in node.inputs:
            node.inputs[n].default_value = val
            return


def make_fdm(name, base_color, rough_min, rough_max, coat=0.0, spec=0.35, bump_layer=0.045, bump_grain=0.035):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["IOR"].default_value = 1.48
    set_sock(bsdf, ["Specular IOR Level"], spec)
    if coat > 0.0:
        set_sock(bsdf, ["Coat Weight", "Clearcoat"], coat)
        set_sock(bsdf, ["Coat Roughness", "Clearcoat Roughness"], 0.24)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"
    wave.bands_direction = "Z"
    wave.inputs["Scale"].default_value = 500.0
    wave.inputs["Distortion"].default_value = 0.35
    nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 1850.0
    noise.inputs["Detail"].default_value = 6.0
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    rmap = nt.nodes.new("ShaderNodeMapRange")
    rmap.inputs["From Min"].default_value = 0.25
    rmap.inputs["From Max"].default_value = 0.78
    rmap.inputs["To Min"].default_value = rough_min
    rmap.inputs["To Max"].default_value = rough_max
    nt.links.new(noise.outputs["Fac"], rmap.inputs["Value"])
    nt.links.new(rmap.outputs["Result"], bsdf.inputs["Roughness"])
    b1 = nt.nodes.new("ShaderNodeBump")
    b1.inputs["Strength"].default_value = bump_grain
    b1.inputs["Distance"].default_value = 0.00018
    nt.links.new(noise.outputs["Fac"], b1.inputs["Height"])
    b2 = nt.nodes.new("ShaderNodeBump")
    b2.inputs["Strength"].default_value = bump_layer
    b2.inputs["Distance"].default_value = 0.00015
    nt.links.new(wave.outputs["Fac"], b2.inputs["Height"])
    nt.links.new(b1.outputs["Normal"], b2.inputs["Normal"])
    nt.links.new(b2.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_walnut(name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    set_sock(bsdf, ["Coat Weight", "Clearcoat"], 0.14)
    set_sock(bsdf, ["Coat Roughness", "Clearcoat Roughness"], 0.36)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.2, 7.5, 1.0)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 3.8
    noise.inputs["Detail"].default_value = 7.0
    nt.links.new(mp.outputs["Vector"], noise.inputs["Vector"])
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"
    wave.bands_direction = "X"
    wave.inputs["Scale"].default_value = 1.1
    wave.inputs["Distortion"].default_value = 4.2
    nt.links.new(mp.outputs["Vector"], wave.inputs["Vector"])
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "FLOAT"
    mix.inputs["Factor"].default_value = 0.28
    nt.links.new(noise.outputs["Fac"], mix.inputs["A"])
    nt.links.new(wave.outputs["Fac"], mix.inputs["B"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.15
    ramp.color_ramp.elements[0].color = (0.052, 0.029, 0.016, 1.0)
    em = ramp.color_ramp.elements.new(0.55)
    em.color = (0.082, 0.047, 0.026, 1.0)
    ramp.color_ramp.elements[1].position = 0.90
    ramp.color_ramp.elements[1].color = (0.108, 0.064, 0.036, 1.0)
    nt.links.new(mix.outputs["Result"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    rmap = nt.nodes.new("ShaderNodeMapRange")
    rmap.inputs["To Min"].default_value = 0.40
    rmap.inputs["To Max"].default_value = 0.54
    nt.links.new(mix.outputs["Result"], rmap.inputs["Value"])
    nt.links.new(rmap.outputs["Result"], bsdf.inputs["Roughness"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.05
    bump.inputs["Distance"].default_value = 0.0004
    nt.links.new(mix.outputs["Result"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_playmat(name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.90
    set_sock(bsdf, ["Sheen Weight", "Sheen"], 0.45)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    wx = nt.nodes.new("ShaderNodeTexWave")
    wx.bands_direction = "X"
    wx.inputs["Scale"].default_value = 420.0
    nt.links.new(tc.outputs["Object"], wx.inputs["Vector"])
    wy = nt.nodes.new("ShaderNodeTexWave")
    wy.bands_direction = "Y"
    wy.inputs["Scale"].default_value = 420.0
    nt.links.new(tc.outputs["Object"], wy.inputs["Vector"])
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "FLOAT"
    mix.inputs["Factor"].default_value = 0.5
    nt.links.new(wx.outputs["Fac"], mix.inputs["A"])
    nt.links.new(wy.outputs["Fac"], mix.inputs["B"])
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


def make_knurled(name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (0.055, 0.058, 0.064, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.90
    bsdf.inputs["Roughness"].default_value = 0.28
    tc = nt.nodes.new("ShaderNodeTexCoord")
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.bands_direction = "X"
    wave.inputs["Scale"].default_value = 320.0
    nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.22
    bump.inputs["Distance"].default_value = 0.0004
    nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_led(name, color, strength=0.65):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.88, 0.86, 0.82, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.42
    set_sock(bsdf, ["Emission Color"], (*color, 1.0))
    set_sock(bsdf, ["Emission Strength"], strength)
    return mat


mat_pla_black = make_fdm("Mat_PLA_Pure_AbsoluteBlack", (0.044, 0.046, 0.050), 0.62, 0.78, spec=0.30)
mat_pla_divider = make_fdm("Mat_PLA_Blackout_Divider", (0.030, 0.032, 0.035), 0.72, 0.86, spec=0.22, bump_layer=0.035)
mat_petg_black = make_fdm("Mat_PETG_Matte_Black", (0.060, 0.064, 0.072), 0.36, 0.48, coat=0.14, spec=0.46, bump_layer=0.055)
mat_keycap_red = make_fdm("Mat_PLA_Matte_ScarletRed", (0.64, 0.055, 0.035), 0.48, 0.60, spec=0.36, bump_layer=0.028)
mat_led_ivory = make_led("Mat_LED_Diffuser_Ivory", (1.0, 0.34, 0.12), 0.65)
mat_led_ivory_p2 = make_led("Mat_LED_Diffuser_Ivory_P2", (0.14, 0.68, 1.0), 0.65)
mat_mx_body = make_fdm("Mat_MX_Switch_Body", (0.028, 0.028, 0.032), 0.55, 0.65, bump_layer=0.01, bump_grain=0.015)
mat_knob = make_knurled("Mat_EC11_Anodized_Knob")
mat_iphone_ti = make_fdm("Mat_iPhone15Pro_BlackTitanium", (0.068, 0.072, 0.078), 0.28, 0.38, spec=0.60, bump_layer=0.0, bump_grain=0.015)
mat_ugreen = make_fdm("Mat_UGREEN_X767_MatteBlack", (0.04, 0.042, 0.046), 0.46, 0.56, bump_layer=0.0, bump_grain=0.02)
mat_wood = make_walnut("Mat_Table_Walnut")
mat_playmat = make_playmat("Mat_TCG_Playmat_DarkFabric")
mat_walls = make_fdm("Mat_Room_Walls_Neutral", (0.41, 0.40, 0.38), 0.85, 0.91, spec=0.12, bump_layer=0.0, bump_grain=0.02)
mat_ref_card = make_fdm("Mat_White_Calibration_Card", (0.86, 0.85, 0.82), 0.72, 0.82, bump_layer=0.0, bump_grain=0.015)

# 1.9 mm Glass w/ subtle surface variation
mat_glass = bpy.data.materials.new("Mat_TemperedGlass_1p9mm_IOR152")
mat_glass.use_nodes = True
gnt = mat_glass.node_tree
gnt.nodes.clear()
g_out = gnt.nodes.new("ShaderNodeOutputMaterial")
g_bsdf = gnt.nodes.new("ShaderNodeBsdfGlass")
g_bsdf.inputs["Color"].default_value = (0.985, 0.996, 0.990, 1.0)
g_bsdf.inputs["IOR"].default_value = 1.52
g_tc = gnt.nodes.new("ShaderNodeTexCoord")
g_n = gnt.nodes.new("ShaderNodeTexNoise")
g_n.inputs["Scale"].default_value = 18.0
gnt.links.new(g_tc.outputs["Object"], g_n.inputs["Vector"])
g_rm = gnt.nodes.new("ShaderNodeMapRange")
g_rm.inputs["From Min"].default_value = 0.2
g_rm.inputs["From Max"].default_value = 0.85
g_rm.inputs["To Min"].default_value = 0.003
g_rm.inputs["To Max"].default_value = 0.016
gnt.links.new(g_n.outputs["Fac"], g_rm.inputs["Value"])
gnt.links.new(g_rm.outputs["Result"], g_bsdf.inputs["Roughness"])
gnt.links.new(g_bsdf.outputs["BSDF"], g_out.inputs["Surface"])

# Top-Side Silver Film (55R/20T/25A) + subtle real-world micro-ripple, wipe haze & dust motes
mat_silver_film = bpy.data.materials.new("Mat_Rabbitgoo_SilverFilm_R55_T20")
mat_silver_film.use_nodes = True
fnt = mat_silver_film.node_tree
fnt.nodes.clear()
f_out = fnt.nodes.new("ShaderNodeOutputMaterial")
f_tc = fnt.nodes.new("ShaderNodeTexCoord")
f_rip = fnt.nodes.new("ShaderNodeTexNoise")
f_rip.inputs["Scale"].default_value = 12.0
f_rip.inputs["Detail"].default_value = 2.0
fnt.links.new(f_tc.outputs["Object"], f_rip.inputs["Vector"])
f_bmp = fnt.nodes.new("ShaderNodeBump")
f_bmp.inputs["Strength"].default_value = 0.010
f_bmp.inputs["Distance"].default_value = 0.00004
fnt.links.new(f_rip.outputs["Fac"], f_bmp.inputs["Height"])
f_mp = fnt.nodes.new("ShaderNodeMapping")
f_mp.inputs["Scale"].default_value = (9.0, 24.0, 9.0)
fnt.links.new(f_tc.outputs["Object"], f_mp.inputs["Vector"])
f_wp = fnt.nodes.new("ShaderNodeTexNoise")
f_wp.inputs["Scale"].default_value = 1.6
f_wp.inputs["Detail"].default_value = 4.0
fnt.links.new(f_mp.outputs["Vector"], f_wp.inputs["Vector"])
f_rgh = fnt.nodes.new("ShaderNodeMapRange")
f_rgh.inputs["From Min"].default_value = 0.30
f_rgh.inputs["From Max"].default_value = 0.80
f_rgh.inputs["To Min"].default_value = 0.009
f_rgh.inputs["To Max"].default_value = 0.042
fnt.links.new(f_wp.outputs["Fac"], f_rgh.inputs["Value"])
f_smg = fnt.nodes.new("ShaderNodeMapRange")
f_smg.inputs["From Min"].default_value = 0.56
f_smg.inputs["From Max"].default_value = 0.86
f_smg.inputs["To Min"].default_value = 0.0
f_smg.inputs["To Max"].default_value = 0.012
fnt.links.new(f_wp.outputs["Fac"], f_smg.inputs["Value"])
f_vor = fnt.nodes.new("ShaderNodeTexVoronoi")
f_vor.inputs["Scale"].default_value = 240.0
fnt.links.new(f_tc.outputs["Object"], f_vor.inputs["Vector"])
f_dp = fnt.nodes.new("ShaderNodeMapRange")
f_dp.inputs["From Min"].default_value = 0.055
f_dp.inputs["From Max"].default_value = 0.015
f_dp.inputs["To Min"].default_value = 0.0
f_dp.inputs["To Max"].default_value = 1.0
fnt.links.new(f_vor.outputs["Distance"], f_dp.inputs["Value"])
f_dr = fnt.nodes.new("ShaderNodeTexNoise")
f_dr.inputs["Scale"].default_value = 7.5
fnt.links.new(f_tc.outputs["Object"], f_dr.inputs["Vector"])
f_drm = fnt.nodes.new("ShaderNodeMapRange")
f_drm.inputs["From Min"].default_value = 0.58
f_drm.inputs["From Max"].default_value = 0.72
f_drm.inputs["To Min"].default_value = 0.0
f_drm.inputs["To Max"].default_value = 0.35
fnt.links.new(f_dr.outputs["Fac"], f_drm.inputs["Value"])
f_dm = fnt.nodes.new("ShaderNodeMath")
f_dm.operation = "MULTIPLY"
fnt.links.new(f_dp.outputs["Result"], f_dm.inputs[0])
fnt.links.new(f_drm.outputs["Result"], f_dm.inputs[1])
f_ha = fnt.nodes.new("ShaderNodeMath")
f_ha.operation = "MAXIMUM"
fnt.links.new(f_smg.outputs["Result"], f_ha.inputs[0])
fnt.links.new(f_dm.outputs["Value"], f_ha.inputs[1])
f_gl = fnt.nodes.new("ShaderNodeBsdfGlossy")
f_gl.inputs["Color"].default_value = (0.96, 0.97, 0.98, 1.0)
fnt.links.new(f_rgh.outputs["Result"], f_gl.inputs["Roughness"])
fnt.links.new(f_bmp.outputs["Normal"], f_gl.inputs["Normal"])
f_tr = fnt.nodes.new("ShaderNodeBsdfTransparent")
f_ab = fnt.nodes.new("ShaderNodeBsdfDiffuse")
f_ab.inputs["Color"].default_value = (0.01, 0.01, 0.01, 1.0)
f_dd = fnt.nodes.new("ShaderNodeBsdfDiffuse")
f_dd.inputs["Color"].default_value = (0.72, 0.72, 0.70, 1.0)
f_dd.inputs["Roughness"].default_value = 0.85
f_m1 = fnt.nodes.new("ShaderNodeMixShader")
f_m1.inputs["Fac"].default_value = 20.0 / 45.0
fnt.links.new(f_ab.outputs["BSDF"], f_m1.inputs[1])
fnt.links.new(f_tr.outputs["BSDF"], f_m1.inputs[2])
f_m2 = fnt.nodes.new("ShaderNodeMixShader")
f_m2.inputs["Fac"].default_value = 0.55
fnt.links.new(f_m1.outputs["Shader"], f_m2.inputs[1])
fnt.links.new(f_gl.outputs["BSDF"], f_m2.inputs[2])
f_sh = fnt.nodes.new("ShaderNodeBsdfGlossy")
f_sh.inputs["Roughness"].default_value = 0.06
f_ms = fnt.nodes.new("ShaderNodeMixShader")
f_ms.inputs["Fac"].default_value = 0.02
fnt.links.new(f_m2.outputs["Shader"], f_ms.inputs[1])
fnt.links.new(f_sh.outputs["BSDF"], f_ms.inputs[2])
f_md = fnt.nodes.new("ShaderNodeMixShader")
fnt.links.new(f_ha.outputs["Value"], f_md.inputs["Fac"])
fnt.links.new(f_ms.outputs["Shader"], f_md.inputs[1])
fnt.links.new(f_dd.outputs["BSDF"], f_md.inputs[2])
fnt.links.new(f_md.outputs["Shader"], f_out.inputs["Surface"])


def make_oled_mat(name, path_img, is_sequence=False):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    tex = nt.nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(path_img, check_existing=False)
    img.colorspace_settings.name = "sRGB"
    if is_sequence:
        img.source = "SEQUENCE"
        tex.image_user.frame_duration = TOTAL_FRAMES
        tex.image_user.frame_start = 1
        tex.image_user.use_cyclic = True
        tex.image_user.use_auto_refresh = True
    tex.image = img
    tex.extension = "CLIP"
    emit = nt.nodes.new("ShaderNodeEmission")
    emit.inputs["Strength"].default_value = 8.5
    nt.links.new(tex.outputs["Color"], emit.inputs["Color"])
    ar = nt.nodes.new("ShaderNodeBsdfGlossy")
    ar.inputs["Color"].default_value = (0.95, 0.96, 0.98, 1.0)
    ar.inputs["Roughness"].default_value = 0.04
    mix = nt.nodes.new("ShaderNodeMixShader")
    mix.inputs["Fac"].default_value = 0.04
    nt.links.new(emit.outputs["Emission"], mix.inputs[1])
    nt.links.new(ar.outputs["BSDF"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
    return mat


mat_oled_p1 = make_oled_mat("Mat_iPhone15Pro_OLED_P1_850nit", P1_SEQ_FIRST, is_sequence=True)
mat_oled_p2 = make_oled_mat("Mat_iPhone15Pro_OLED_P2_850nit", P2_STATIC, is_sequence=False)


# ---------------------------------------------------------------------------
# 3. Import v3.4 Tier 3 CAD STLs, Glass, Phones & Environment
# ---------------------------------------------------------------------------
def import_stl(filename, mat, col, rot_z=0.0, loc_mm=None, rot_x=0.0):
    fp = os.path.join(TIER3_DIR, filename)
    before = set(bpy.data.objects)
    bpy.ops.wm.stl_import(filepath=fp, global_scale=MM)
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

import_stl("10_center_blackout_divider.stl", mat_pla_divider, col_cad)
for f in ["06_top_deck_p1.stl", "07_top_deck_p2.stl", "15_power_plenum.stl", "16_power_plenum_lid.stl"]:
    import_stl(f, mat_petg_black, col_cad)

import_stl("27_glare_visor.stl", mat_pla_divider, col_cad)
import_stl("27_glare_visor.stl", mat_pla_divider, col_cad, rot_z=math.pi).name = "27_glare_visor_p2"
import_stl("28_lower_glare_baffle.stl", mat_pla_divider, col_v34_seals).name = "28_lower_glare_baffle_p1"
import_stl("28_lower_glare_baffle.stl", mat_pla_divider, col_v34_seals, rot_z=math.pi).name = "28_lower_glare_baffle_p2"
import_stl("31_phone_bezel_6p1in.stl", mat_pla_divider, col_v34_seals, loc_mm=(0.0, -112.0, 370.5)).name = "31_phone_bezel_6p1in_p1"
import_stl("31_phone_bezel_6p1in.stl", mat_pla_divider, col_v34_seals, loc_mm=(0.0, 112.0, 370.5)).name = "31_phone_bezel_6p1in_p2"

bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, (167.0 + 14.5) * MM))
ug = bpy.context.active_object
ug.scale = (73.0 * MM, 69.0 * MM, 29.0 * MM)
bpy.ops.object.transform_apply(scale=True)
ug.data.materials.append(mat_ugreen)
link_only(ug, col_cad)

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
        sw.scale = (13.8 * MM, 13.8 * MM, 6.2 * MM)
        sw.data.materials.append(mat_mx_body)
        link_only(sw, col_cad)
        cap = import_stl(fname, mat_keycap_red, col_cad, rot_x=math.pi, rot_z=rz, loc_mm=(kx, ky, 189.5 + 5.0 + 8.5))
        cap.name = f"keycap_{side_name}_{tag}"
        keycaps[f"{side_name}_{tag}"] = cap
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=7.8 * MM, depth=13.0 * MM, location=(ec_xy[0] * MM, ec_xy[1] * MM, (189.5 + 6.5) * MM))
    kn = bpy.context.active_object
    kn.name = f"ec11_knob_{side_name}"
    kn.data.materials.append(mat_knob)
    link_only(kn, col_cad)
    knobs[side_name] = kn

for tag, side in [("p1", -1.0), ("p2", 1.0)]:
    cy = side * 93.095 * MM
    cz = 261.095 * MM
    rx = -side * math.pi / 4.0
    n = Vector((0.0, side / math.sqrt(2.0), 1.0 / math.sqrt(2.0)))
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, cy, cz), rotation=(rx, 0.0, 0.0))
    g = bpy.context.active_object
    g.name = f"tempered_glass_{tag}_1p9mm"
    g.scale = (202.0 * MM, 252.0 * MM, 1.9 * MM)
    bpy.ops.object.transform_apply(scale=True)
    g.data.materials.append(mat_glass)
    link_only(g, col_glass)
    for ftag, off, col in [("topside", +1.02 * MM, col_film_top), ("underside", -1.02 * MM, col_film_under)]:
        bpy.ops.mesh.primitive_plane_add(size=1.0, location=Vector((0.0, cy, cz)) + n * off, rotation=(rx, 0.0, 0.0))
        fl = bpy.context.active_object
        fl.name = f"silver_film_{tag}_{ftag}"
        fl.scale = (201.6 * MM, 251.6 * MM, 1.0)
        bpy.ops.object.transform_apply(scale=True)
        fl.data.materials.append(mat_silver_film)
        link_only(fl, col)


def add_phone(tag, side, oled_mat):
    cy = side * 112.0 * MM
    z_screen = 372.3 * MM
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, cy, z_screen + 4.275 * MM))
    b = bpy.context.active_object
    b.name = f"iPhone15Pro_Body_{tag}"
    b.scale = (146.6 * MM, 70.6 * MM, 8.25 * MM)
    bpy.ops.object.transform_apply(scale=True)
    b.data.materials.append(mat_iphone_ti)
    link_only(b, col_phones)
    hw = 70.5 * MM
    yi = side * (112.0 - 32.5) * MM
    yo = side * (112.0 + 32.5) * MM
    xl = -hw if side < 0 else hw
    xr = -xl
    ze = z_screen - 0.1 * MM
    mesh = bpy.data.meshes.new(f"OLED_{tag}")
    bm = bmesh.new()
    vs = [bm.verts.new((xl, yi, ze)), bm.verts.new((xl, yo, ze)), bm.verts.new((xr, yo, ze)), bm.verts.new((xr, yi, ze))]
    fc = bm.faces.new(vs)
    bm.normal_update()
    if fc.normal.z > 0:
        fc.normal_flip()
    uv = bm.loops.layers.uv.new("UVMap")
    cmap = {
        (round(xl, 5), round(yi, 5)): (0.0, 0.0),
        (round(xl, 5), round(yo, 5)): (0.0, 1.0),
        (round(xr, 5), round(yo, 5)): (1.0, 1.0),
        (round(xr, 5), round(yi, 5)): (1.0, 0.0),
    }
    for lp in fc.loops:
        lp[uv].uv = cmap[(round(lp.vert.co.x, 5), round(lp.vert.co.y, 5))]
    bm.to_mesh(mesh)
    bm.free()
    scr = bpy.data.objects.new(f"iPhone15Pro_OLED_{tag}", mesh)
    scr.data.materials.append(oled_mat)
    link_only(scr, col_phones)


add_phone("P1", -1.0, mat_oled_p1)
add_phone("P2", +1.0, mat_oled_p2)

bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, -0.02))
t = bpy.context.active_object
t.scale = (1.8, 1.6, 0.04)
bpy.ops.object.transform_apply(scale=True)
t.data.materials.append(mat_wood)
link_only(t, col_env)

bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, 0.0012))
pm = bpy.context.active_object
pm.scale = (0.61, 0.90, 0.0024)
bpy.ops.object.transform_apply(scale=True)
pm.data.materials.append(mat_playmat)
link_only(pm, col_env)

bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-0.03, -0.29, 0.0028), rotation=(0.0, 0.0, 0.06))
pc = bpy.context.active_object
pc.scale = (0.063, 0.088, 0.0005)
bpy.ops.object.transform_apply(scale=True)
pc.data.materials.append(mat_ref_card)
link_only(pc, col_env)

bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, 1.0))
rm = bpy.context.active_object
rm.scale = (3.2, 3.2, 2.4)
bpy.ops.object.transform_apply(scale=True)
bm = bmesh.new()
bm.from_mesh(rm.data)
bmesh.ops.reverse_faces(bm, faces=bm.faces)
bm.to_mesh(rm.data)
bm.free()
rm.data.materials.append(mat_walls)
link_only(rm, col_env)

ldata = bpy.data.lights.new("CeilingLamp_200lux_LivingRoom", type="AREA")
ldata.shape = "SQUARE"
ldata.size = 2.0
ldata.energy = 25.0
ldata.color = (1.0, 0.96, 0.91)
lobj = bpy.data.objects.new("CeilingLamp_200lux_LivingRoom", ldata)
lobj.location = (0.0, 0.0, 1.80)
link_only(lobj, col_l200)

col_film_top.hide_viewport = False
col_film_top.hide_render = False
col_film_under.hide_viewport = True
col_film_under.hide_render = True


# ---------------------------------------------------------------------------
# 4. Seamless Figure-8 Head-Tracked Eyeball Camera + Synced P1 Console Actions
# ---------------------------------------------------------------------------
cdata = bpy.data.cameras.new("Cam_Parallax_Eye")
cdata.lens = 38.0
cdata.sensor_width = 36.0
cdata.clip_start = 0.01
cdata.clip_end = 25.0
cdata.dof.use_dof = False
cam = bpy.data.objects.new("Cam_Parallax_Eye", cdata)
link_only(cam, col_cams)
scene.camera = cam

target_pt = Vector((0.0, 0.0, 0.245))
for f in range(1, TOTAL_FRAMES + 2):
    u = (f - 1) / float(TOTAL_FRAMES)
    x = 0.20 * math.sin(2.0 * math.pi * u)
    y = -0.74 + 0.035 * (1.0 - math.cos(2.0 * math.pi * u))
    z = 0.405 + 0.026 * math.sin(4.0 * math.pi * u)
    loc = Vector((x, y, z))
    cam.location = loc
    cam.rotation_euler = (target_pt - loc).to_track_quat("-Z", "Y").to_euler()
    cam.keyframe_insert(data_path="location", frame=f)
    cam.keyframe_insert(data_path="rotation_euler", frame=f)


def smoothstep(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def press_key(cap, frames, d=0.0034):
    bz = cap.location.z
    cap.keyframe_insert(data_path="location", index=2, frame=1)
    for pf in frames:
        for df, dz in ((-2, 0.0), (0, -d), (5, 0.0)):
            fr = pf + df
            if 1 < fr < TOTAL_FRAMES + 1:
                cap.location.z = bz + dz
                cap.keyframe_insert(data_path="location", index=2, frame=fr)
    cap.location.z = bz
    cap.keyframe_insert(data_path="location", index=2, frame=TOTAL_FRAMES + 1)


press_key(keycaps["p1_action"], [32])
press_key(keycaps["p1_phase"], [116])

for f in range(1, TOTAL_FRAMES + 2):
    if f < 112:
        ang = math.pi * smoothstep(72, 96, f)
    else:
        ang = math.pi + math.pi * smoothstep(112, 126, f)
    knobs["p1"].rotation_euler.z = ang
    knobs["p1"].keyframe_insert(data_path="rotation_euler", index=2, frame=f)

bsdf_led = mat_led_ivory.node_tree.nodes.get("Principled BSDF")
sock_led = bsdf_led.inputs.get("Emission Strength")
if sock_led:
    sock_led.default_value = 0.65
    sock_led.keyframe_insert(data_path="default_value", frame=1)
    for pf in (32, 68, 116):
        for df, val in ((-2, 0.65), (1, 2.65), (10, 0.65)):
            sock_led.default_value = val
            sock_led.keyframe_insert(data_path="default_value", frame=pf + df)
    sock_led.default_value = 0.65
    sock_led.keyframe_insert(data_path="default_value", frame=TOTAL_FRAMES + 1)

scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)
print(f"[TCGField Parallax] Saved {BLEND_OUT}")

scene.render.filepath = os.path.join(FRAMES_OUT_DIR, "frame_")
print(f"[TCGField Parallax] Rendering {TOTAL_FRAMES} frames ({scene.cycles.samples} smp, {backend_used})...")
bpy.ops.render.render(animation=True)
print("[TCGField Parallax] Done!")
