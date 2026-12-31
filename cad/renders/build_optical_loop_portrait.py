"""TCGField v3.4 — 9:16 Social-Media Portrait Reframe of the 360° Cycles Loop.

Reuses `build_optical_loop.py` verbatim for all CAD geometry, PBR shaders,
addressable WS2812B LED waves, zero-clip card-tap choreography, strict
zero-adaptive-lighting Cycles settings, and off-screen Frame-222 reset, while
reframing the camera & resolution to 1080x1920 (9:16 Reels / TikTok / Shorts).

Optional env var:
  TCGFIELD_PREVIEW_FRAMES="1,94,138,174,222"  -> renders only listed frames.
"""

import os

SRC_SCRIPT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "build_optical_loop.py")
PORTRAIT_FRAMES_DIR = r"C:\Users\thera\.gemini\antigravity\brain\46dd7cf8-cfaf-44f9-ae42-440f214dfead\scratch\loop_frames_portrait"
PORTRAIT_BLEND_OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "tcgfield_optical_loop_portrait.blend")

with open(SRC_SCRIPT, "r", encoding="utf-8") as fh:
    code = fh.read()

preview_raw = os.environ.get("TCGFIELD_PREVIEW_FRAMES", "").strip()
preview_frames = [int(x) for x in preview_raw.split(",") if x.strip().isdigit()] if preview_raw else []

# Replace eval_orbit_pose cleanly using exact source block
old_eval = """def eval_orbit_pose(f):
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
    return Vector((r * math.cos(rad), r * math.sin(rad), z)), side_w"""

new_eval = """def eval_orbit_pose(f):
    # 9:16 portrait framing:
    #   - Dwell (P1/P2): r=0.73 m, z=0.385 m -> bezel fills ~67% width, playmat cards + lifted divider inside safe zone
    #   - Side sweeps (0/180 deg): r=1.04 m -> closer hero profile keeping both consoles + playmat cards uncropped
    if f >= TOTAL_FRAMES + 1:
        theta_deg = 259.0
        r = 0.73
        z = 0.385
        side_w = 0.0
    else:
        frame0 = (f - 1) % TOTAL_FRAMES
        m_p1_out = (22.0 / 76.0) * 36.0  # 10.42105
        m_p2_in = (22.0 / 92.0) * 36.0   # 8.60870
        if frame0 < 76:
            t = frame0 / 76.0
            theta_deg = -101.0 + 22.0 * t
            r = 0.73
            z = 0.385 + 0.018 * math.sin(2.0 * math.pi * t) * math.sin(math.pi * t)
            side_w = 0.0
        elif frame0 < 112:
            t = (frame0 - 76) / 36.0
            theta_deg = hermite(-79.0, 79.0, m_p1_out, m_p2_in, t)
            side_w = math.sin(math.pi * t) ** 2
            r = 0.73 + 0.31 * side_w
            z = 0.385 + 0.015 * side_w
        elif frame0 < 204:
            t = (frame0 - 112) / 92.0
            theta_deg = 79.0 + 22.0 * t
            r = 0.73
            z = 0.385 + 0.018 * math.sin(2.0 * math.pi * t) * math.sin(math.pi * t)
            side_w = 0.0
        else:
            t = (frame0 - 204) / 36.0
            theta_deg = hermite(101.0, 259.0, m_p2_in, m_p1_out, t)
            side_w = math.sin(math.pi * t) ** 2
            r = 0.73 + 0.31 * side_w
            z = 0.385 + 0.015 * side_w
    rad = math.radians(theta_deg)
    return Vector((r * math.cos(rad), r * math.sin(rad), z)), side_w"""

exact_patches = [
    (
        'FRAMES_OUT_DIR = r"C:\\Users\\thera\\.gemini\\antigravity\\brain\\46dd7cf8-cfaf-44f9-ae42-440f214dfead\\scratch\\loop_frames"',
        f'FRAMES_OUT_DIR = r"{PORTRAIT_FRAMES_DIR}"',
    ),
    (
        'BLEND_OUT = os.path.join(RENDERS_DIR, "tcgfield_optical_loop.blend")',
        f'BLEND_OUT = r"{PORTRAIT_BLEND_OUT}"',
    ),
    (
        "scene.cycles.samples = 64 if gpu_enabled else 24",
        "scene.cycles.samples = 48 if gpu_enabled else 24",
    ),
    (
        "scene.render.resolution_x = 1280\nscene.render.resolution_y = 720",
        "scene.render.resolution_x = 1080\nscene.render.resolution_y = 1920",
    ),
    (old_eval, new_eval),
    (
        "cdata.lens = 38.0\ncdata.sensor_width = 36.0",
        'cdata.lens = 45.0\ncdata.sensor_fit = "HORIZONTAL"\ncdata.sensor_width = 36.0',
    ),
    (
        "target_pt = Vector((0.0, 0.0, 0.245 + 0.030 * side_w))",
        "target_pt = Vector((0.0, 0.0, 0.200 + 0.035 * side_w))",
    ),
]

if preview_frames:
    exact_patches.append(
        (
            'bpy.ops.render.render(animation=True)',
            (
                f"for pf in {preview_frames!r}:\n"
                "    scene.frame_set(pf)\n"
                '    scene.render.filepath = os.path.join(FRAMES_OUT_DIR, f"preview_{pf:04d}.png")\n'
                "    bpy.ops.render.render(write_still=True)"
            ),
        )
    )
    # Do not wipe existing full-run frames during a quick preview pass
    exact_patches.append(
        (
            'for fname in os.listdir(FRAMES_OUT_DIR):\n    if fname.endswith(".png"):\n        os.remove(os.path.join(FRAMES_OUT_DIR, fname))',
            'for fname in os.listdir(FRAMES_OUT_DIR):\n    if fname.startswith("preview_") and fname.endswith(".png"):\n        os.remove(os.path.join(FRAMES_OUT_DIR, fname))',
        )
    )

for old, new in exact_patches:
    if old not in code:
        raise RuntimeError(f"[TCGField Portrait] Patch anchor not found:\n{old[:120]}")
    code = code.replace(old, new, 1)

# Execute in clean module-like globals (keeping __file__ pointing at SRC_SCRIPT)
exec(compile(code, SRC_SCRIPT, "exec"), {"__name__": "__main__", "__file__": SRC_SCRIPT})
