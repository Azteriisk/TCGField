"""Tier 1 / Tier 2 sleek modular sliding-dovetail card-rest ledge for TCGField v3.2.

Print 2x (one for Player 1 -Y bay, rotate 180° around Z for Player 2 +Y bay).
Sleek 38 mm depth (Y ∈ [±184, ±222]) with rounded r=6.0 mm outer corners and
a 1.5 mm 45° top-perimeter comfort bevel.
"""

from build123d import (
    Align,
    Box,
    BuildSketch,
    Color,
    Cylinder,
    Locations,
    Plane,
    Pos,
    Rectangle,
    Rot,
    extrude,
    fillet,
    loft,
)

import params as P


def _rounded_front_rect_sketch(w: float, y_inner: float, y_outer: float, side_y: float,
                               r_outer: float, z_plane: float):
    yc = side_y * ((y_inner + y_outer) / 2.0)
    d = y_outer - y_inner
    y_target = side_y * y_outer
    with BuildSketch(Plane.XY.offset(z_plane)) as sk:
        with Locations((0.0, yc)):
            Rectangle(w, d)
        outer_verts = [v for v in sk.vertices() if abs(v.Y - y_target) < 0.1]
        if outer_verts and r_outer > 0.0:
            fillet(outer_verts, radius=r_outer)
    return sk.sketch


def _dovetail_groove(x_c: float, y_min: float, y_max: float, z_min: float):
    h = P.DOVETAIL_H + P.DOVETAIL_TOP_CLEAR
    bot_w = P.DOVETAIL_BOT_W + 2.0 * P.DOVETAIL_SIDE_CLEAR
    top_w = P.DOVETAIL_TOP_W + 2.0 * P.DOVETAIL_SIDE_CLEAR
    y_len = y_max - y_min
    yc = (y_min + y_max) / 2.0
    with BuildSketch(Plane.XY.offset(z_min - 0.1)) as sk_bot:
        with Locations((x_c, yc)):
            Rectangle(bot_w, y_len)
    with BuildSketch(Plane.XY.offset(z_min + h)) as sk_top:
        with Locations((x_c, yc)):
            Rectangle(top_w, y_len)
    return loft([sk_bot.sketch, sk_top.sketch], ruled=True)


def build_tier1_card_ledge(side: float = -1.0, label: str = "23_tier1_card_ledge"):
    assert side in (-1.0, 1.0)
    ledge_h = 12.0
    chamf = 1.5
    y_outer = P.TIER1_LEDGE_Y_OUTER

    sk_main = _rounded_front_rect_sketch(P.CONSOLE_W, P.CONSOLE_Y_INNER, y_outer, side, 6.0, P.CONSOLE_Z_MIN)
    body = extrude(sk_main, amount=ledge_h - chamf)

    sk_b0 = _rounded_front_rect_sketch(P.CONSOLE_W, P.CONSOLE_Y_INNER, y_outer, side, 6.0, P.CONSOLE_Z_MIN + ledge_h - chamf)
    sk_b1 = _rounded_front_rect_sketch(
        P.CONSOLE_W - 2.0 * chamf, P.CONSOLE_Y_INNER, y_outer - chamf, side, 4.5, P.CONSOLE_Z_MIN + ledge_h
    )
    body = body + loft([sk_b0, sk_b1], ruled=True)

    # Rear glass-retaining backstop lip tucked cleanly underneath glass bottom edge
    lip_cy = side * ((P.LIP_Y_INNER + P.LIP_Y_OUTER) / 2.0)
    body = body + (
        Pos(0.0, lip_cy, P.CONSOLE_Z_MIN)
        * Box(P.CONSOLE_W, P.LIP_Y_OUTER - P.LIP_Y_INNER, P.LIP_H, align=(Align.CENTER, Align.CENTER, Align.MIN))
    )

    # Cut sliding dovetail grooves (open inner edge through lip; closed outer stop at ±220.4)
    stop_y = P.HALF_DEPTH_Y + 0.4
    gy0, gy1 = (-stop_y, -P.LIP_Y_INNER + 1.0) if side < 0 else (P.LIP_Y_INNER - 1.0, stop_y)
    for dx in P.DOVETAIL_XS:
        body = body - _dovetail_groove(dx, gy0, gy1, P.CONSOLE_Z_MIN)

    # Gentle card-rest groove running left-right
    groove_y = side * (P.CONSOLE_Y_INNER + 12.0)
    body = body - (
        Pos(0.0, groove_y, P.CONSOLE_Z_MIN + ledge_h - 1.5)
        * Box(P.CONSOLE_W - 14.0, 6.0, 3.0, align=(Align.CENTER, Align.CENTER, Align.MIN))
    )

    # 1x optional M3 side lock screw clearance hole + captive hex-nut pocket (5.70 mm AF)
    bolt_y = side * P.CONSOLE_BOLT_Y_MAG
    bolt_z = P.CONSOLE_Z_MIN + ledge_h - 4.0
    for sx in (-1.0, 1.0):
        bx_min = -P.CONSOLE_W / 2.0 - 1.0 if sx < 0 else P.CONSOLE_W / 2.0 - 15.0
        body = body - (
            Pos(bx_min, bolt_y, bolt_z)
            * Rot(0.0, 90.0, 0.0)
            * Cylinder(radius=P.M3_CLEAR_D / 2.0, height=16.0, align=(Align.CENTER, Align.CENTER, Align.MIN))
        )
        pocket_x = sx * (P.CONSOLE_W / 2.0 - 9.0)
        body = body - (
            Pos(pocket_x, bolt_y, bolt_z - 3.2)
            * Box(3.2, P.M3_HEX_AF, ledge_h, align=(Align.CENTER, Align.CENTER, Align.MIN))
        )

    body.label = label
    body.color = Color(0.24, 0.26, 0.30)
    return body


part = build_tier1_card_ledge(-1.0)
