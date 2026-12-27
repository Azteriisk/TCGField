"""Valve-style tool-less swappable side faceplates for TCGField v3.3 (Optional).

One symmetrical flat blank file (29_side_faceplate_blank) fits all 4 cheek
quadrants across Tier 1, Tier 2, and Tier 3. Prints 100% support-free flat on
its back face (Z = 0) on a Bambu Lab A1 bed (217.8 x 195.4 mm), giving makers
an optional blank canvas for painting, vinyl/stickers, or custom 3D remixes.

The "cyber_armor" variant remains in code purely as an optional remixer example
and is not mounted or exported in the default Tier 1/2/3 print packs.

Variants:
  - "blank"       (29_side_faceplate_blank):       optional flat slide-in canvas & remixer template
  - "cyber_armor" (30_side_faceplate_cyber_armor): optional code example (not bundled by default)
"""

from build123d import (
    Align,
    Box,
    BuildSketch,
    Color,
    Locations,
    Plane,
    Polygon,
    Pos,
    RectangleRounded,
    RegularPolygon,
    Rot,
    SlotCenterToCenter,
    extrude,
    loft,
)

import params as P

SIDE_FP_W = P.SIDE_FP_Y_MAX - P.SIDE_FP_Y_MIN                                  # 217.8 mm
SIDE_FP_H_BACK = (P.CHEEK_Z_MAX - P.SIDE_RAIL_BASE_Z - P.SIDE_FP_CLEAR) - (
    P.CHEEK_Z_MIN + P.SIDE_RAIL_BASE_Z + P.SIDE_FP_CLEAR
)                                                                              # 195.4 mm


def build_side_faceplate_base():
    """Flat bed-oriented base plate (back on Z=0, thumb-pull scoop on +X edge)."""
    half_h = SIDE_FP_H_BACK / 2.0
    t = P.SIDE_FP_T
    pl = Plane(origin=(-SIDE_FP_W / 2.0, 0.0, 0.0), x_dir=(0.0, 1.0, 0.0), z_dir=(1.0, 0.0, 0.0))
    pts = [
        (-half_h, 0.0),
        (half_h, 0.0),
        (half_h - t, t),
        (-half_h + t, t),
    ]
    with BuildSketch(pl) as sk:
        Polygon(pts, align=None)
    plate = extrude(sk.sketch, amount=SIDE_FP_W)

    # Ergonomic rounded thumb-pull scoop on outer +X edge (leaves 1.5 mm solid back lip)
    with BuildSketch(Plane.XY.offset(1.5)) as scoop_sk:
        with Locations((SIDE_FP_W / 2.0 - 2.0, 0.0)):
            SlotCenterToCenter(12.0, 9.0, rotation=90.0)
    plate = plate - extrude(scoop_sk.sketch, amount=t + 1.0)
    return plate


def _chamfered_chevron(x_offset: float, sign_x: float, z0: float, h: float):
    """Bold diagonal sci-fi speed-chevron (6 mm stroke, 1.2 mm 45° top taper)."""
    dx_tip = -sign_x * 9.0
    w = 6.2
    y_bot, y_top = -34.0, 34.0
    bot_pts = [
        (x_offset, y_bot),
        (x_offset + sign_x * w, y_bot),
        (x_offset + dx_tip + sign_x * w, 0.0),
        (x_offset + sign_x * w, y_top),
        (x_offset, y_top),
        (x_offset + dx_tip, 0.0),
    ]
    taper = 0.9
    top_pts = [
        (x_offset + sign_x * taper, y_bot + taper),
        (x_offset + sign_x * (w - taper), y_bot + taper),
        (x_offset + dx_tip + sign_x * (w - taper), 0.0),
        (x_offset + sign_x * (w - taper), y_top - taper),
        (x_offset + sign_x * taper, y_top - taper),
        (x_offset + dx_tip + sign_x * taper, 0.0),
    ]
    with BuildSketch(Plane.XY.offset(z0)) as sk0:
        Polygon(bot_pts, align=None)
    with BuildSketch(Plane.XY.offset(z0 + h)) as sk1:
        Polygon(top_pts, align=None)
    return loft([sk0.sketch, sk1.sketch], ruled=True)


def build_side_faceplate(variant: str = "blank"):
    assert variant in ("blank", "cyber_armor"), f"Unknown side faceplate variant: {variant}"
    plate = build_side_faceplate_base()
    z0 = P.SIDE_FP_T  # 3.3 mm

    if variant == "cyber_armor":
        # 1. Rounded chamfered outer armor bezel frame (+1.8 mm relief, 100% support-free!)
        with BuildSketch(Plane.XY.offset(z0 - 0.1)) as b_out0:
            RectangleRounded(198.0, 172.0, 10.0)
        with BuildSketch(Plane.XY.offset(z0 + 1.8)) as b_out1:
            RectangleRounded(194.4, 168.4, 8.2)
        bezel = loft([b_out0.sketch, b_out1.sketch], ruled=True)

        with BuildSketch(Plane.XY.offset(z0 - 0.2)) as b_in0:
            RectangleRounded(174.0, 148.0, 8.0)
        with BuildSketch(Plane.XY.offset(z0 + 2.0)) as b_in1:
            RectangleRounded(178.0, 152.0, 10.0)
        bezel = bezel - loft([b_in0.sketch, b_in1.sketch], ruled=True)
        plate = plate + bezel

        # 2. Central chamfered hexagonal Duel Crest (+2.2 mm relief + recessed emblem ring)
        with BuildSketch(Plane.XY.offset(z0 - 0.1)) as h0:
            RegularPolygon(radius=34.0, side_count=6, major_radius=False)
        with BuildSketch(Plane.XY.offset(z0 + 2.2)) as h1:
            RegularPolygon(radius=31.8, side_count=6, major_radius=False)
        crest = loft([h0.sketch, h1.sketch], ruled=True)

        with BuildSketch(Plane.XY.offset(z0 + 1.4)) as g_out:
            RegularPolygon(radius=24.0, side_count=6, major_radius=False)
        with BuildSketch(Plane.XY.offset(z0 + 1.4)) as g_in:
            RegularPolygon(radius=19.8, side_count=6, major_radius=False)
        groove_ring = extrude(g_out.sketch, amount=1.0) - extrude(g_in.sketch, amount=1.2)
        plate = plate + (crest - groove_ring)

        # 3. Flanking left & right 3× bold diagonal speed-chevrons (+1.6 mm relief)
        for sign_x in (-1.0, 1.0):
            for mag in (47.0, 60.0, 73.0):
                plate = plate + _chamfered_chevron(sign_x * mag, sign_x, z0 - 0.1, 1.7)

    meta = {
        "blank": ("29_side_faceplate_blank", Color(0.28, 0.30, 0.35)),
        "cyber_armor": ("30_side_faceplate_cyber_armor", Color(0.32, 0.36, 0.43)),
    }
    plate.label, plate.color = meta[variant]
    assert len(plate.solids()) == 1, f"{plate.label} split into {len(plate.solids())} solids!"
    return plate


def place_side_faceplate_on_cheek(fp_local, side_x: float, side_y: float, label: str):
    """Transform flat bed-oriented faceplate onto world cheek (side_x, side_y)."""
    assert side_x in (-1.0, 1.0) and side_y in (-1.0, 1.0)
    # Map local: +Z -> +X, +X (thumb scoop) -> +Y, +Y -> +Z
    fp = Rot(0.0, 0.0, 90.0) * (Rot(90.0, 0.0, 0.0) * fp_local)
    if side_x > 0 and side_y < 0:
        fp = Rot(180.0, 0.0, 0.0) * fp
    elif side_x < 0 and side_y < 0:
        fp = Rot(0.0, 0.0, 180.0) * fp
    elif side_x < 0 and side_y > 0:
        fp = Rot(0.0, 180.0, 0.0) * fp

    target_x = side_x * (P.OUTER_W / 2.0)
    target_y = side_y * ((P.SIDE_FP_Y_MIN + P.SIDE_FP_Y_MAX) / 2.0)
    target_z = (P.CHEEK_Z_MIN + P.CHEEK_Z_MAX) / 2.0
    fp = Pos(target_x, target_y, target_z) * fp

    bb = fp.bounding_box()
    if side_x > 0:
        assert abs(bb.min.X - P.OUTER_W / 2.0) < 0.05, f"{label} X_min mismatch: {bb.min.X}"
    else:
        assert abs(bb.max.X + P.OUTER_W / 2.0) < 0.05, f"{label} X_max mismatch: {bb.max.X}"
    assert abs(bb.size.Y - SIDE_FP_W) < 0.1, f"{label} Y size mismatch: {bb.size.Y}"
    assert abs(bb.min.Z - (P.CHEEK_Z_MIN + P.SIDE_RAIL_BASE_Z + P.SIDE_FP_CLEAR)) < 0.05, f"{label} Z_min: {bb.min.Z}"

    fp.label = label
    fp.color = Color(0.32, 0.36, 0.43)
    return fp


def build_all_side_faceplates():
    return [
        build_side_faceplate("blank"),
    ]


part = build_side_faceplate("blank")
