"""Face-down printable sculpted MX keycap family for TCGField v3.0.

Variants:
  - "action" (24_mx_keycap_action): bold debossed lightning bolt / Action Strike icon
  - "phase"  (25_mx_keycap_phase):  bold debossed double right chevron (>>) Phase/Next icon
  - "blank"  (26_mx_keycap_blank):  clean flat matte top face

Oriented face-down on Z = 0 for a crisp matte finish on a textured PEI sheet
with zero sanding or supports (2-layer 0.40 mm recess is AMS multi-color ready).
Includes a 0.35 mm flared stem entry bevel and 45° corner stem relief slits.
"""

from build123d import (
    Align,
    Box,
    BuildSketch,
    Color,
    Cylinder,
    Plane,
    Polygon,
    Pos,
    Rectangle,
    RectangleRounded,
    Rot,
    extrude,
    loft,
)

import params as P

# Bold geometric icons (>= 1.3 mm stroke width for razor-sharp 0.4 mm nozzle printing)
_ACTION_BOLT_PTS = [
    (1.4, 4.2),
    (-2.9, 0.1),
    (-0.7, 0.1),
    (-1.6, -4.2),
    (2.9, -0.1),
    (0.7, -0.1),
]

_PHASE_CHEVRON_L_PTS = [
    (-3.65, 3.4),
    (-2.30, 3.4),
    (-0.60, 0.0),
    (-2.30, -3.4),
    (-3.65, -3.4),
    (-1.95, 0.0),
]

_PHASE_CHEVRON_R_PTS = [
    (0.60, 3.4),
    (1.95, 3.4),
    (3.65, 0.0),
    (1.95, -3.4),
    (0.60, -3.4),
    (2.30, 0.0),
]


def _make_icon_cutter(variant: str):
    if variant == "action":
        with BuildSketch(Plane.XY.offset(-0.1)) as sk:
            Polygon(_ACTION_BOLT_PTS, align=None)
        return extrude(sk.sketch, amount=P.KEYCAP_ICON_DEPTH + 0.1)
    if variant == "phase":
        with BuildSketch(Plane.XY.offset(-0.1)) as sk:
            Polygon(_PHASE_CHEVRON_L_PTS, align=None)
            Polygon(_PHASE_CHEVRON_R_PTS, align=None)
        return extrude(sk.sketch, amount=P.KEYCAP_ICON_DEPTH + 0.1)
    return None


def build_mx_keycap(variant: str = "blank"):
    assert variant in ("action", "phase", "blank"), f"Unknown keycap variant: {variant}"

    # Outer sculpted tapered shell, placed face-down (top surface rests on Z = 0)
    with BuildSketch(Plane.XY.offset(0.0)) as sk_bot:
        RectangleRounded(P.KEYCAP_TOP, P.KEYCAP_TOP, P.KEYCAP_CORNER_R_TOP)
    with BuildSketch(Plane.XY.offset(P.KEYCAP_H)) as sk_top:
        RectangleRounded(P.KEYCAP_BASE, P.KEYCAP_BASE, P.KEYCAP_CORNER_R_BASE)
    outer = loft([sk_bot.sketch, sk_top.sketch], ruled=True)

    # Inner hollow cavity leaving exact KEYCAP_WALL thickness on top & sides
    inner_top_face = P.KEYCAP_TOP - 2.0 * P.KEYCAP_WALL
    inner_bot_face = P.KEYCAP_BASE - 2.0 * P.KEYCAP_WALL
    r_in_top = max(0.5, P.KEYCAP_CORNER_R_TOP - P.KEYCAP_WALL)
    r_in_bot = max(0.5, P.KEYCAP_CORNER_R_BASE - P.KEYCAP_WALL)
    with BuildSketch(Plane.XY.offset(P.KEYCAP_WALL)) as isk_bot:
        RectangleRounded(inner_top_face, inner_top_face, r_in_top)
    with BuildSketch(Plane.XY.offset(P.KEYCAP_H + 0.5)) as isk_top:
        RectangleRounded(inner_bot_face, inner_bot_face, r_in_bot)
    cavity = loft([isk_bot.sketch, isk_top.sketch], ruled=True)

    cap = outer - cavity

    # MX Stem cylinder extending from inner roof (Z=KEYCAP_WALL) up to Z=KEYCAP_H
    stem_h = P.KEYCAP_H - P.KEYCAP_WALL
    stem = (
        Pos(0.0, 0.0, P.KEYCAP_WALL)
        * Cylinder(
            radius=P.KEYCAP_STEM_OD / 2.0,
            height=stem_h,
            align=(Align.CENTER, Align.CENTER, Align.MIN),
        )
    )
    cap = cap + stem

    # Cross cutout for MX stem (4.15 x 1.32 mm, depth 5.8 mm)
    cross_depth = 5.8
    cross_z0 = P.KEYCAP_H - cross_depth
    cross_x = (
        Pos(0.0, 0.0, cross_z0)
        * Box(
            P.KEYCAP_CROSS_L,
            P.KEYCAP_CROSS_W,
            cross_depth + 1.0,
            align=(Align.CENTER, Align.CENTER, Align.MIN),
        )
    )
    cross_y = (
        Pos(0.0, 0.0, cross_z0)
        * Box(
            P.KEYCAP_CROSS_W,
            P.KEYCAP_CROSS_L,
            cross_depth + 1.0,
            align=(Align.CENTER, Align.CENTER, Align.MIN),
        )
    )
    cap = cap - cross_x - cross_y

    # Subtle 0.35 mm flared entry bevel so caps slide smoothly onto Outemu Pomelo stems
    bevel_h = 0.35
    flare = 0.40
    with BuildSketch(Plane.XY.offset(P.KEYCAP_H - bevel_h)) as bx0:
        Rectangle(P.KEYCAP_CROSS_L, P.KEYCAP_CROSS_W)
    with BuildSketch(Plane.XY.offset(P.KEYCAP_H + 0.05)) as bx1:
        Rectangle(P.KEYCAP_CROSS_L + flare, P.KEYCAP_CROSS_W + flare)
    cap = cap - loft([bx0.sketch, bx1.sketch], ruled=True)

    with BuildSketch(Plane.XY.offset(P.KEYCAP_H - bevel_h)) as by0:
        Rectangle(P.KEYCAP_CROSS_W, P.KEYCAP_CROSS_L)
    with BuildSketch(Plane.XY.offset(P.KEYCAP_H + 0.05)) as by1:
        Rectangle(P.KEYCAP_CROSS_W + flare, P.KEYCAP_CROSS_L + flare)
    cap = cap - loft([by0.sketch, by1.sketch], ruled=True)

    # Two thin orthogonal (0°/90°) relief slits aligned with the MX cross arms
    # (splits the Ø5.8 mm stem into 4 sturdy elastic quadrants with zero acute thin slivers!)
    slit_len = P.KEYCAP_STEM_OD + 0.6
    slit_depth = 5.2
    for ang in (0.0, 90.0):
        slit = (
            Pos(0.0, 0.0, P.KEYCAP_H - slit_depth)
            * Rot(0.0, 0.0, ang)
            * Box(
                slit_len,
                P.KEYCAP_SLIT_W,
                slit_depth + 1.0,
                align=(Align.CENTER, Align.CENTER, Align.MIN),
            )
        )
        cap = cap - slit

    # Optional face-down debossed icon (0.40 mm = 2 layers at 0.20 mm)
    icon_cutter = _make_icon_cutter(variant)
    if icon_cutter is not None:
        cap = cap - icon_cutter

    meta = {
        "action": ("24_mx_keycap_action", Color(0.14, 0.17, 0.23)),
        "phase": ("25_mx_keycap_phase", Color(0.16, 0.18, 0.22)),
        "blank": ("26_mx_keycap_blank", Color(0.18, 0.20, 0.24)),
    }
    cap.label, cap.color = meta[variant]
    return cap


def build_all_keycaps():
    return [
        build_mx_keycap("action"),
        build_mx_keycap("phase"),
        build_mx_keycap("blank"),
    ]


part = build_mx_keycap("action")
