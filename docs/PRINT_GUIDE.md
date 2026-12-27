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

## Verified Bambu Lab A1 Sliced Plate Bundles (`cad/bambu_a1_slice.mjs`)

Run `node cad/bambu_a1_slice.mjs` to auto-orient every Tier 3 STL onto its zero-support bed face and slice all 7 ready-to-open `.3mf` bundles into `cad/exports/bambu_a1/plates/` using the installed **Bambu Studio CLI** (`256×256 mm` Textured PEI, factory A1 speeds `200/300/700 mm/s`, `6000 mm/s²`, **supports OFF**):

| `.3mf` Bundle | Filament | Plates | Print Time | Weight |
| :--- | :--- | :---: | :---: | :---: |
| `00_Calibration_Test_PLA_Pure.3mf` | PLA Pure Absolute Black | 1 | `55m` | `28.7 g` |
| `01_Heat_Parts_PETG_Matte_Black.3mf` | **PETG Matte Black** *(heat parts)* | 3 | `13h 04m` | `515.9 g` |
| `02_Core_Frame_PLA_Pure_Black.3mf` | PLA Pure Absolute Black | 8 | `59h 24m` | `2,093.5 g` |
| `03_Tier3_Consoles_PLA_Pure_Black.3mf` | PLA Pure Absolute Black | 1 | `5h 14m` | `185.1 g` |
| `04_LED_Diffusers_PLA_Matte_IvoryWhite.3mf` | PLA Matte Ivory White | 1 | `12m` | `7.0 g` |
| `05_MX_Keycaps_012mm_PLA_Matte_ScarletRed.3mf` | PLA Matte Scarlet Red (`0.12 mm`) | 1 | `31m` | `5.7 g` |
| `06_Optional_Side_Plate_Blank_PLA_Pure.3mf` | PLA Pure Absolute Black *(opt., ×1–4)* | 1 | `2h 26m` | `99.2 g` |

**Full Tier 3 Build Total** *(excl. `00` calibration & `06` optional side plates)*: **14 plates · `78h 25m` · `2,807.2 g`**.

## Key Part Orientations
- **`10_center_blackout_divider`:** Lay **flat** on `Y = -0.75` (`0.00%` overhang).
- **`11–14_leg_*` (4× Gothic-arch legs):** Stand **upright** on the flat sled foot (`0.54%` overhang).
- **`06/07_top_deck`:** Print **upright** (`0.67%` overhang); slide **`27_glare_visor`** blades in flat after cooling.
- **Tier 3 Console Faceplates:** Print **face-down** on textured PEI (`0.97%` overhang) for crisp debossed NFC target marks.
- **`29_side_faceplate_blank` (Optional):** Print **flat** (`0.00%` overhang) — use the [1:1 printable SVG template](templates/side_plate_and_felt_1to1.svg) to design stickers or custom paint artwork (`217.8 × 195.4 mm`).

See [`cad/README.md`](../cad/README.md) for CAD parameter tweaks and [`docs/BUILD_GUIDE.md`](BUILD_GUIDE.md) for step-by-step assembly.
