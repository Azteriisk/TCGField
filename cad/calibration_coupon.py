"""15-minute tolerance calibration coupon for TCGField v3.0.

Tests all critical FDM fits before committing to the full frame:
  1. Two 45° glass groove slots (2.45 mm nominal and 2.60 mm relaxed)
  2. Two captive M3 hex-nut pockets (5.70 mm AF, 3.0 mm deep) + 3.4 mm holes
  3. One 14.0 x 14.0 mm MX switch snap-fit cutout in a 1.5 mm deck (pin relief below)
  4. One Ø7.2 mm EC11 rotary encoder panel hole in a 2.0 mm deck + 12.5 mm underside
     square-body anti-rotation guide rails

Print flat on bed with default 0.20 mm layers, 3 walls, no supports.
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
    RegularPolygon,
    Rot,
    extrude,
)

import params as P


def build_calibration_coupon():
    coupon_x = 104.0
    coupon_y = 46.0
    coupon_z = 14.0

    # Base coupon block resting cleanly on Z = 0
    coupon = Box(
        coupon_x,
        coupon_y,
        coupon_z,
        align=(Align.CENTER, Align.CENTER, Align.MIN),
    )

    # 1. Two 45° glass groove test slots (2.45 mm nominal & 2.60 mm relaxed)
    slot_len = 16.0
    for sx, sw in [(-38.0, P.GROOVE_W), (-22.0, P.GROOVE_W_RELAXED)]:
        cutter = (
            Pos(sx, 0.0, coupon_z - 2.0)
            * Rot(45.0, 0.0, 0.0)
            * Box(
                10.0,
                slot_len,
                sw,
                align=(Align.CENTER, Align.CENTER, Align.CENTER),
            )
        )
        keep_mask = Pos(sx, 0.0, 2.0) * Box(
            12.0, coupon_y + 4.0, coupon_z + 10.0,
            align=(Align.CENTER, Align.CENTER, Align.MIN),
        )
        coupon = coupon - (cutter & keep_mask)

    # 2. Two captive M3 hex-nut pockets (top face) + through clearance
    for hy in (-11.0, 11.0):
        coupon = coupon - (
            Pos(-4.0, hy, -1.0)
            * Cylinder(
                radius=P.M3_CLEAR_D / 2.0,
                height=coupon_z + 2.0,
                align=(Align.CENTER, Align.CENTER, Align.MIN),
            )
        )
        with BuildSketch(Plane.XY.offset(coupon_z - P.M3_HEX_DEPTH)) as hex_sk:
            with Locations((-4.0, hy)):
                RegularPolygon(
                    radius=P.M3_HEX_AF / 2.0,
                    side_count=6,
                    major_radius=False,
                )
        coupon = coupon - extrude(hex_sk.sketch, amount=P.M3_HEX_DEPTH + 1.0)

    # 3. MX Switch Snap-Fit Cutout (14.0 x 14.0 mm in 1.5 mm plate)
    mx_x, mx_y = 18.0, 0.0
    cavity_h = coupon_z - P.FACEPLATE_T
    coupon = coupon - (
        Pos(mx_x, mx_y, -1.0)
        * Box(
            20.0,
            20.0,
            cavity_h + 1.0,
            align=(Align.CENTER, Align.CENTER, Align.MIN),
        )
    )
    coupon = coupon - (
        Pos(mx_x, mx_y, cavity_h - 1.0)
        * Box(
            P.MX_CUTOUT,
            P.MX_CUTOUT,
            P.FACEPLATE_T + 2.0,
            align=(Align.CENTER, Align.CENTER, Align.MIN),
        )
    )

    # 4. EC11 Rotary Encoder Panel Hole (Ø7.2 mm in 2.0 mm plate) + underside anti-rotation rails
    ec_x, ec_y = 40.0, 0.0
    ec_plate_t = 2.0
    ec_cavity_h = coupon_z - ec_plate_t
    coupon = coupon - (
        Pos(ec_x, ec_y, -1.0)
        * Box(
            18.0,
            18.0,
            ec_cavity_h + 1.0,
            align=(Align.CENTER, Align.CENTER, Align.MIN),
        )
    )
    coupon = coupon - (
        Pos(ec_x, ec_y, ec_cavity_h - 1.0)
        * Cylinder(
            radius=P.EC11_HOLE_D / 2.0,
            height=ec_plate_t + 2.0,
            align=(Align.CENTER, Align.CENTER, Align.MIN),
        )
    )
    rail_offset = P.EC11_BODY_SPAN / 2.0 + 0.8
    for sx in (-1.0, 1.0):
        coupon = coupon + (
            Pos(ec_x + sx * rail_offset, ec_y, ec_cavity_h - 3.5)
            * Box(1.6, 12.0, 3.6, align=(Align.CENTER, Align.CENTER, Align.MIN))
        )

    # v3.4: Export natively face-down (rotX180, Z = 0..14 mm) so the MX/EC11 faceplate
    # deck sits flat on the build plate and underside EC11 rails print upward with zero
    # floating islands on any slicer without manual flipping.
    coupon = Pos(0.0, 0.0, coupon_z) * Rot(180.0, 0.0, 0.0) * coupon
    coupon.label = "01_calibration_coupon"
    coupon.color = Color(0.28, 0.31, 0.36)
    return coupon


part = build_calibration_coupon()

if __name__ == "__main__":
    import os
    from build123d import export_step, export_stl

    out_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "exports")
    os.makedirs(out_dir, exist_ok=True)
    export_step(part, os.path.join(out_dir, "01_calibration_coupon.step"))
    export_stl(part, os.path.join(out_dir, "01_calibration_coupon.stl"))
    bb = part.bounding_box()
    print(f"Exported 01_calibration_coupon (face-down): {bb.size.X:.1f} x {bb.size.Y:.1f} x {bb.size.Z:.1f} mm, Z=[{bb.min.Z:.2f}, {bb.max.Z:.2f}]")
