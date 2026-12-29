"""Exact 3D optical ray-trace & populated Tier 3 hardware visualization for TCGField v3.0.

Overlays onto the 23-solid A-Frame assembly:
  - Both top screen-DOWN phones (ref_phone_p1 cyan, ref_phone_p2 amber)
  - Seated adult eye markers at Y = ±620 mm, Z = 430 mm
  - Exact law-of-reflection ray cones (Eye -> Glass -> Phone) inside the 158 x 60 mm window
  - Exact mirror-reflected floating virtual hologram planes (150 x 56 mm)
  - Populated Tier 3 Duel Consoles: 4x sculpted MX keycaps (Action + Phase),
    2x EC11 knurled knobs (Ø15.5 x 15 mm), ESP32-S3 + PN532 V3 reference slabs inside P1,
    plus internal hidden USB-C, USB-A->ESP32-S3, and AC power cable paths.
"""

import math
from build123d import (
    Align,
    Axis,
    Box,
    Color,
    Compound,
    Cylinder,
    Pos,
    Rot,
    Sphere,
    Vector,
)

import params as P
from duel_bridge import build_aframe_assembly_solids
from mx_keycap import build_mx_keycap


def _ray_cylinder(p0: Vector, p1: Vector, radius: float, label: str, color: Color):
    vec = p1 - p0
    length = vec.length
    assert length > 0.1, f"Degenerate ray {label}"
    direction = vec.normalized()
    z_axis = Vector(0, 0, 1)
    dot = max(-1.0, min(1.0, z_axis.dot(direction)))
    cyl = Cylinder(radius=radius, height=length, align=(Align.CENTER, Align.CENTER, Align.MIN))
    if abs(dot + 1.0) < 1e-6:
        cyl = Rot(180.0, 0.0, 0.0) * cyl
    elif abs(dot - 1.0) > 1e-6:
        rot_axis = z_axis.cross(direction).normalized()
        angle_deg = math.degrees(math.acos(dot))
        cyl = cyl.rotate(Axis((0, 0, 0), tuple(rot_axis)), angle_deg)
    cyl = Pos(p0.X, p0.Y, p0.Z) * cyl
    cyl.label = label
    cyl.color = color
    return cyl


def build_optical_raytrace():
    solids = build_aframe_assembly_solids()
    extras = []

    screen_z = P.DECK_TOP_TOP_Z - P.PHONE_TRAY_DEPTH + P.BEZEL_T  # 372.3 mm (seated on 1.8 mm v3.4 bezel)
    visor_z_limit = P.DECK_TOP_Z - P.VISOR_DROP_Z     # 352.0 mm (v3.4 trimmed 14 mm visor)
    baffle_z_limit = P.BAFFLE_Z_MAX                   # 226.0 mm (v3.4 slide-in lower glare baffle)
    console_z_limit = P.CONSOLE_Z_MAX + P.FACEPLATE_T + 15.0  # 204.5 mm (clears top of Ø15.5 EC11 knob!)

    for side in (-1.0, 1.0):
        is_p1 = side < 0
        tag = "p1" if is_p1 else "p2"
        col_main = Color(0.05, 0.90, 1.0, 0.95) if is_p1 else Color(1.0, 0.66, 0.08, 0.95)
        col_virt = Color(0.15, 0.85, 0.95, 0.35) if is_p1 else Color(0.98, 0.68, 0.15, 0.35)
        col_holo = Color(0.08, 0.92, 1.0, 0.45) if is_p1 else Color(1.0, 0.66, 0.10, 0.45)

        # Reference phone slab seated screen-DOWN inside top cradle tray
        phone = (
            Pos(0.0, side * P.PHONE_CENTER_Y, screen_z)
            * Box(
                P.TOP_APERTURE_W,
                P.TOP_APERTURE_H,
                8.0,
                align=(Align.CENTER, Align.CENTER, Align.MIN),
            )
        )
        phone.label = f"ref_phone_{tag}"
        phone.color = col_main
        extras.append(phone)

        # Seated adult eye marker
        eye = Vector(0.0, side * P.EYE_DIST_Y, P.EYE_HEIGHT_Z)
        eye_ball = Pos(eye.X, eye.Y, eye.Z) * Sphere(radius=9.0)
        eye_ball.label = f"ref_eye_{tag}"
        eye_ball.color = col_main
        extras.append(eye_ball)

        # 45° mirror plane passing through P0 with outward player-facing normal n
        p0 = Vector(0.0, side * P.GLASS_CENTER_Y_MAG, P.GLASS_CENTER_Z)
        n = Vector(0.0, side / P.SQRT2, 1.0 / P.SQRT2)

        # Virtual hologram plane: exact mirror image of the 150 x 56 mm active screen area
        p_center = Vector(0.0, side * P.PHONE_CENTER_Y, screen_z)
        d_c = (p_center - p0).dot(n)
        virt_center = p_center - n * (2.0 * d_c)
        holo = (
            Pos(virt_center.X, virt_center.Y, virt_center.Z)
            * Box(150.0, 2.0, 56.0, align=(Align.CENTER, Align.CENTER, Align.CENTER))
        )
        holo.label = f"ref_virtual_hologram_{tag}"
        holo.color = col_holo
        extras.append(holo)

        # Trace 3 rays covering full 60 mm aperture (±28.0 mm inside ±30.0 mm window)
        for rname, dy_local in (("bot", 28.0), ("ctr", 0.0), ("top", -28.0)):
            p_phone = Vector(0.0, side * (P.PHONE_CENTER_Y + dy_local), screen_z)
            d_p = (p_phone - p0).dot(n)
            p_virt = p_phone - n * (2.0 * d_p)

            ray_dir = p_virt - eye
            u_hit = (p0 - eye).dot(n) / ray_dir.dot(n)
            p_hit = eye + ray_dir * u_hit

            y_abs = abs(p_hit.Y)
            assert P.GLASS_PEAK_Y_MAG <= y_abs <= P.GLASS_BOT_Y_MAG, (
                f"{tag}_{rname} ray missed glass pane Y={p_hit.Y:.2f}"
            )
            assert P.GLASS_BOT_Z <= p_hit.Z <= P.GLASS_TOP_Z, (
                f"{tag}_{rname} ray missed glass pane Z={p_hit.Z:.2f}"
            )

            u_visor = (side * P.HALF_DEPTH_Y - eye.Y) / ray_dir.Y
            z_at_visor = (eye + ray_dir * u_visor).Z
            assert z_at_visor < visor_z_limit, (
                f"{tag}_{rname} clipped visor lip: Z={z_at_visor:.1f} >= {visor_z_limit:.1f}"
            )
            u_baffle = (side * P.BAFFLE_Y_MAG - eye.Y) / ray_dir.Y
            z_at_baffle = (eye + ray_dir * u_baffle).Z
            assert z_at_baffle > baffle_z_limit, (
                f"{tag}_{rname} clipped lower glare baffle: Z={z_at_baffle:.1f} <= {baffle_z_limit:.1f}"
            )
            u_con = (side * P.CONSOLE_Y_OUTER - eye.Y) / ray_dir.Y
            z_at_con = (eye + ray_dir * u_con).Z
            assert z_at_con > console_z_limit, (
                f"{tag}_{rname} clipped console/knob: Z={z_at_con:.1f} <= {console_z_limit:.1f}"
            )

            extras.append(_ray_cylinder(eye, p_hit, 1.3, f"ray_{tag}_{rname}_eye_to_glass", col_main))
            extras.append(_ray_cylinder(p_hit, p_phone, 1.3, f"ray_{tag}_{rname}_glass_to_phone", col_main))
            extras.append(_ray_cylinder(p_hit, p_virt, 0.7, f"ray_{tag}_{rname}_virtual", col_virt))

        # Populated Tier 3 controls: 2x sculpted keycaps + 1x EC11 knurled knob
        mx_xs = P.P1_MX_X if is_p1 else tuple(-x for x in P.P1_MX_X)
        ec_x = P.P1_EC11_X if is_p1 else -P.P1_EC11_X
        cap_z_top = P.CONSOLE_Z_MAX + P.FACEPLATE_T + 5.0 + P.KEYCAP_H
        for idx, (mx, var) in enumerate(zip(mx_xs, ("action", "phase"))):
            cap = Pos(mx, side * P.MX_Y_MAG, cap_z_top) * Rot(180.0, 0.0, 0.0) * build_mx_keycap(var)
            cap.label = f"ref_keycap_{tag}_{var}_{idx}"
            cap.color = Color(0.16, 0.68, 0.92) if (is_p1 and var == "action") else (
                Color(0.96, 0.56, 0.16) if (not is_p1 and var == "action") else Color(0.32, 0.35, 0.40)
            )
            extras.append(cap)

        knob = Pos(ec_x, side * P.EC11_Y_MAG, P.CONSOLE_Z_MAX + P.FACEPLATE_T + 2.0) * Cylinder(
            radius=7.75, height=15.0, align=(Align.CENTER, Align.CENTER, Align.MIN)
        )
        knob.label = f"ref_ec11_knob_{tag}"
        knob.color = Color(0.55, 0.58, 0.62)
        extras.append(knob)

    # Reference ESP32-S3 + PN532 V3 inside P1 console
    z_floor = P.CONSOLE_Z_MIN + P.CONSOLE_FLOOR_T
    esp = Pos(56.0, -202.0, z_floor + 2.2) * Box(
        62.7, 28.0, 12.0, align=(Align.CENTER, Align.CENTER, Align.MIN)
    )
    esp.label = "ref_esp32_s3_p1"
    esp.color = Color(0.12, 0.48, 0.32, 0.90)
    extras.append(esp)

    pn532 = Pos(0.0, -P.NFC_Y_MAG, P.PN532_SHELF_Z) * Box(
        42.7, 40.4, 1.6, align=(Align.CENTER, Align.CENTER, Align.MIN)
    )
    pn532.label = "ref_pn532_p1"
    pn532.color = Color(0.68, 0.16, 0.16, 0.90)
    extras.append(pn532)

    # Reference internal hidden charging cables (center plenum -> right cheek chimney -> top deck -> phones)
    col_usb = Color(0.18, 0.88, 0.45, 0.90)
    col_ac = Color(0.45, 0.48, 0.52, 0.90)
    for side, tag in ((-1.0, "p1"), (1.0, "p2")):
        y_sp = side * 6.0
        pts = [
            Vector(37.5, y_sp, 180.0),
            Vector(108.0, y_sp, 180.0),
            Vector(108.0, y_sp, 370.5),
            Vector(108.0, side * P.PHONE_CENTER_Y, 370.5),
            Vector(P.PHONE_TRAY_W / 2.0, side * P.PHONE_CENTER_Y, 372.5),
        ]
        for i in range(len(pts) - 1):
            extras.append(_ray_cylinder(pts[i], pts[i + 1], 1.6, f"ref_cable_usbc_{tag}_{i}", col_usb))

    # Tier 3 USB-A -> ESP32-S3 route under PN532 tunnel through X=76 wire channel
    t3_pts = [
        Vector(37.5, -24.0, 178.0),
        Vector(P.WIRE_CH_X, -30.0, 178.0),
        Vector(P.WIRE_CH_X, -30.0, 157.0),
        Vector(P.WIRE_CH_X, -196.0, 157.0),
        Vector(P.WIRE_CH_X, -196.0, 175.0),
        Vector(24.0, -202.0, 178.0),
    ]
    for i in range(len(t3_pts) - 1):
        extras.append(_ray_cylinder(t3_pts[i], t3_pts[i + 1], 1.8, f"ref_cable_tier3_{i}", Color(0.30, 0.95, 0.55, 0.90)))

    # Reference AC power cord (hub -X inlet -> plenum left chamber -> hollow left leg -> tabletop)
    ac_pts = [
        Vector(-37.5, 0.0, 180.0),
        Vector(-73.0, 0.0, 180.0),
        Vector(-73.0, 0.0, 134.0),
        Vector(-100.0, 0.0, 134.0),
        Vector(-100.0, 0.0, 5.0),
        Vector(-142.0, 0.0, 5.0),
    ]
    for i in range(len(ac_pts) - 1):
        extras.append(_ray_cylinder(ac_pts[i], ac_pts[i + 1], 2.2, f"ref_cable_ac_{i}", col_ac))

    return Compound(label="TCGField_AFrame_Optical_Raytrace_v3", children=solids + extras)


part = build_optical_raytrace()
