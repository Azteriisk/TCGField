"""TCGField v3.4 — 1440p QHD (2560x1440, 16:9) YouTube Master of the 360° Cycles Loop.

Reuses `build_optical_loop.py` verbatim for all CAD geometry, PBR shaders,
addressable WS2812B LED waves, zero-clip card-tap choreography, strict
zero-adaptive-lighting Cycles settings, and off-screen Frame-222 reset, while
rendering at 2560x1440 (48 samples, OPTIX GPU) for YouTube's high-bitrate
VP9/AV1 tier.

Optional env vars for chunked rendering:
  TCGFIELD_FRAME_START="1"
  TCGFIELD_FRAME_END="120"
"""

import os

SRC_SCRIPT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "build_optical_loop.py")
QHD_FRAMES_DIR = r"C:\Users\thera\.gemini\antigravity\brain\46dd7cf8-cfaf-44f9-ae42-440f214dfead\scratch\loop_frames_1440p"
QHD_BLEND_OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "tcgfield_optical_loop_1440p.blend")

chunk_start = int(os.environ.get("TCGFIELD_FRAME_START", "1"))
chunk_end = int(os.environ.get("TCGFIELD_FRAME_END", "240"))

with open(SRC_SCRIPT, "r", encoding="utf-8") as fh:
    code = fh.read()

exact_patches = [
    (
        'FRAMES_OUT_DIR = r"C:\\Users\\thera\\.gemini\\antigravity\\brain\\46dd7cf8-cfaf-44f9-ae42-440f214dfead\\scratch\\loop_frames"',
        f'FRAMES_OUT_DIR = r"{QHD_FRAMES_DIR}"',
    ),
    (
        'BLEND_OUT = os.path.join(RENDERS_DIR, "tcgfield_optical_loop.blend")',
        f'BLEND_OUT = r"{QHD_BLEND_OUT}"',
    ),
    (
        "scene.cycles.samples = 64 if gpu_enabled else 24",
        "scene.cycles.samples = 48 if gpu_enabled else 24",
    ),
    (
        "scene.render.resolution_x = 1280\nscene.render.resolution_y = 720",
        "scene.render.resolution_x = 2560\nscene.render.resolution_y = 1440",
    ),
    (
        (
            "for fname in os.listdir(FRAMES_OUT_DIR):\n"
            '    if fname.endswith(".png"):\n'
            "        os.remove(os.path.join(FRAMES_OUT_DIR, fname))"
        ),
        (
            f"if {chunk_start} == 1:\n"
            "    for fname in os.listdir(FRAMES_OUT_DIR):\n"
            '        if fname.endswith(".png"):\n'
            "            os.remove(os.path.join(FRAMES_OUT_DIR, fname))"
        ),
    ),
    (
        (
            "scene.frame_set(1)\n"
            "bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)\n"
            'print(f"[TCGField Loop] Saved animated scene: {BLEND_OUT}")\n\n'
            "# Render full 240-frame seamless sequence!\n"
            'scene.render.filepath = os.path.join(FRAMES_OUT_DIR, "frame_")\n'
            'print(f"[TCGField Loop] Rendering {TOTAL_FRAMES} frames ({scene.render.resolution_x}x{scene.render.resolution_y}, {scene.cycles.samples} smp, {backend_used})...")\n'
            "bpy.ops.render.render(animation=True)\n"
            'print("[TCGField Loop] All 240 animation frames rendered cleanly!")'
        ),
        (
            f"if {chunk_start} == 1:\n"
            "    scene.frame_start = 1\n"
            "    scene.frame_end = TOTAL_FRAMES\n"
            "    scene.frame_set(1)\n"
            "    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)\n"
            '    print(f"[TCGField 1440p] Saved animated scene: {BLEND_OUT}")\n\n'
            f"scene.frame_start = {chunk_start}\n"
            f"scene.frame_end = {chunk_end}\n"
            'scene.render.filepath = os.path.join(FRAMES_OUT_DIR, "frame_")\n'
            f'print(f"[TCGField 1440p] Rendering frames {chunk_start}..{chunk_end} ({{scene.render.resolution_x}}x{{scene.render.resolution_y}}, {{scene.cycles.samples}} smp, {{backend_used}})...")\n'
            "bpy.ops.render.render(animation=True)\n"
            f'print("[TCGField 1440p] Chunk {chunk_start}..{chunk_end} rendered cleanly!")'
        ),
    ),
]

for old, new in exact_patches:
    if old not in code:
        raise RuntimeError(f"[TCGField 1440p] Patch anchor not found:\n{old[:140]}")
    code = code.replace(old, new, 1)

exec(compile(code, SRC_SCRIPT, "exec"), {"__name__": "__main__", "__file__": SRC_SCRIPT})
