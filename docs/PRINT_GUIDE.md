# TCGField v3.3 — 3D Print & Plate Guide (Zero-Support FDM)

All structural parts are parametrically engineered to fit standard **`256 × 256 mm`** beds (Bambu Lab A1 / P1S / X1C, Prusa Core One, etc.) with **zero print supports required**.

## Recommended Slicer Profile (Bambu Studio / OrcaSlicer)

| Setting | Value | Notes |
| :--- | :--- | :--- |
| **Material** | **Matte Black PLA** (e.g. Bambu / Polymaker) | Absorbs stray internal glare around the 45° glass |
| **Layer Height** | `0.20 mm` Standard | `0.12 mm` optional for sculpted MX keycaps (`24–26`) |
| **Walls / Perimeters** | `3` walls (`~1.2 mm`) | Extra strength around captive M3 hex-nut pockets |
| **Infill** | `15%` Gyroid | Fast, isotropic rigidity |
| **Supports** | **OFF (Disabled)** | Every overhang is chamfered `<= 45°` (`0.0–0.97%`) |
| **Brim** | Auto (`5 mm` outer) on tall narrow cheeks only | Helps bed adhesion on textured PEI |
| **Ironing** | Off (print face-down on textured PEI) | Gives factory matte console finish with zero sanding |

## Step 0 — Mandatory Test Print First
Before committing ~2.2 kg of filament, print:
1. **`01_calibration_coupon.stl`** — Check **`1.9 mm` glass + film groove fit**, **captive M3 hex nut press-fit**, and **45° dovetail slide clearance** with calipers.
2. **`24_mx_keycap_action.stl`** — Confirm crisp snap-fit on your chosen MX mechanical switch (Tier 3 builders only).

## Tier Pack Comparison

| Pack | Dimensions (`W × D × H`) | Solids (Printable) | Filament (`PLA`) | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Tier 1** (`exports/tier1/`) | `262 × 444 × 394 mm` | `19` (`17`) | `~2.23 kg` | Core bridge + plain ledges (zero soldering) |
| **Tier 2** (`exports/tier2/`) | `262 × 480 × 394 mm` | `21` (`19`) | `~2.35 kg` | Adds `15_power_plenum`, lid & hidden cable channels |
| **Tier 3** (`exports/tier3/`) | `262 × 480 × 394 mm` | `25` (`23`) | `~2.37 kg` | Adds mirrored P1/P2 NFC consoles & MX keycaps |

## Key Part Orientations
- **`10_center_blackout_divider`:** Lay **flat** on `Y = -0.75` (`0.00%` overhang).
- **`11–14_leg_*` (4× Gothic-arch legs):** Stand **upright** on the flat sled foot (`0.54%` overhang).
- **`06/07_top_deck`:** Print **upright** (`0.67%` overhang); slide **`27_glare_visor`** blades in flat after cooling.
- **Tier 3 Console Faceplates:** Print **face-down** on textured PEI (`0.97%` overhang) for crisp debossed NFC target marks.
- **`29_side_faceplate_blank` (Optional):** Print **flat** (`0.00%` overhang) — use the [1:1 printable SVG template](templates/side_plate_and_felt_1to1.svg) to design stickers or custom paint artwork (`217.8 × 195.4 mm`).

See [`cad/README.md`](../cad/README.md) for CAD parameter tweaks and [`docs/BUILD_GUIDE.md`](BUILD_GUIDE.md) for step-by-step assembly.
