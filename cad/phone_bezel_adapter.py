"""Drop-in matte-black Phone Light-Seal Bezel Adapters for TCGField v3.4.

Seals the side gaps left when placing a compact 6.1"-6.3" phone (e.g. iPhone 15/16 Pro,
146.6 x 70.6 mm) or 6.7"-6.9" flagship inside the universal 158 x 60 mm top cradle,
eliminating overhead ceiling-light bleed onto the 45° glass while leaving the phone's
back 100% open to room air for passive cooling during USB-C charging.

Prints flat on textured PEI in ~8 minutes (~14 g PLA), zero supports (0.00% overhang).
"""

from build123d import (
    BuildSketch,
    Color,
    Locations,
    Plane,
    RectangleRounded,
    extrude,
)

import params as P


def build_phone_bezel_adapter(
    ap_w: float,
    ap_h: float,
    label: str,
):
    """Flat drop-in light-seal bezel resting at Z = 0..BEZEL_T (bed-ready)."""
    with BuildSketch(Plane.XY) as sk_outer:
        RectangleRounded(P.BEZEL_OUTER_W, P.BEZEL_OUTER_H, P.BEZEL_OUTER_R)
    plate = extrude(sk_outer.sketch, amount=P.BEZEL_T)

    with BuildSketch(Plane.XY.offset(-1.0)) as sk_inner:
        RectangleRounded(ap_w, ap_h, P.BEZEL_INNER_R)
    plate = plate - extrude(sk_inner.sketch, amount=P.BEZEL_T + 2.0)

    plate.label = label
    plate.color = Color(0.11, 0.12, 0.14)
    return plate


def build_all_phone_bezels():
    return [
        build_phone_bezel_adapter(P.BEZEL_6P1_W, P.BEZEL_6P1_H, "31_phone_bezel_6p1in"),
        build_phone_bezel_adapter(P.BEZEL_6P7_W, P.BEZEL_6P7_H, "32_phone_bezel_6p7in"),
    ]


if __name__ == "__main__":
    import os
    from build123d import export_step, export_stl

    out_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "exports")
    os.makedirs(out_dir, exist_ok=True)
    for b in build_all_phone_bezels():
        export_step(b, os.path.join(out_dir, f"{b.label}.step"))
        export_stl(b, os.path.join(out_dir, f"{b.label}.stl"))
        bb = b.bounding_box()
        print(f"Exported {b.label}: {bb.size.X:.1f} x {bb.size.Y:.1f} x {bb.size.Z:.1f} mm")
