"""TCGField v3.0 Multi-Tier Parametric A-Frame Duel Bridge CAD (Tier 1, Tier 2, Tier 3).

Generates THREE distinct, audited, Bambu-A1-ready print packs from one source of truth:
  - Tier 1 (Lean Core Bridge — zero electronics, zero hub): 17 solids (15 printable + 2 glass)
      exports/tcgfield_tier1_assembly.step  +  exports/tier1/*.stl|.step
  - Tier 2 (Drop-In 65W Power Hub — zero soldering, upgrade-ready): 19 solids (17 printable + 2 glass)
      exports/tcgfield_tier2_assembly.step  +  exports/tier2/*.stl|.step
  - Tier 3 (Full Dual-Console + Dual-PN532 NFC + LEDs): 23 solids (21 printable + 2 glass)
      exports/tcgfield_tier3_assembly.step  +  exports/tcgfield_full_assembly.step
      exports/tier3/*.stl|.step             +  exports/*.stl|.step
"""

import math
import os
from build123d import (
    Align,
    Box,
    BuildSketch,
    Color,
    Compound,
    Cylinder,
    Locations,
    Plane,
    Polygon,
    Pos,
    Rectangle,
    RectangleRounded,
    RegularPolygon,
    Rot,
    export_step,
    export_stl,
    extrude,
    fillet,
    loft,
)

import params as P
from tier1_card_ledge import build_tier1_card_ledge
from mx_keycap import build_all_keycaps
from phone_bezel_adapter import build_all_phone_bezels
from side_faceplate import build_all_side_faceplates

EXPORTS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "exports")
V23_TOTAL_VOLUME_CM3 = 6901.0


def _hex_pocket_z(x: float, y: float, z_top: float, depth: float = P.M3_HEX_DEPTH):
    with BuildSketch(Plane.XY.offset(z_top - depth)) as sk:
        with Locations((x, y)):
            RegularPolygon(radius=P.M3_HEX_AF / 2.0, side_count=6, major_radius=False)
    return extrude(sk.sketch, amount=depth + 0.5)


def _bolt_hole_z(x: float, y: float, z_min: float, height: float, d: float = P.M3_CLEAR_D):
    return Pos(x, y, z_min) * Cylinder(
        radius=d / 2.0,
        height=height,
        align=(Align.CENTER, Align.CENTER, Align.MIN),
    )


def _bolt_hole_x(x_min: float, y: float, z: float, length: float, d: float = P.M3_CLEAR_D):
    return Pos(x_min, y, z) * Rot(0.0, 90.0, 0.0) * Cylinder(
        radius=d / 2.0,
        height=length,
        align=(Align.CENTER, Align.CENTER, Align.MIN),
    )


def _bolt_hole_y(x: float, y_min: float, z: float, length: float, d: float = P.M3_CLEAR_D):
    return Pos(x, y_min, z) * Rot(-90.0, 0.0, 0.0) * Cylinder(
        radius=d / 2.0,
        height=length,
        align=(Align.CENTER, Align.CENTER, Align.MIN),
    )


def _yz_prism(x_min: float, thickness: float, yz_pts, fillet_r: float = 0.0):
    """Extrude a 2D (world_Y, world_Z) polygon along +X from x_min to x_min+thickness."""
    pl = Plane(origin=(x_min, 0.0, 0.0), x_dir=(0.0, 1.0, 0.0), z_dir=(1.0, 0.0, 0.0))
    with BuildSketch(pl) as sk:
        Polygon(yz_pts, align=None)
        if fillet_r > 0.0:
            fillet(sk.vertices(), radius=fillet_r)
    return extrude(sk.sketch, amount=thickness)


def _xz_prism(y_min: float, length_y: float, xz_pts):
    """Extrude a 2D (world_X, world_Z) polygon along +Y from y_min to y_min+length_y."""
    pl = Plane(origin=(0.0, y_min + length_y, 0.0), x_dir=(1.0, 0.0, 0.0), z_dir=(0.0, -1.0, 0.0))
    with BuildSketch(pl) as sk:
        Polygon(xz_pts, align=None)
    return extrude(sk.sketch, amount=length_y)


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


def _xy_prism(z_min: float, height: float, xy_pts):
    """Extrude a 2D (world_X, world_Y) polygon along +Z from z_min to z_min+height."""
    with BuildSketch(Plane.XY.offset(z_min)) as sk:
        Polygon(xy_pts, align=None)
    return extrude(sk.sketch, amount=height)


def _dovetail_prism(x_c: float, y_min: float, y_max: float, z_min: float,
                    height: float, bot_w: float, top_w: float):
    y_len = y_max - y_min
    yc = (y_min + y_max) / 2.0
    with BuildSketch(Plane.XY.offset(z_min)) as sk_bot:
        with Locations((x_c, yc)):
            Rectangle(bot_w, y_len)
    with BuildSketch(Plane.XY.offset(z_min + height)) as sk_top:
        with Locations((x_c, yc)):
            Rectangle(top_w, y_len)
    return loft([sk_bot.sketch, sk_top.sketch], ruled=True)


def _tapered_peg(x: float, y: float, z_min: float, height: float,
                 base_w: float, top_w: float):
    with BuildSketch(Plane.XY.offset(z_min)) as sk_bot:
        with Locations((x, y)):
            Rectangle(base_w, base_w)
    with BuildSketch(Plane.XY.offset(z_min + height)) as sk_top:
        with Locations((x, y)):
            Rectangle(top_w, top_w)
    return loft([sk_bot.sketch, sk_top.sketch], ruled=True)


def build_ref_glass_pane(side: float):
    assert side in (-1.0, 1.0)
    rot_x = P.GLASS_ANGLE_DEG if side < 0 else -P.GLASS_ANGLE_DEG
    gy = side * P.GLASS_CENTER_Y_MAG
    pane = (
        Pos(0.0, gy, P.GLASS_CENTER_Z)
        * Rot(rot_x, 0.0, 0.0)
        * Box(
            P.GLASS_W,
            P.GLASS_L,
            P.GLASS_T,
            align=(Align.CENTER, Align.CENTER, Align.MIN),
        )
    )
    if side < 0:
        pane.label = "ref_glass_p1"
        pane.color = Color(0.22, 0.84, 0.96, 0.35)
    else:
        pane.label = "ref_glass_p2"
        pane.color = Color(0.98, 0.68, 0.22, 0.35)
    return pane


def build_cheek(side_x: float, side_y: float, include_chimney: bool = True):
    assert side_x in (-1.0, 1.0) and side_y in (-1.0, 1.0)
    x_inner = side_x * (P.INNER_CLEAR_X / 2.0)
    x_outer = side_x * (P.OUTER_W / 2.0)
    x_center = (x_inner + x_outer) / 2.0
    y_center = side_y * (P.HALF_DEPTH_Y / 2.0)

    cheek = (
        Pos(x_center, y_center, P.CHEEK_Z_MIN)
        * Box(
            P.CHEEK_T,
            P.HALF_DEPTH_Y,
            P.CHEEK_H,
            align=(Align.CENTER, Align.CENTER, Align.MIN),
        )
    )

    # Open-outer-end 45° glass groove seated on exact s=0 plane
    groove_len = P.GLASS_L + 42.0
    t_shift = -19.0 if side_y < 0 else +19.0
    rot_x = P.GLASS_ANGLE_DEG if side_y < 0 else -P.GLASS_ANGLE_DEG
    dy_local = 1.0 / P.SQRT2
    dz_local = (1.0 / P.SQRT2) if side_y < 0 else (-1.0 / P.SQRT2)
    gy = side_y * P.GLASS_CENTER_Y_MAG + t_shift * dy_local
    gz = P.GLASS_CENTER_Z + t_shift * dz_local

    groove_x_min = -P.INNER_SPAN_X / 2.0 if side_x < 0 else P.INNER_CLEAR_X / 2.0 - 0.5
    groove_x_len = P.GROOVE_DEPTH + 0.5
    cheek = cheek - (
        Pos(groove_x_min + groove_x_len / 2.0, gy, gz)
        * Rot(rot_x, 0.0, 0.0)
        * Box(
            groove_x_len,
            groove_len,
            P.GROOVE_W,
            align=(Align.CENTER, Align.CENTER, Align.MIN),
        )
    )

    # Vertical center-divider slot at Y = 0
    div_x_min = -101.0 if side_x < 0 else P.INNER_CLEAR_X / 2.0 - 0.5
    div_x_len = 4.5
    div_y_min = -P.DIVIDER_SLOT_W / 2.0 if side_y < 0 else 0.0
    cheek = cheek - (
        Pos(div_x_min + div_x_len / 2.0, div_y_min + (P.DIVIDER_SLOT_W / 4.0), P.CHEEK_Z_MIN - 1.0)
        * Box(
            div_x_len,
            P.DIVIDER_SLOT_W / 2.0 + 0.2,
            P.CHEEK_H + 2.0,
            align=(Align.CENTER, Align.CENTER, Align.MIN),
        )
    )

    # Vertical slide-in glare visor slot near outer edge (|Y| ∈ [216, 218], Z = 351.8..366.5)
    cheek = cheek - (
        Pos(div_x_min + div_x_len / 2.0, side_y * P.VISOR_Y_MAG, P.DECK_TOP_Z - P.VISOR_DROP_Z - 0.2)
        * Box(
            div_x_len,
            P.VISOR_SLOT_W,
            P.VISOR_DROP_Z + 0.7,
            align=(Align.CENTER, Align.CENTER, Align.MIN),
        )
    )

    # v3.4: Vertical slide-in lower ceiling-glare baffle slot (|Y| ∈ [181, 183], Z = 176.0..366.5)
    # Opens cleanly at top of cheek so the blade drops straight in/out when top deck is lifted;
    # bottom shelf sits flush at P.BAFFLE_Z_MIN (176.0 mm) for positive mechanical seating.
    baffle_x_min = -100.5 if side_x < 0 else P.INNER_CLEAR_X / 2.0 - 0.5
    baffle_x_len = 4.0
    cheek = cheek - (
        Pos(baffle_x_min + baffle_x_len / 2.0, side_y * P.BAFFLE_Y_MAG, P.BAFFLE_Z_MIN)
        * Box(
            baffle_x_len,
            P.BAFFLE_SLOT_W,
            (P.CHEEK_Z_MAX + 0.5) - P.BAFFLE_Z_MIN,
            align=(Align.CENTER, Align.CENTER, Align.MIN),
        )
    )

    # Bottom cheek M3 bolt holes (dead-center X=±106, Y=±56, ±164 -> 5.9 mm wall!)
    for by in (side_y * P.CHEEK_BOT_BOLT_YS[0], side_y * P.CHEEK_BOT_BOLT_YS[1]):
        cheek = cheek - _bolt_hole_z(side_x * P.CHEEK_BOLT_X, by, P.CHEEK_Z_MIN - 1.0, 18.0)
    # Top cheek M3 bolt holes (dead-center X=±106, Y=±142, ±200 -> 14.9 mm clear of Y=±124 channel!)
    for by in (side_y * P.CHEEK_TOP_BOLT_YS[0], side_y * P.CHEEK_TOP_BOLT_YS[1]):
        cheek = cheek - _bolt_hole_z(side_x * P.CHEEK_BOLT_X, by, P.CHEEK_Z_MAX - 17.0, 18.0)

    # Spine mating bolt holes on solid cheeks (left always; right too on Tier 1 when no chimney!)
    if side_x < 0 or not include_chimney:
        for z_off in (33.0, 113.0, 173.0):
            y_start = -18.0 if side_y < 0 else -1.0
            cheek = cheek - _bolt_hole_y(side_x * P.CHEEK_BOLT_X, y_start, P.CHEEK_Z_MIN + z_off, 19.0)

    # 1× optional side M3 lock screw hole for sliding dovetail console / card ledge
    by_c = side_y * P.CONSOLE_BOLT_Y_MAG
    cb_x = x_outer - P.M3_CBORE_DEPTH if side_x > 0 else x_outer - 0.5
    for bz in P.CONSOLE_BOLT_ZS:
        cheek = cheek - _bolt_hole_x(min(x_inner, x_outer) - 1.0, by_c, bz, P.CHEEK_T + 2.0)
        cheek = cheek - _bolt_hole_x(cb_x, by_c, bz, P.M3_CBORE_DEPTH + 0.5, d=P.M3_CBORE_D)

    # Right cheek (Tier 2 & 3): 100% ENCLOSED internal vertical USB-C cable chimney
    if side_x > 0 and include_chimney:
        t_w = P.CABLE_TUNNEL_X_MAX - P.CABLE_TUNNEL_X_MIN
        t_x = (P.CABLE_TUNNEL_X_MIN + P.CABLE_TUNNEL_X_MAX) / 2.0
        t_y_min = -P.CABLE_TUNNEL_HALF_Y if side_y < 0 else 0.0
        cheek = cheek - (
            Pos(t_x, t_y_min + P.CABLE_TUNNEL_HALF_Y / 2.0, P.CHEEK_Z_MIN - 1.0)
            * Box(
                t_w,
                P.CABLE_TUNNEL_HALF_Y + 0.2,
                P.CHEEK_H + 2.0,
                align=(Align.CENTER, Align.CENTER, Align.MIN),
            )
        )
        # Internal bottom side entry port (mates straight into wall-to-wall 15_power_plenum!)
        cheek = cheek - (
            Pos(100.25, t_y_min + P.CABLE_TUNNEL_HALF_Y / 2.0, P.CHEEK_Z_MIN + 4.0)
            * Box(
                7.8,
                P.CABLE_TUNNEL_HALF_Y + 0.2,
                24.0,
                align=(Align.CENTER, Align.CENTER, Align.MIN),
            )
        )

    # Outer-face CNC-rounded triangular weight-saving pockets (3.2 mm solid inner skin!)
    recess_d = P.CHEEK_T - P.CHEEK_SKIN_T + 0.5
    pocket_x_min = (P.INNER_CLEAR_X / 2.0 + P.CHEEK_SKIN_T) if side_x > 0 else (-P.OUTER_W / 2.0 - 0.5)
    lower_pts = [(side_y * 24.0, 186.0), (side_y * 144.0, 186.0), (side_y * 24.0, 306.0)]
    # v3.4: Tuck front edge of upper pocket to |Y| = 174 mm so |Y| = 174..220 mm is 100% solid
    # 18 mm behind the |Y| = 182 mm lower glare baffle slot (7 mm solid rib + 14.5 mm backing wall!).
    upper_pts = [
        (side_y * 36.0, 346.0),
        (side_y * 174.0, 346.0),
        (side_y * 174.0, 208.0),
    ]
    cheek = cheek - _yz_prism(pocket_x_min, recess_d, lower_pts, fillet_r=8.0)
    cheek = cheek - _yz_prism(pocket_x_min, recess_d, upper_pts, fillet_r=6.0)

    # Valve-style tool-less 45° top/bottom side faceplate retainer rails + spine end-stop!
    y_min_rail = -P.HALF_DEPTH_Y if side_y < 0 else 0.0
    x_fuse = side_x * (P.OUTER_W / 2.0 - 0.5)
    x_base = side_x * (P.OUTER_W / 2.0)
    x_tip = side_x * (P.OUTER_W / 2.0 + P.SIDE_RAIL_H)
    bot_rail_pts = [
        (x_fuse, P.CHEEK_Z_MIN),
        (x_tip, P.CHEEK_Z_MIN),
        (x_tip, P.CHEEK_Z_MIN + P.SIDE_RAIL_BASE_Z + P.SIDE_RAIL_LIP_Z),
        (x_base, P.CHEEK_Z_MIN + P.SIDE_RAIL_BASE_Z),
        (x_fuse, P.CHEEK_Z_MIN + P.SIDE_RAIL_BASE_Z),
    ]
    top_rail_pts = [
        (x_fuse, P.CHEEK_Z_MAX),
        (x_tip, P.CHEEK_Z_MAX),
        (x_tip, P.CHEEK_Z_MAX - P.SIDE_RAIL_BASE_Z - P.SIDE_RAIL_LIP_Z),
        (x_base, P.CHEEK_Z_MAX - P.SIDE_RAIL_BASE_Z),
        (x_fuse, P.CHEEK_Z_MAX - P.SIDE_RAIL_BASE_Z),
    ]
    cheek = cheek + _xz_prism(y_min_rail, P.HALF_DEPTH_Y, bot_rail_pts)
    cheek = cheek + _xz_prism(y_min_rail, P.HALF_DEPTH_Y, top_rail_pts)

    stop_y_c = side_y * (P.SIDE_STOP_Y / 2.0)
    stop_x_c = (x_fuse + x_tip) / 2.0
    cheek = cheek + (
        Pos(stop_x_c, stop_y_c, P.CHEEK_Z_MIN)
        * Box(P.SIDE_RAIL_H + 0.5, P.SIDE_STOP_Y, P.CHEEK_H, align=(Align.CENTER, Align.CENTER, Align.MIN))
    )

    p_tag = "p1" if side_y < 0 else "p2"
    x_tag = "left" if side_x < 0 else "right"
    idx = {(-1.0, -1.0): "02", (1.0, -1.0): "03", (-1.0, 1.0): "04", (1.0, 1.0): "05"}[(side_x, side_y)]
    cheek.label = f"{idx}_cheek_{p_tag}_{x_tag}"
    cheek.color = Color(0.24, 0.26, 0.31)
    assert len(cheek.solids()) == 1, f"{cheek.label} split into {len(cheek.solids())} solids!"
    return cheek


def build_top_deck(side_y: float, include_layin_channel: bool = True):
    assert side_y in (-1.0, 1.0)
    chamf = 2.5
    sk_main = _rounded_front_rect_sketch(P.OUTER_W, 0.0, P.HALF_DEPTH_Y, side_y, 6.0, P.DECK_TOP_Z)
    deck = extrude(sk_main, amount=P.DECK_TOP_T - chamf)
    sk_c0 = _rounded_front_rect_sketch(P.OUTER_W, 0.0, P.HALF_DEPTH_Y, side_y, 6.0, P.DECK_TOP_TOP_Z - chamf)
    sk_c1 = _rounded_front_rect_sketch(
        P.OUTER_W - 2.0 * chamf, 0.0, P.HALF_DEPTH_Y - chamf, side_y, 3.5, P.DECK_TOP_TOP_Z
    )
    deck = deck + loft([sk_c0, sk_c1], ruled=True)

    py = side_y * P.PHONE_CENTER_Y
    with BuildSketch(Plane.XY.offset(P.DECK_TOP_TOP_Z - P.PHONE_TRAY_DEPTH)) as tray_sk:
        with Locations((0.0, py)):
            RectangleRounded(P.PHONE_TRAY_W, P.PHONE_TRAY_H, 8.0)
    deck = deck - extrude(tray_sk.sketch, amount=P.PHONE_TRAY_DEPTH + 1.0)

    # Narrowed rounded 158 x 60 mm aperture keeps bare smaller phones from dropping through
    with BuildSketch(Plane.XY.offset(P.DECK_TOP_Z - 1.0)) as ap_sk:
        with Locations((0.0, py)):
            RectangleRounded(P.TOP_APERTURE_W, P.TOP_APERTURE_H, 5.0)
    deck = deck - extrude(ap_sk.sketch, amount=P.DECK_TOP_T + 2.0)

    # Sealed open-bottom horizontal USB-C cable channel inside +X wall (Tier 2 & 3 only)
    if include_layin_channel:
        t_w = P.CABLE_TUNNEL_X_MAX - P.CABLE_TUNNEL_X_MIN
        t_x = (P.CABLE_TUNNEL_X_MIN + P.CABLE_TUNNEL_X_MAX) / 2.0
        h_len = P.USBC_SLOT_Y_OUTER  # 124.0 mm
        deck = deck - (
            Pos(t_x, side_y * (h_len / 2.0), P.DECK_TOP_Z - 0.5)
            * Box(
                t_w,
                h_len + 0.5,
                9.5,
                align=(Align.CENTER, Align.CENTER, Align.MIN),
            )
        )
    # Widened 42 mm +X USB-C exit slot (kept on ALL tiers for direct or hub 90° plugs!)
    slot_yc = side_y * ((P.USBC_SLOT_Y_INNER + P.USBC_SLOT_Y_OUTER) / 2.0)
    slot_x_max = P.CABLE_TUNNEL_X_MAX if include_layin_channel else (P.OUTER_W / 2.0 + 1.0)
    deck = deck - (
        Pos((P.PHONE_TRAY_W / 2.0 + slot_x_max) / 2.0, slot_yc, P.DECK_TOP_TOP_Z - P.PHONE_TRAY_DEPTH)
        * Box(
            slot_x_max - P.PHONE_TRAY_W / 2.0,
            P.USBC_SLOT_W,
            P.PHONE_TRAY_DEPTH + 1.0,
            align=(Align.CENTER, Align.CENTER, Align.MIN),
        )
    )

    # Top-face CNC-rounded lightweighting pockets (leaves 4.5 mm light-blocking floor on Z=366..370.5;
    # prints 100% UPRIGHT on Z=366 with zero overhanging phone-tray ledges!)
    pocket_h = P.DECK_TOP_T - P.DECK_TOP_SKIN_T + 0.5
    with BuildSketch(Plane.XY.offset(P.DECK_TOP_Z + P.DECK_TOP_SKIN_T)) as pk1:
        with Locations((0.0, side_y * 34.0)):
            RectangleRounded(184.0, 52.0, 6.0)
    deck = deck - extrude(pk1.sketch, amount=pocket_h)
    with BuildSketch(Plane.XY.offset(P.DECK_TOP_Z + P.DECK_TOP_SKIN_T)) as pk2:
        with Locations((0.0, side_y * 186.5)):
            RectangleRounded(184.0, 43.0, 6.0)
    deck = deck - extrude(pk2.sketch, amount=pocket_h)

    div_y_min = -P.DIVIDER_SLOT_W / 2.0 if side_y < 0 else 0.0
    deck = deck - (
        Pos(0.0, div_y_min + P.DIVIDER_SLOT_W / 4.0, P.DECK_TOP_Z - 1.0)
        * Box(
            202.0,
            P.DIVIDER_SLOT_W / 2.0 + 0.2,
            P.DECK_TOP_T + 2.0,
            align=(Align.CENTER, Align.CENTER, Align.MIN),
        )
    )

    for sx in (-1.0, 1.0):
        cx = sx * P.CHEEK_BOLT_X
        for by in (side_y * P.CHEEK_TOP_BOLT_YS[0], side_y * P.CHEEK_TOP_BOLT_YS[1]):
            deck = deck - _bolt_hole_z(cx, by, P.DECK_TOP_Z - 1.0, P.DECK_TOP_T + 2.0)
            deck = deck - _bolt_hole_z(
                cx, by, P.DECK_TOP_TOP_Z - P.M3_CBORE_DEPTH, P.M3_CBORE_DEPTH + 1.0, d=P.M3_CBORE_D
            )

    deck.label = "06_top_deck_p1" if side_y < 0 else "07_top_deck_p2"
    deck.color = Color(0.25, 0.28, 0.33)
    return deck


def build_base_frame(side_y: float, tier: int = 3):
    """Base deck half: Tier 1 is skeletonized open-center; Tier 2/3 includes hub platform & 14 mm wire channel."""
    assert side_y in (-1.0, 1.0) and tier in (1, 2, 3)
    y_center = side_y * (P.HALF_DEPTH_Y / 2.0)
    deck = (
        Pos(0.0, y_center, P.DECK_BOT_Z)
        * Box(
            P.OUTER_W,
            P.HALF_DEPTH_Y,
            P.DECK_BOT_T,
            align=(Align.CENTER, Align.CENTER, Align.MIN),
        )
    )

    if tier == 1:
        # Lean skeletonized open-center window (omits unused hub deck, vents, AC & wire channels!)
        win_y_len = 176.0  # |Y| ∈ [8.0, 184.0]
        win_y_c = side_y * (8.0 + win_y_len / 2.0)
        deck = deck - (
            Pos(0.0, win_y_c, P.DECK_BOT_Z - 1.0)
            * Box(164.0, win_y_len, P.DECK_BOT_T + 2.0, align=(Align.CENTER, Align.CENTER, Align.MIN))
        )
    else:
        # Open weight-saving window (X ∈ [-82, +62] leaves 7.0 mm wall beside X=69..83 wire channel!)
        open_y_len = 138.0
        open_y_c = side_y * (46.0 + open_y_len / 2.0)
        deck = deck - (
            Pos(-10.0, open_y_c, P.DECK_BOT_Z - 1.0)
            * Box(144.0, open_y_len, P.DECK_BOT_T + 2.0, align=(Align.CENTER, Align.CENTER, Align.MIN))
        )

        # Downward cooling vent slots directly underneath the centered UGREEN X767 hub bay
        for lx in (-22.0, -11.0, 0.0, 11.0, 22.0):
            deck = deck - (
                Pos(lx, side_y * 16.0, P.DECK_BOT_Z - 1.0)
                * Box(P.VENT_SLOT_W, 22.0, P.DECK_BOT_T + 2.0, align=(Align.CENTER, Align.CENTER, Align.MIN))
            )

        # AC cord drop-through window (hub -X inlet -> hollow left leg)
        deck = deck - (
            Pos(-74.0, side_y * 8.5, P.DECK_BOT_Z - 1.0)
            * Box(36.0, 17.2, P.DECK_BOT_T + 2.0, align=(Align.CENTER, Align.CENTER, Align.MIN))
        )

        # Widened enclosed P1 <-> P2 console wiring harness channel at X=76 (14 mm wide for USB-C plug!)
        deck = deck - (
            Pos(P.WIRE_CH_X, y_center, P.DECK_BOT_Z + 3.0)
            * Box(P.WIRE_CH_W, P.HALF_DEPTH_Y + 2.0, 8.0, align=(Align.CENTER, Align.CENTER, Align.MIN))
        )
        deck = deck - (
            Pos(P.WIRE_CH_X, side_y * 196.0, P.DECK_BOT_Z + 3.0)
            * Box(P.WIRE_CH_W, 16.0, P.DECK_BOT_T, align=(Align.CENTER, Align.CENTER, Align.MIN))
        )
        if side_y < 0:
            deck = deck - (
                Pos(P.WIRE_CH_X, side_y * 30.0, P.DECK_BOT_Z + 3.0)
                * Box(P.WIRE_CH_W, 16.0, P.DECK_BOT_T, align=(Align.CENTER, Align.CENTER, Align.MIN))
            )

        # Center plenum floor mounting bolt holes (X=0, Y=±32 -> >4.5 mm solid wall!)
        deck = deck - _bolt_hole_z(0.0, side_y * 32.0, P.DECK_BOT_Z - 1.0, P.DECK_BOT_T + 2.0)

    # 2× sliding dovetail tongues (Y ∈ [±184, ±220] across all tiers; clears 220.4 mm ledge stop!)
    dt_outer = P.HALF_DEPTH_Y
    ty0, ty1 = (-dt_outer, -P.CONSOLE_Y_INNER) if side_y < 0 else (P.CONSOLE_Y_INNER, dt_outer)
    for dx in P.DOVETAIL_XS:
        deck = deck + _dovetail_prism(
            dx, ty0, ty1, P.DECK_BOT_TOP_Z,
            P.DOVETAIL_H, P.DOVETAIL_BOT_W, P.DOVETAIL_TOP_W,
        )

    # Horizontal spine M3 tie-bolts joining base_frame P1 <-> P2 across Y=0 (X=±106, Z=157)
    for sx in (-1.0, 1.0):
        y_start = -18.0 if side_y < 0 else -1.0
        deck = deck - _bolt_hole_y(sx * P.CHEEK_BOLT_X, y_start, P.DECK_BOT_Z + P.DECK_BOT_T / 2.0, 19.0)

    # Cheek M3 bolt holes + underside hex pockets (dead-center X=±106, Y=±56, ±164)
    for sx in (-1.0, 1.0):
        cx = sx * P.CHEEK_BOLT_X
        for by in (side_y * P.CHEEK_BOT_BOLT_YS[0], side_y * P.CHEEK_BOT_BOLT_YS[1]):
            deck = deck - _bolt_hole_z(cx, by, P.DECK_BOT_Z - 1.0, P.DECK_BOT_T + 2.0)
            deck = deck - _hex_pocket_z(cx, by, P.DECK_BOT_Z + P.M3_HEX_DEPTH)

        # Tapered leg-peg sockets underneath (+0.25 mm/side, +0.60 mm depth clearance)
        px = sx * (P.OUTER_W / 2.0 - P.PILLAR_COL_W / 2.0)
        for by in (side_y * P.LEG_BOLT_Y_INNER, side_y * P.LEG_BOLT_Y_OUTER):
            deck = deck - _tapered_peg(
                px, by, P.DECK_BOT_Z - 0.1,
                P.PEG_H + P.PEG_TOP_CLEAR + 0.1,
                P.PEG_BASE_W + 2.0 * P.PEG_SIDE_CLEAR,
                P.PEG_TOP_W + 2.0 * P.PEG_SIDE_CLEAR,
            )
        deck = deck - _bolt_hole_z(px, side_y * P.LEG_BOLT_Y_OUTER, P.DECK_BOT_Z - 1.0, P.DECK_BOT_T + 2.0)

    deck.label = "08_base_frame_p1" if side_y < 0 else "09_base_frame_p2"
    deck.color = Color(0.23, 0.25, 0.30)
    return deck


def build_center_blackout_divider(tier: int = 3):
    """Un-notched 1.5 mm matte-black PLA sheet with pull-tab & +Y finger-hook top lip.

    Flat back face lies on Y = -DIVIDER_T / 2 (-0.75 mm) so it prints 100% flat on the
    bed (print_up=[0, 1, 0], 0.00% overhang). The +Y grab lip sits proud above Z = 380
    so your fingertip hooks straight under it and prevents upside-down insertion.
    """
    z_base = P.DECK_BOT_TOP_Z if tier == 1 else (P.DECK_BOT_TOP_Z + P.PLENUM_TOTAL_H)
    z_shoulder = P.DECK_TOP_TOP_Z + P.DIVIDER_TOP_EXTEND   # 384.0
    z_top = P.DECK_TOP_TOP_Z + P.DIVIDER_TAB_H             # 394.0
    hw = P.DIVIDER_W / 2.0                                 # 100.0
    tab_hw = P.DIVIDER_TAB_W / 2.0                         # 52.0
    sh_x = P.DIVIDER_TAB_SHOULDER_X                        # 62.0
    lead = 4.0

    # Plane maps local (u, v) -> world (X, Z) with z_dir = (0, -1, 0)
    pl_blade = Plane(origin=(0.0, P.DIVIDER_T / 2.0, 0.0), x_dir=(1.0, 0.0, 0.0), z_dir=(0.0, -1.0, 0.0))
    blade_pts = [
        (-hw + lead, z_base),
        (hw - lead, z_base),
        (hw, z_base + lead),
        (hw, z_shoulder),
        (sh_x, z_shoulder),
        (tab_hw, z_top),
        (-tab_hw, z_top),
        (-sh_x, z_shoulder),
        (-hw, z_shoulder),
        (-hw, z_base + lead),
    ]
    with BuildSketch(pl_blade) as sk_blade:
        Polygon(blade_pts, align=None)
        outer_sh = [v for v in sk_blade.vertices() if abs(abs(v.X) - hw) < 0.1 and abs(v.Y - z_shoulder) < 0.1]
        assert len(outer_sh) == 2, f"Expected 2 outer shoulder verts, got {len(outer_sh)}: {[(v.X, v.Y, v.Z) for v in sk_blade.vertices()]}"
        fillet(outer_sh, radius=3.0)
        inner_sh = [v for v in sk_blade.vertices() if abs(abs(v.X) - sh_x) < 0.1 and abs(v.Y - z_shoulder) < 0.1]
        assert len(inner_sh) == 2, f"Expected 2 inner shoulder verts, got {len(inner_sh)}"
        fillet(inner_sh, radius=4.0)
        top_corners = [v for v in sk_blade.vertices() if abs(abs(v.X) - tab_hw) < 0.1 and abs(v.Y - z_top) < 0.1]
        assert len(top_corners) == 2, f"Expected 2 top corner verts, got {len(top_corners)}"
        fillet(top_corners, radius=4.0)
    div = extrude(sk_blade.sketch, amount=P.DIVIDER_T)

    # Ergonomic +Y finger-hook top grab lip (overlaps blade from Y=0.0 to +5.25 mm)
    lip_w = P.DIVIDER_TAB_W - 4.0                          # 100.0 mm
    lip_h = P.DIVIDER_LIP_H                                # 5.5 mm
    lip_zc = z_top - lip_h / 2.0                           # 391.25 mm
    y_max = P.DIVIDER_T / 2.0 + P.DIVIDER_LIP_DEPTH        # 5.25 mm
    lip_chamf = 1.5
    y_chamf = y_max - lip_chamf                            # 3.75 mm

    pl_lip_main = Plane(origin=(0.0, y_chamf, 0.0), x_dir=(1.0, 0.0, 0.0), z_dir=(0.0, -1.0, 0.0))
    with BuildSketch(pl_lip_main) as sk_lip_main:
        with Locations((0.0, lip_zc)):
            RectangleRounded(lip_w, lip_h, 2.0)
    lip = extrude(sk_lip_main.sketch, amount=y_chamf)

    pl_lip_end = Plane(origin=(0.0, y_max, 0.0), x_dir=(1.0, 0.0, 0.0), z_dir=(0.0, -1.0, 0.0))
    with BuildSketch(pl_lip_end) as sk_lip_end:
        with Locations((0.0, lip_zc)):
            RectangleRounded(lip_w - 2.0 * lip_chamf, lip_h - 2.0 * lip_chamf, 1.0)
    lip = lip + loft([sk_lip_main.sketch, sk_lip_end.sketch], ruled=True)

    div = div + lip
    bb = div.bounding_box()
    assert len(div.solids()) == 1, f"10_center_blackout_divider split into {len(div.solids())} solids!"
    assert abs(bb.min.Y + P.DIVIDER_T / 2.0) < 0.05, f"divider min.Y={bb.min.Y}"
    assert abs(bb.max.Y - y_max) < 0.05, f"divider max.Y={bb.max.Y}"
    assert abs(bb.max.Z - z_top) < 0.05, f"divider max.Z={bb.max.Z}"
    div.label = "10_center_blackout_divider"
    div.color = Color(0.10, 0.11, 0.13)
    return div


def build_glare_visor(side_y: float):
    """Flat slide-in anti-peek glare visor strip (prints flat in 4 min, zero supports!)."""
    assert side_y in (-1.0, 1.0)
    visor = (
        Pos(0.0, side_y * P.VISOR_Y_MAG, P.DECK_TOP_Z - P.VISOR_DROP_Z)
        * Box(
            P.VISOR_W,
            P.VISOR_T,
            P.VISOR_DROP_Z,
            align=(Align.CENTER, Align.CENTER, Align.MIN),
        )
    )
    visor.label = "27_glare_visor_p1" if side_y < 0 else "27_glare_visor_p2"
    visor.color = Color(0.12, 0.13, 0.16)
    return visor


def build_lower_glare_baffle(side_y: float):
    """v3.4 flat slide-in lower ceiling-glare baffle (Z=176..222, |Y|=182; 0% overhang!)."""
    assert side_y in (-1.0, 1.0)
    baffle = (
        Pos(0.0, side_y * P.BAFFLE_Y_MAG, P.BAFFLE_Z_MIN)
        * Box(
            P.BAFFLE_W,
            P.BAFFLE_T,
            P.BAFFLE_Z_MAX - P.BAFFLE_Z_MIN,
            align=(Align.CENTER, Align.CENTER, Align.MIN),
        )
    )
    baffle.label = "28_lower_glare_baffle_p1" if side_y < 0 else "28_lower_glare_baffle_p2"
    baffle.color = Color(0.10, 0.11, 0.13)
    return baffle


def build_arch_leg(side_x: float, side_y: float, tier: int = 3):
    """Symmetrical Gothic-truss arch-sled leg with hollow outer pier & tool-free Y=0 dovetail."""
    assert side_x in (-1.0, 1.0) and side_y in (-1.0, 1.0) and tier in (1, 2, 3)
    leg_half_y = P.LEG_HALF_Y_T1 if tier == 1 else P.LEG_HALF_Y
    x_outer = side_x * (P.OUTER_W / 2.0)
    col_x_center = x_outer - side_x * (P.PILLAR_COL_W / 2.0)

    if side_x < 0:
        foot_x_min = -P.OUTER_W / 2.0 - P.LEG_OUTWARD_EXTRA   # -131.0
        foot_x_max = -P.OUTER_W / 2.0 + P.LEG_INWARD_FOOT_X   # -80.0
    else:
        foot_x_min = P.OUTER_W / 2.0 - P.LEG_INWARD_FOOT_X    # +80.0
        foot_x_max = P.OUTER_W / 2.0 + P.LEG_OUTWARD_EXTRA    # +131.0

    foot_w = foot_x_max - foot_x_min
    foot_cx = (foot_x_min + foot_x_max) / 2.0
    foot_yc = side_y * (leg_half_y / 2.0)
    y_outer_leg = side_y * leg_half_y
    chamf_s = 2.0

    def _sled_sketch(w_in: float, x_c: float, y_out: float, r_c: float, z_pl: float):
        with BuildSketch(Plane.XY.offset(z_pl)) as sk:
            with Locations((x_c, side_y * (y_out / 2.0))):
                Rectangle(w_in, y_out)
            ov = [v for v in sk.vertices() if abs(v.Y - side_y * y_out) < 0.1]
            if ov and r_c > 0.0:
                fillet(ov, radius=r_c)
        return sk.sketch

    sled = extrude(_sled_sketch(foot_w, foot_cx, leg_half_y, 8.0, 0.0), amount=P.LEG_FOOT_H - chamf_s)
    sled = sled + loft([
        _sled_sketch(foot_w, foot_cx, leg_half_y, 8.0, P.LEG_FOOT_H - chamf_s),
        _sled_sketch(foot_w - 2.0 * chamf_s, foot_cx, leg_half_y - chamf_s, 6.0, P.LEG_FOOT_H),
    ], ruled=True)

    center_col = (
        Pos(col_x_center, side_y * (P.LEG_CENTER_COL_Y / 2.0), P.LEG_FOOT_H)
        * Box(P.PILLAR_COL_W, P.LEG_CENTER_COL_Y, P.PILLAR_H - P.LEG_FOOT_H, align=(Align.CENTER, Align.CENTER, Align.MIN))
    )
    pier_len = P.LEG_OUTER_PIER_Y1 - P.LEG_OUTER_PIER_Y0
    pier_y_outer = side_y * P.LEG_OUTER_PIER_Y1
    with BuildSketch(Plane.XY.offset(P.LEG_FOOT_H)) as pier_sk:
        with Locations((col_x_center, side_y * ((P.LEG_OUTER_PIER_Y0 + P.LEG_OUTER_PIER_Y1) / 2.0))):
            Rectangle(P.PILLAR_COL_W, pier_len)
        ov_p = [v for v in pier_sk.vertices() if abs(v.Y - pier_y_outer) < 0.1]
        if ov_p:
            fillet(ov_p, radius=5.0)
    outer_pier = extrude(pier_sk.sketch, amount=P.PILLAR_H - P.LEG_FOOT_H)

    with BuildSketch(Plane.XY.offset(P.PILLAR_H - P.LEG_TOP_BEAM_H)) as beam_sk:
        with Locations((col_x_center, side_y * (P.LEG_OUTER_PIER_Y1 / 2.0))):
            Rectangle(P.PILLAR_COL_W, P.LEG_OUTER_PIER_Y1)
        ov_b = [v for v in beam_sk.vertices() if abs(v.Y - pier_y_outer) < 0.1]
        if ov_b:
            fillet(ov_b, radius=5.0)
    top_beam = extrude(beam_sk.sketch, amount=P.LEG_TOP_BEAM_H)

    # Full-width (30 mm) arch web with smoothly filleted 45° pointed Gothic arch (0.0 mm flat overhang!)
    arch_web_outer = _yz_prism(
        col_x_center - P.PILLAR_COL_W / 2.0,
        P.PILLAR_COL_W,
        [
            (side_y * 45.0, P.LEG_FOOT_H - 0.5),
            (side_y * 185.0, P.LEG_FOOT_H - 0.5),
            (side_y * 185.0, P.PILLAR_H),
            (side_y * 45.0, P.PILLAR_H),
        ],
    )
    pl_arch = Plane(
        origin=(col_x_center - P.PILLAR_COL_W / 2.0 - 0.5, 0.0, 0.0),
        x_dir=(0.0, 1.0, 0.0),
        z_dir=(1.0, 0.0, 0.0),
    )
    arch_pts = [
        (side_y * 46.0, P.LEG_FOOT_H),
        (side_y * 184.0, P.LEG_FOOT_H),
        (side_y * 184.0, 73.0),
        (side_y * 115.0, 142.0),
        (side_y * 46.0, 73.0),
    ]
    with BuildSketch(pl_arch) as sk_arch:
        Polygon(arch_pts, align=None)
        bot_v = [v for v in sk_arch.vertices() if abs(v.Y - P.LEG_FOOT_H) < 0.1]
        assert len(bot_v) == 2, f"Expected 2 arch bot verts, got {len(bot_v)}: {[(v.X, v.Y, v.Z) for v in sk_arch.vertices()]}"
        fillet(bot_v, radius=12.0)
        mid_v = [v for v in sk_arch.vertices() if abs(v.Y - 73.0) < 0.1]
        assert len(mid_v) == 2, f"Expected 2 arch mid verts, got {len(mid_v)}"
        fillet(mid_v, radius=18.0)
        apex_v = [v for v in sk_arch.vertices() if abs(v.Y - 142.0) < 0.1]
        assert len(apex_v) == 1, f"Expected 1 arch apex vert, got {len(apex_v)}"
        fillet(apex_v, radius=5.0)
    arch_web = arch_web_outer - extrude(sk_arch.sketch, amount=P.PILLAR_COL_W + 1.0)

    leg = sled + center_col + outer_pier + top_beam + arch_web

    # Hollow center column (cable raceway on Tier 2/3, lightweighting pocket on Tier 1)
    hollow_y_c = side_y * (P.LEG_CENTER_HOLLOW_Y / 2.0)
    leg = leg - (
        Pos(col_x_center, hollow_y_c - side_y * 0.5, P.LEG_FOOT_H - 0.5)
        * Box(
            P.PILLAR_COL_W - 2.0 * P.PILLAR_WALL,
            P.LEG_CENTER_HOLLOW_Y + 1.0,
            P.PILLAR_H - P.LEG_FOOT_H + 2.0,
            align=(Align.CENTER, Align.CENTER, Align.MIN),
        )
    )

    # Hollow C-channel pocket in outer pier (|Y| ∈ [190, 212], rounded corners + 45° peaked roof!)
    c_x0 = (col_x_center - P.PILLAR_COL_W / 2.0 + P.PILLAR_WALL) if side_x < 0 else (col_x_center - P.PILLAR_COL_W / 2.0 - 0.5)
    c_w = P.PILLAR_COL_W - P.PILLAR_WALL + 0.5
    pier_pts = [
        (side_y * 190.0, P.LEG_FOOT_H + 0.5),
        (side_y * 212.0, P.LEG_FOOT_H + 0.5),
        (side_y * 212.0, 125.0),
        (side_y * 201.0, 136.0),
        (side_y * 190.0, 125.0),
    ]
    leg = leg - _yz_prism(c_x0, c_w, pier_pts, fillet_r=3.0)

    # 2× tapered lift-off alignment pegs rising above Z = 150.0
    for by in (side_y * P.LEG_BOLT_Y_INNER, side_y * P.LEG_BOLT_Y_OUTER):
        leg = leg + _tapered_peg(
            col_x_center, by, P.PILLAR_H,
            P.PEG_H, P.PEG_BASE_W, P.PEG_TOP_W,
        )

    # Tool-free Y=0 horizontal puzzle-dovetail spine joint
    neck_half = P.LEG_DOVETAIL_NECK_W / 2.0
    head_half = P.LEG_DOVETAIL_HEAD_W / 2.0
    if side_y > 0:
        dt_pts = [
            (col_x_center - neck_half, 0.2),
            (col_x_center + neck_half, 0.2),
            (col_x_center + head_half, -P.LEG_DOVETAIL_LEN),
            (col_x_center - head_half, -P.LEG_DOVETAIL_LEN),
        ]
        leg = leg + _xy_prism(0.0, P.LEG_FOOT_H, dt_pts)
    else:
        slope = (head_half - neck_half) / P.LEG_DOVETAIL_LEN
        sock_len = P.LEG_DOVETAIL_LEN + 0.40
        s_neck = neck_half + P.LEG_DOVETAIL_CLEAR
        s_head = s_neck + slope * sock_len
        ds_pts = [
            (col_x_center - s_neck, 0.5),
            (col_x_center + s_neck, 0.5),
            (col_x_center + s_head, -sock_len),
            (col_x_center - s_head, -sock_len),
        ]
        leg = leg - _xy_prism(-0.5, P.LEG_FOOT_H + 1.0, ds_pts)

    # Optional M3 tie-down bore through outer peg
    leg = leg - _bolt_hole_z(col_x_center, side_y * P.LEG_BOLT_Y_OUTER, P.PILLAR_H - 18.0, 18.0 + P.PEG_H + 1.0)

    # 3× silicone bumper recesses on underside of sled rail (outer flange avoids through-slot!)
    bx_mid = side_x * (P.OUTER_W / 2.0 + 6.5)  # ±121.5 mm beneath 3 mm ballast pocket floor
    outer_bumper_y = min(218.0, leg_half_y - 12.0)
    for by_mag in (24.0, 120.0, outer_bumper_y):
        leg = leg - (
            Pos(bx_mid, side_y * by_mag, -0.5)
            * Cylinder(
                radius=P.BUMPER_D / 2.0,
                height=P.BUMPER_DEPTH + 0.5,
                align=(Align.CENTER, Align.CENTER, Align.MIN),
            )
        )

    # Rounded pill weight-saving through-slot in sled middle span + 45° top rim chamfer
    slot_yc = side_y * 113.0
    with BuildSketch(Plane.XY.offset(-0.5)) as slot_sk:
        with Locations((col_x_center, slot_yc)):
            RectangleRounded(16.0, 96.0, 7.5)
    leg = leg - extrude(slot_sk.sketch, amount=P.LEG_FOOT_H + 1.0)
    with BuildSketch(Plane.XY.offset(P.LEG_FOOT_H - 1.5)) as slot_c0:
        with Locations((col_x_center, slot_yc)):
            RectangleRounded(16.0, 96.0, 7.5)
    with BuildSketch(Plane.XY.offset(P.LEG_FOOT_H + 0.5)) as slot_c1:
        with Locations((col_x_center, slot_yc)):
            RectangleRounded(20.0, 100.0, 9.5)
    leg = leg - loft([slot_c0.sketch, slot_c1.sketch], ruled=True)

    # Rounded pill ballast pockets on outer sled flanges (3 mm floor!) + 45° top rim chamfer
    pocket_x = side_x * (P.OUTER_W / 2.0 + 6.5)  # ±121.5 mm
    pocket_yc = side_y * 108.0
    with BuildSketch(Plane.XY.offset(3.0)) as bp_sk:
        with Locations((pocket_x, pocket_yc)):
            RectangleRounded(10.0, 96.0, 4.5)
    leg = leg - extrude(bp_sk.sketch, amount=P.LEG_FOOT_H - 2.5)
    with BuildSketch(Plane.XY.offset(P.LEG_FOOT_H - 1.0)) as bp_c0:
        with Locations((pocket_x, pocket_yc)):
            RectangleRounded(10.0, 96.0, 4.5)
    with BuildSketch(Plane.XY.offset(P.LEG_FOOT_H + 0.5)) as bp_c1:
        with Locations((pocket_x, pocket_yc)):
            RectangleRounded(13.0, 99.0, 6.0)
    leg = leg - loft([bp_c0.sketch, bp_c1.sketch], ruled=True)

    # Left legs (Tier 2 & 3 only): AC cord drop-in & tabletop exit notches w/ 45° support-free roofs
    if side_x < 0 and tier >= 2:
        leg = leg - _yz_prism(
            -132.0, 20.0,
            [
                (0.0, -0.5),
                (side_y * 4.5, -0.5),
                (side_y * 4.5, 10.5),
                (0.0, 15.0),
            ],
        )
        leg = leg - _yz_prism(
            -90.0, 6.0,
            [
                (0.0, 122.0),
                (side_y * 8.6, 122.0),
                (side_y * 8.6, 133.4),
                (0.0, 142.0),
            ],
        )

    idx = {(-1.0, -1.0): "11", (-1.0, 1.0): "12", (1.0, -1.0): "13", (1.0, 1.0): "14"}[(side_x, side_y)]
    p_tag = "p1" if side_y < 0 else "p2"
    x_tag = "left" if side_x < 0 else "right"
    leg.label = f"{idx}_leg_{p_tag}_{x_tag}"
    leg.color = Color(0.28, 0.31, 0.36)
    assert len(leg.solids()) == 1, f"{leg.label} split into {len(leg.solids())} solids!"
    return leg


def build_hub_bay():
    """Full-width wall-to-wall Power & Wiring Plenum (193.4 x 85 x 36 mm, 3 mm walls)."""
    z0 = P.DECK_BOT_TOP_Z  # 164.0
    bay = (
        Pos(0.0, 0.0, z0)
        * Box(P.PLENUM_W, P.PLENUM_D, P.PLENUM_BODY_H, align=(Align.CENTER, Align.CENTER, Align.MIN))
    )
    in_w = P.PLENUM_W - 2.0 * P.PLENUM_WALL
    in_d = P.PLENUM_D - 2.0 * P.PLENUM_WALL
    bay = bay - (
        Pos(0.0, 0.0, z0 + P.PLENUM_FLOOR_T)
        * Box(in_w, in_d, P.PLENUM_BODY_H - P.PLENUM_FLOOR_T + 1.0, align=(Align.CENTER, Align.CENTER, Align.MIN))
    )

    rib_t = 3.0
    rib_h = P.PLENUM_BODY_H - P.PLENUM_FLOOR_T - 1.0
    for sx in (-1.0, 1.0):
        rx = sx * (P.HUB_POCKET_X / 2.0 + rib_t / 2.0)  # ±39.0 mm
        bay = bay + (
            Pos(rx, 0.0, z0 + P.PLENUM_FLOOR_T)
            * Box(rib_t, in_d, rib_h, align=(Align.CENTER, Align.CENTER, Align.MIN))
        )
    bay = bay - (
        Pos(-39.0, 0.0, z0 + P.PLENUM_FLOOR_T)
        * Box(rib_t + 2.0, P.HUB_AC_CUT_Y, P.HUB_AC_CUT_Z, align=(Align.CENTER, Align.CENTER, Align.MIN))
    )
    bay = bay - (
        Pos(39.0, 0.0, z0 + P.PLENUM_FLOOR_T)
        * Box(rib_t + 2.0, P.HUB_USB_PASS_Y, P.HUB_USB_PASS_Z, align=(Align.CENTER, Align.CENTER, Align.MIN))
    )

    # Right outer wall exit window (mates wall-to-wall directly into right cheek chimney!)
    bay = bay - (
        Pos(P.PLENUM_W / 2.0 - P.PLENUM_WALL / 2.0, 0.0, z0 + P.PLENUM_FLOOR_T)
        * Box(P.PLENUM_WALL + 4.0, 2.0 * P.CABLE_TUNNEL_HALF_Y, 24.0, align=(Align.CENTER, Align.CENTER, Align.MIN))
    )

    # Left floor AC drop-through cutout directly over base_frame AC window
    bay = bay - (
        Pos(-73.0, 0.0, z0 - 1.0)
        * Box(34.0, 34.0, P.PLENUM_FLOOR_T + 2.0, align=(Align.CENTER, Align.CENTER, Align.MIN))
    )

    # Right floor Tier 3 USB-A -> ESP32-S3 drop-through (widened 14 x 16 mm at X=76!)
    bay = bay - (
        Pos(P.WIRE_CH_X, -30.0, z0 - 1.0)
        * Box(P.WIRE_CH_W, 16.0, P.PLENUM_FLOOR_T + 2.0, align=(Align.CENTER, Align.CENTER, Align.MIN))
    )

    # Center floor cooling vent slots lining up with base_frame slots
    for lx in (-22.0, -11.0, 0.0, 11.0, 22.0):
        bay = bay - (
            Pos(lx, 0.0, z0 - 1.0)
            * Box(P.VENT_SLOT_W, 48.0, P.PLENUM_FLOOR_T + 2.0, align=(Align.CENTER, Align.CENTER, Align.MIN))
        )

    # Front/rear louver slots centered on hub bay
    for sy in (-1.0, 1.0):
        wy = sy * (P.PLENUM_D / 2.0 - P.PLENUM_WALL / 2.0)
        for lx in (-20.0, -10.0, 0.0, 10.0, 20.0):
            bay = bay - (
                Pos(lx, wy, z0 + P.PLENUM_FLOOR_T + 6.0)
                * Box(P.VENT_SLOT_W, P.PLENUM_WALL + 4.0, 18.0, align=(Align.CENTER, Align.CENTER, Align.MIN))
            )

    # 4× internal corner screw bosses (10 x 10 mm -> >= 3.3 mm wall!) + 2× bottom bolts (Y=±32)
    post_w = 10.0
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            px = sx * (in_w / 2.0 - post_w / 2.0)
            py = sy * (in_d / 2.0 - post_w / 2.0)
            bay = bay + (
                Pos(px, py, z0 + P.PLENUM_FLOOR_T)
                * Box(post_w, post_w, P.PLENUM_BODY_H - P.PLENUM_FLOOR_T, align=(Align.CENTER, Align.CENTER, Align.MIN))
            )
            bay = bay - _bolt_hole_z(px, py, z0 + P.PLENUM_BODY_H - 12.0, 13.0, d=2.8)
    for hy in (-32.0, 32.0):
        bay = bay - _bolt_hole_z(0.0, hy, z0 - 1.0, P.PLENUM_FLOOR_T + 2.0)

    bay.label = "15_power_plenum"
    bay.color = Color(0.22, 0.24, 0.28)
    return bay


def build_hub_bay_cover():
    z0 = P.DECK_BOT_TOP_Z + P.PLENUM_BODY_H  # 200.0
    cover = (
        Pos(0.0, 0.0, z0)
        * Box(P.PLENUM_W, P.PLENUM_D, P.PLENUM_LID_T, align=(Align.CENTER, Align.CENTER, Align.MIN))
    )
    # v3.4: Confine top vent slots strictly over the 73x69 mm black UGREEN X767 hub footprint
    # (34 mm long vs 48 mm) so playmat light cannot shine straight up beside the brick!
    for lx in (-22.0, -11.0, 0.0, 11.0, 22.0):
        cover = cover - (
            Pos(lx, 0.0, z0 - 1.0)
            * Box(P.VENT_SLOT_W, 34.0, P.PLENUM_LID_T + 2.0, align=(Align.CENTER, Align.CENTER, Align.MIN))
        )
    in_w = P.PLENUM_W - 2.0 * P.PLENUM_WALL
    in_d = P.PLENUM_D - 2.0 * P.PLENUM_WALL
    post_w = 10.0
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            px = sx * (in_w / 2.0 - post_w / 2.0)
            py = sy * (in_d / 2.0 - post_w / 2.0)
            cover = cover - _bolt_hole_z(px, py, z0 - 1.0, P.PLENUM_LID_T + 2.0, d=P.M3_CLEAR_D)

    cover.label = "16_power_plenum_lid"
    cover.color = Color(0.27, 0.30, 0.35)
    return cover


def _console_boss_specs(side_y: float):
    """3-point triangulated faceplate screw bosses (fused cleanly to floor & side walls!)."""
    return [
        (-89.5, side_y * 231.5, 8.4, 8.0),   # front-left (fuses into X=-93.6 inner side wall)
        (89.5, side_y * 231.5, 8.4, 8.0),    # front-right (fuses into X=+93.6 inner side wall)
        (side_y * 37.5, side_y * 191.5, 8.0, 8.0),  # rear-inner (clear of PN532, MX & 66 mm card!)
    ]


def build_console_set(side_y: float):
    """Sliding-dovetail Tier 3 Duel Console engineered for exact BOM components (1 solid per part!)."""
    assert side_y in (-1.0, 1.0)
    cy = side_y * ((P.CONSOLE_Y_INNER + P.CONSOLE_Y_OUTER) / 2.0)
    y_outer = side_y * P.CONSOLE_Y_OUTER
    z_floor_top = P.CONSOLE_Z_MIN + P.CONSOLE_FLOOR_T  # 170.0 mm

    body = extrude(
        _rounded_front_rect_sketch(P.CONSOLE_W, P.CONSOLE_Y_INNER, P.CONSOLE_Y_OUTER, side_y, 6.0, P.CONSOLE_Z_MIN),
        amount=P.CONSOLE_BODY_H,
    )

    lip_cy = side_y * ((P.LIP_Y_INNER + P.LIP_Y_OUTER) / 2.0)
    body = body + (
        Pos(0.0, lip_cy, P.CONSOLE_Z_MIN)
        * Box(P.CONSOLE_W, P.LIP_Y_OUTER - P.LIP_Y_INNER, P.LIP_H, align=(Align.CENTER, Align.CENTER, Align.MIN))
    )

    # Cut sliding dovetail grooves (open inner face through backstop lip; closed stop at ±220)
    gy0, gy1 = (-P.HALF_DEPTH_Y, -P.LIP_Y_INNER + 1.0) if side_y < 0 else (P.LIP_Y_INNER - 1.0, P.HALF_DEPTH_Y)
    for dx in P.DOVETAIL_XS:
        body = body - _dovetail_prism(
            dx, gy0, gy1, P.CONSOLE_Z_MIN - 0.1,
            P.DOVETAIL_H + P.DOVETAIL_TOP_CLEAR + 0.1,
            P.DOVETAIL_BOT_W + 2.0 * P.DOVETAIL_SIDE_CLEAR,
            P.DOVETAIL_TOP_W + 2.0 * P.DOVETAIL_SIDE_CLEAR,
        )

    # Hollow 18.0 mm tall electronics cavity w/ matching r=3.5 mm rounded front corners!
    body = body - extrude(
        _rounded_front_rect_sketch(
            P.CONSOLE_W - 2.0 * P.CONSOLE_WALL,
            P.CONSOLE_Y_INNER + P.CONSOLE_WALL,
            P.CONSOLE_Y_OUTER - P.CONSOLE_WALL,
            side_y, 3.5, z_floor_top,
        ),
        amount=P.CONSOLE_BODY_H - P.CONSOLE_FLOOR_T + 1.0,
    )

    # Internal WS2812B black-PCB backing wall (2.0 mm thick, 5.8 mm air gap behind diffuser!)
    body = body + (
        Pos(0.0, side_y * P.LED_BACKWALL_Y_MAG, z_floor_top - 0.5)
        * Box(P.LED_CH_W, 2.0, 16.5, align=(Align.CENTER, Align.CENTER, Align.MIN))
    )

    # Elevated PN532 V3 NFC corner pedestals (fused to floor Z=169.5, top at Z=185.5!)
    # 6.0 x 4.0 mm centered at X=±21.0 (spans ±18.0..±24.0 -> 36.0 mm open tunnel underneath!)
    ped_h = P.PN532_SHELF_Z - (z_floor_top - 0.5)
    for sx in (-1.0, 1.0):
        for dy in (-18.5, 18.5):
            py_ped = side_y * (P.NFC_Y_MAG + dy)
            body = body + (
                Pos(sx * 21.0, py_ped, z_floor_top - 0.5)
                * Box(6.0, 4.0, ped_h, align=(Align.CENTER, Align.CENTER, Align.MIN))
            )
    # 4× outer X retaining nubs (overlap pedestals 1.0 mm vertically: Z=184.5..187.8!)
    for sx in (-1.0, 1.0):
        for dy in (-18.0, 18.0):
            body = body + (
                Pos(sx * 23.0, side_y * (P.NFC_Y_MAG + dy), P.PN532_SHELF_Z - 1.0)
                * Box(2.0, 6.0, 3.3, align=(Align.CENTER, Align.CENTER, Align.MIN))
            )
        # 2× rear Y retaining nubs (fuses 1.0 mm into rear wall ±187.0: spans ±186.0..±188.5!)
        body = body + (
            Pos(sx * 18.0, side_y * 187.25, P.PN532_SHELF_Z - 1.0)
            * Box(6.0, 2.5, 3.3, align=(Align.CENTER, Align.CENTER, Align.MIN))
        )

    # Dedicated ESP32-S3 guide ribs inside P1 console (64 x 29 x 18 mm unobstructed bay!)
    if side_y < 0:
        body = body + (
            Pos(58.0, -217.5, z_floor_top - 0.5)
            * Box(52.0, 2.0, 2.5, align=(Align.CENTER, Align.CENTER, Align.MIN))
        )
        body = body + (
            Pos(89.5, -202.0, z_floor_top - 0.5)
            * Box(2.0, 26.0, 2.5, align=(Align.CENTER, Align.CENTER, Align.MIN))
        )

    # 3-point triangulated faceplate screw bosses (fused solidly into floor Z=169.5 & side walls!)
    for bx, by, bw, bd in _console_boss_specs(side_y):
        body = body + (
            Pos(bx, by, z_floor_top - 0.5)
            * Box(bw, bd, P.CONSOLE_Z_MAX - (z_floor_top - 0.5), align=(Align.CENTER, Align.CENTER, Align.MIN))
        )
        body = body - _bolt_hole_z(bx, by, P.CONSOLE_Z_MIN + 12.0, 13.0, d=2.8)

    # Outer WS2812B opening + diffuser recess with +0.20 mm/side clearance
    wall_y = y_outer - side_y * (P.CONSOLE_WALL / 2.0)
    body = body - (
        Pos(0.0, wall_y, P.DIFFUSER_Z_CENTER)
        * Box(P.LED_CH_W, P.CONSOLE_WALL + 2.0, P.LED_CH_H, align=(Align.CENTER, Align.CENTER, Align.CENTER))
    )
    step_y = y_outer - side_y * (P.DIFFUSER_T / 2.0 - 0.1)
    body = body - (
        Pos(0.0, step_y, P.DIFFUSER_Z_CENTER)
        * Box(
            P.DIFFUSER_W + 2.0 * P.DIFFUSER_CLEAR,
            P.DIFFUSER_T + 0.2,
            P.DIFFUSER_H + 2.0 * P.DIFFUSER_CLEAR,
            align=(Align.CENTER, Align.CENTER, Align.CENTER),
        )
    )

    # Widened floor wire pass-through port at X=76, Y=±196 (14 x 16 mm passes USB-C plug!)
    body = body - (
        Pos(P.WIRE_CH_X, side_y * 196.0, P.CONSOLE_Z_MIN - 0.5)
        * Box(P.WIRE_CH_W, 16.0, P.CONSOLE_FLOOR_T + 1.5, align=(Align.CENTER, Align.CENTER, Align.MIN))
    )

    # Optional M3 side lock screw hole (clears cheek at ±97)
    for sx in (-1.0, 1.0):
        bx_min = -P.CONSOLE_W / 2.0 - 1.0 if sx < 0 else P.CONSOLE_W / 2.0 - P.CONSOLE_WALL - 1.0
        for bz in P.CONSOLE_BOLT_ZS:
            body = body - _bolt_hole_x(bx_min, side_y * P.CONSOLE_BOLT_Y_MAG, bz, P.CONSOLE_WALL + 2.0)

    # Faceplate (1.5 mm exact Outemu MX snap-in thickness, r=6.0 front corners, 0.7 mm comfort bevel!)
    fp_bev = 0.7
    plate = extrude(
        _rounded_front_rect_sketch(P.CONSOLE_W, P.CONSOLE_Y_INNER, P.CONSOLE_Y_OUTER, side_y, 6.0, P.CONSOLE_Z_MAX),
        amount=P.FACEPLATE_T - fp_bev,
    )
    plate = plate + loft([
        _rounded_front_rect_sketch(P.CONSOLE_W, P.CONSOLE_Y_INNER, P.CONSOLE_Y_OUTER, side_y, 6.0, P.CONSOLE_Z_MAX + P.FACEPLATE_T - fp_bev),
        _rounded_front_rect_sketch(
            P.CONSOLE_W - 2.0 * fp_bev, P.CONSOLE_Y_INNER, P.CONSOLE_Y_OUTER - fp_bev, side_y, 5.3, P.CONSOLE_Z_MAX + P.FACEPLATE_T
        ),
    ], ruled=True)
    mx_xs = P.P1_MX_X if side_y < 0 else tuple(-x for x in P.P1_MX_X)
    ec_x = P.P1_EC11_X if side_y < 0 else -P.P1_EC11_X
    mx_y = side_y * P.MX_Y_MAG
    ec_y = side_y * P.EC11_Y_MAG
    nfc_y = side_y * P.NFC_Y_MAG

    for mx in mx_xs:
        plate = plate - (
            Pos(mx, mx_y, P.CONSOLE_Z_MAX - 1.0)
            * Box(P.MX_CUTOUT, P.MX_CUTOUT, P.FACEPLATE_T + 2.0, align=(Align.CENTER, Align.CENTER, Align.MIN))
        )
    plate = plate - _bolt_hole_z(ec_x, ec_y, P.CONSOLE_Z_MAX - 1.0, P.FACEPLATE_T + 2.0, d=P.EC11_HOLE_D)

    # EC11 square-body anti-rotation rails on faceplate underside (12.5 mm span, Z=184.5..188.0)
    rail_offset = P.EC11_BODY_SPAN / 2.0 + 0.8
    for sx in (-1.0, 1.0):
        plate = plate + (
            Pos(ec_x + sx * rail_offset, ec_y, P.CONSOLE_Z_MAX - 3.5)
            * Box(1.6, 12.0, 3.6, align=(Align.CENTER, Align.CENTER, Align.MIN))
        )

    # 3× matching M3 clearance holes for faceplate mounting screws
    for bx, by, _, _ in _console_boss_specs(side_y):
        plate = plate - _bolt_hole_z(bx, by, P.CONSOLE_Z_MAX - 1.0, P.FACEPLATE_T + 2.0, d=P.M3_CLEAR_D)

    # Subtle 0.40 mm debossed center NFC tap ring (prints 100% face-down on textured PEI!)
    ring = (
        Pos(0.0, nfc_y, P.CONSOLE_Z_MAX + P.FACEPLATE_T - 0.40)
        * (
            Cylinder(radius=18.0, height=0.6, align=(Align.CENTER, Align.CENTER, Align.MIN))
            - Cylinder(radius=16.0, height=1.2, align=(Align.CENTER, Align.CENTER, Align.MIN))
        )
    )
    plate = plate - ring

    # Flush Matte White PLA diffuser resting against back shoulder (Y=±238.8)
    diff_y = y_outer - side_y * (P.DIFFUSER_T / 2.0)
    diff = (
        Pos(0.0, diff_y, P.DIFFUSER_Z_CENTER)
        * Box(P.DIFFUSER_W, P.DIFFUSER_T, P.DIFFUSER_H, align=(Align.CENTER, Align.CENTER, Align.CENTER))
    )

    if side_y < 0:
        body.label = "17_console_p1_body"
        plate.label = "18_console_p1_faceplate"
        diff.label = "19_led_diffuser_p1"
        body.color = Color(0.20, 0.23, 0.28)
        plate.color = Color(0.30, 0.34, 0.40)
    else:
        body.label = "20_console_p2_body"
        plate.label = "21_console_p2_faceplate"
        diff.label = "22_led_diffuser_p2"
        body.color = Color(0.24, 0.22, 0.20)
        plate.color = Color(0.36, 0.33, 0.29)
    diff.color = Color(0.95, 0.96, 0.98)

    assert len(body.solids()) == 1, f"{body.label} split into {len(body.solids())} solids!"
    assert len(plate.solids()) == 1, f"{plate.label} split into {len(plate.solids())} solids!"
    assert len(diff.solids()) == 1, f"{diff.label} split into {len(diff.solids())} solids!"
    return body, plate, diff


def _assert_bambu_a1_fit(solid, label: str):
    bb = solid.bounding_box()
    dims = sorted([bb.size.X, bb.size.Y, bb.size.Z])
    assert dims[0] <= P.BED_LIMIT_MM and dims[1] <= P.BED_LIMIT_MM and dims[2] <= P.BED_LIMIT_MM, (
        f"{label} exceeds Bambu A1 bed limit ({P.BED_LIMIT_MM} mm): {dims}"
    )


def _check_bom_control_clearances(con_p1_b, con_p1_f):
    """Programmatic zero-collision checks for exact BOM Tier 3 hardware inside P1 console."""
    z_floor = P.CONSOLE_Z_MIN + P.CONSOLE_FLOOR_T
    esp = Pos(56.0, -202.0, z_floor + 2.2) * Box(
        62.7, 28.0, 13.0, align=(Align.CENTER, Align.CENTER, Align.MIN)
    )
    pn532 = Pos(0.0, -P.NFC_Y_MAG, P.PN532_SHELF_Z) * Box(
        42.7, 40.4, 1.6, align=(Align.CENTER, Align.CENTER, Align.MIN)
    )
    ec_body = Pos(P.P1_EC11_X, -P.EC11_Y_MAG, P.CONSOLE_Z_MAX - 6.6) * Box(
        12.0, 12.0, 6.5, align=(Align.CENTER, Align.CENTER, Align.MIN)
    )
    mx_bodies = [
        Pos(mx, -P.MX_Y_MAG, P.CONSOLE_Z_MAX - 8.6) * Box(
            14.0, 14.0, 8.5, align=(Align.CENTER, Align.CENTER, Align.MIN)
        )
        for mx in P.P1_MX_X
    ]
    cap_inner_right = max(P.P1_MX_X) + P.KEYCAP_BASE / 2.0
    knob_left = P.P1_EC11_X - 8.0
    card_half_w = 33.0
    assert cap_inner_right < -card_half_w, f"MX keycap intrudes on 66 mm card zone: {cap_inner_right}"
    assert knob_left > card_half_w, f"EC11 knob intrudes on 66 mm card zone: {knob_left}"
    assert (P.P1_MX_X[1] - P.P1_MX_X[0]) - P.KEYCAP_BASE >= 2.5, "Keycap finger gap < 2.5 mm"
    assert (P.CONSOLE_Z_MAX - P.FACEPLATE_T) > z_floor + 10.0, "Insufficient switch pin height"

    checks = [
        ("esp32_vs_body", esp, con_p1_b),
        ("esp32_vs_plate", esp, con_p1_f),
        ("pn532_vs_body", pn532, con_p1_b),
        ("pn532_vs_plate", pn532, con_p1_f),
        ("ec11_vs_body", ec_body, con_p1_b),
        ("ec11_vs_plate", ec_body, con_p1_f),
        ("esp32_vs_ec11", esp, ec_body),
        ("esp32_vs_pn532", esp, pn532),
    ]
    for i, mb in enumerate(mx_bodies):
        checks.append((f"mx{i}_vs_body", mb, con_p1_b))
        checks.append((f"mx{i}_vs_plate", mb, con_p1_f))

    max_ov = {}
    for name, a, b in checks:
        inter = a & b
        vol = float(inter.volume) if hasattr(inter, "volume") and inter.volume else 0.0
        max_ov[name] = round(vol, 3)
        assert vol < 0.5, f"BOM hardware interference in {name}: {vol:.3f} mm^3"
    return {
        "card_clearance_left_mm": round(-card_half_w - cap_inner_right, 1),
        "card_clearance_right_mm": round(knob_left - card_half_w, 1),
        "keycap_gap_mm": round((P.P1_MX_X[1] - P.P1_MX_X[0]) - P.KEYCAP_BASE, 1),
        "max_overlap_mm3": max(max_ov.values()),
    }


def _check_static_stability(assembly_solids, include_hub: bool = True, leg_half_y: float = P.LEG_HALF_Y):
    """Worst-case single-phone (P1 only, 260 g) static tipping angle verification."""
    total_m = 0.0
    printed_vol_cm3 = 0.0
    mx = my = mz = 0.0
    for s in assembly_solids:
        vol_cm3 = s.volume / 1000.0
        if s.label.startswith("ref_glass_"):
            dens = P.GLASS_DENSITY_G_CM3
        else:
            dens = P.PLA_EFF_DENSITY_G_CM3
            printed_vol_cm3 += vol_cm3
        m = vol_cm3 * dens
        com = s.center()
        total_m += m
        mx += m * com.X
        my += m * com.Y
        mz += m * com.Z

    if include_hub:
        total_m += P.HUB_MASS_G
        mz += P.HUB_MASS_G * (P.DECK_BOT_TOP_Z + P.HUB_TOTAL_H / 2.0)

    phone_z = P.DECK_TOP_TOP_Z - P.PHONE_TRAY_DEPTH + 4.0
    total_m += P.PHONE_WORST_CASE_G
    my += P.PHONE_WORST_CASE_G * (-P.PHONE_CENTER_Y)
    mz += P.PHONE_WORST_CASE_G * phone_z

    xcg, ycg, zcg = mx / total_m, my / total_m, mz / total_m
    fb_edge_y = leg_half_y
    lr_edge = P.OUTER_W / 2.0 + P.LEG_OUTWARD_EXTRA

    tilt_fb = math.degrees(math.atan((fb_edge_y - abs(ycg)) / zcg))
    tilt_left = math.degrees(math.atan((xcg + lr_edge) / zcg))
    tilt_right = math.degrees(math.atan((lr_edge - xcg) / zcg))
    tilt_lr = min(tilt_left, tilt_right)

    assert tilt_fb >= P.MIN_FB_TILT_DEG, (
        f"Front/back tipping angle too low ({tilt_fb:.1f}° < {P.MIN_FB_TILT_DEG:.1f}°); CG=({xcg:.1f},{ycg:.1f},{zcg:.1f})"
    )
    assert tilt_lr >= P.MIN_LR_TILT_DEG, (
        f"Left/right tipping angle too low ({tilt_lr:.1f}° < {P.MIN_LR_TILT_DEG:.1f}°); CG=({xcg:.1f},{ycg:.1f},{zcg:.1f})"
    )
    est_pla_kg = round((printed_vol_cm3 * P.PLA_EFF_DENSITY_G_CM3) / 1000.0, 2)
    pct_reduction = round((1.0 - printed_vol_cm3 / V23_TOTAL_VOLUME_CM3) * 100.0, 1)
    return {
        "solids": len(assembly_solids),
        "printable_parts": sum(1 for s in assembly_solids if not s.label.startswith("ref_")),
        "printed_cad_vol_cm3": round(printed_vol_cm3, 1),
        "est_pla_kg": est_pla_kg,
        "vs_v23_reduction_pct": pct_reduction,
        "total_mass_g": round(total_m, 1),
        "cg_mm": [round(xcg, 1), round(ycg, 1), round(zcg, 1)],
        "fb_tilt_deg": round(tilt_fb, 1),
        "left_tilt_deg": round(tilt_left, 1),
        "right_tilt_deg": round(tilt_right, 1),
    }


def build_tier_solids(tier: int = 3):
    """Builds exact solid list for Tier 1 (17), Tier 2 (19), or Tier 3 (23)."""
    assert tier in (1, 2, 3)
    inc_elec = (tier >= 2)
    c_p1_l = build_cheek(-1.0, -1.0, include_chimney=inc_elec)
    c_p1_r = build_cheek(1.0, -1.0, include_chimney=inc_elec)
    c_p2_l = build_cheek(-1.0, 1.0, include_chimney=inc_elec)
    c_p2_r = build_cheek(1.0, 1.0, include_chimney=inc_elec)
    top_p1 = build_top_deck(-1.0, include_layin_channel=inc_elec)
    top_p2 = build_top_deck(1.0, include_layin_channel=inc_elec)
    base_p1 = build_base_frame(-1.0, tier=tier)
    base_p2 = build_base_frame(1.0, tier=tier)
    divider = build_center_blackout_divider(tier=tier)
    visor_p1 = build_glare_visor(-1.0)
    visor_p2 = build_glare_visor(1.0)
    baffle_p1 = build_lower_glare_baffle(-1.0)
    baffle_p2 = build_lower_glare_baffle(1.0)
    leg_p1_l = build_arch_leg(-1.0, -1.0, tier=tier)
    leg_p2_l = build_arch_leg(-1.0, 1.0, tier=tier)
    leg_p1_r = build_arch_leg(1.0, -1.0, tier=tier)
    leg_p2_r = build_arch_leg(1.0, 1.0, tier=tier)
    glass_p1 = build_ref_glass_pane(-1.0)
    glass_p2 = build_ref_glass_pane(1.0)

    solids = [
        c_p1_l, c_p1_r, c_p2_l, c_p2_r,
        top_p1, top_p2,
        base_p1, base_p2,
        divider, visor_p1, visor_p2, baffle_p1, baffle_p2,
        leg_p1_l, leg_p2_l, leg_p1_r, leg_p2_r,
    ]
    if tier >= 2:
        solids.extend([build_hub_bay(), build_hub_bay_cover()])
    if tier == 3:
        con_p1_b, con_p1_f, diff_p1 = build_console_set(-1.0)
        con_p2_b, con_p2_f, diff_p2 = build_console_set(1.0)
        solids.extend([con_p1_b, con_p1_f, diff_p1, con_p2_b, con_p2_f, diff_p2])
    else:
        solids.extend([
            build_tier1_card_ledge(-1.0, label="23_tier1_card_ledge_p1"),
            build_tier1_card_ledge(1.0, label="23_tier1_card_ledge_p2"),
        ])
    solids.extend([glass_p1, glass_p2])
    return solids


def build_aframe_assembly_solids():
    """Default assembly used by optical_raytrace.py (Tier 3 full duel bridge)."""
    return build_tier_solids(tier=3)


def _export_tier_pack(tier: int, solids, extra_printables=None, mirror_root: bool = False):
    tier_dir = os.path.join(EXPORTS_DIR, f"tier{tier}")
    os.makedirs(tier_dir, exist_ok=True)

    exported_base = set()
    for s in solids:
        if s.label.startswith("ref_") or s.label.startswith("30_side_fp_"):
            continue
        out_name = (
            "23_tier1_card_ledge" if s.label.startswith("23_tier1_card_ledge")
            else "27_glare_visor" if s.label.startswith("27_glare_visor")
            else "28_lower_glare_baffle" if s.label.startswith("28_lower_glare_baffle")
            else s.label
        )
        if out_name in exported_base:
            continue
        exported_base.add(out_name)
        _assert_bambu_a1_fit(s, out_name)
        export_step(s, os.path.join(tier_dir, f"{out_name}.step"))
        export_stl(s, os.path.join(tier_dir, f"{out_name}.stl"))
        if mirror_root:
            export_step(s, os.path.join(EXPORTS_DIR, f"{out_name}.step"))
            export_stl(s, os.path.join(EXPORTS_DIR, f"{out_name}.stl"))

    for s in (extra_printables or []):
        _assert_bambu_a1_fit(s, s.label)
        export_step(s, os.path.join(tier_dir, f"{s.label}.step"))
        export_stl(s, os.path.join(tier_dir, f"{s.label}.stl"))
        if mirror_root:
            export_step(s, os.path.join(EXPORTS_DIR, f"{s.label}.step"))
            export_stl(s, os.path.join(EXPORTS_DIR, f"{s.label}.stl"))

    comp = Compound(label=f"TCGField_Tier{tier}_AFrame_v3", children=solids)
    export_step(comp, os.path.join(EXPORTS_DIR, f"tcgfield_tier{tier}_assembly.step"))
    return comp


def build_and_export_all():
    os.makedirs(EXPORTS_DIR, exist_ok=True)
    for d in (EXPORTS_DIR, os.path.join(EXPORTS_DIR, "tier1"), os.path.join(EXPORTS_DIR, "tier2"), os.path.join(EXPORTS_DIR, "tier3")):
        if not os.path.isdir(d):
            continue
        for fname in os.listdir(d):
            if (
                fname.startswith(("15_hub_bay_", "16_hub_bay_", "30_side_faceplate_cyber_armor"))
                or fname in ("24_mx_keycap.step", "24_mx_keycap.stl")
            ):
                try:
                    os.remove(os.path.join(d, fname))
                except OSError:
                    pass

    t1_solids = build_tier_solids(tier=1)
    t2_solids = build_tier_solids(tier=2)
    t3_solids = build_tier_solids(tier=3)

    t1_audit = _check_static_stability(t1_solids, include_hub=False, leg_half_y=P.LEG_HALF_Y_T1)
    t2_audit = _check_static_stability(t2_solids, include_hub=True, leg_half_y=P.LEG_HALF_Y)
    t3_audit = _check_static_stability(t3_solids, include_hub=True, leg_half_y=P.LEG_HALF_Y)
    print(f"TIER1_AUDIT={t1_audit}")
    print(f"TIER2_AUDIT={t2_audit}")
    print(f"TIER3_AUDIT={t3_audit}")

    con_p1_b = next(s for s in t3_solids if s.label == "17_console_p1_body")
    con_p1_f = next(s for s in t3_solids if s.label == "18_console_p1_faceplate")
    bom_audit = _check_bom_control_clearances(con_p1_b, con_p1_f)
    print(f"BOM_CONTROL_AUDIT={bom_audit}")

    keycaps = build_all_keycaps()
    side_fps = build_all_side_faceplates()
    bezels = build_all_phone_bezels()
    ledge_ref = build_tier1_card_ledge(-1.0, label="23_tier1_card_ledge")

    _export_tier_pack(1, t1_solids, extra_printables=bezels + side_fps, mirror_root=False)
    _export_tier_pack(2, t2_solids, extra_printables=bezels + side_fps, mirror_root=False)
    t3_comp = _export_tier_pack(3, t3_solids, extra_printables=[ledge_ref] + keycaps + bezels + side_fps, mirror_root=True)
    export_step(t3_comp, os.path.join(EXPORTS_DIR, "tcgfield_full_assembly.step"))
    return t3_comp


part = build_and_export_all()
