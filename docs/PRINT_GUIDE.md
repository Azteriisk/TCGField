# TCGField v3.4 — 3D Print & Plate Guide (Zero-Support FDM)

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
Before committing ~2.5 kg of filament, print:
1. **`01_calibration_coupon.stl`** — Natively exported **face-down on textured PEI (`Z = 0..14.0 mm`)** so the MX/EC11 faceplate deck lies flat and the underside EC11 anti-rotation rails rise upward cleanly with zero manual flipping or floating islands. Check **`1.9 mm` glass + film groove fit**, **captive M3 hex nut press-fit**, **MX switch cutout**, and **EC11 hole + anti-rotation rails** with calipers.
2. **`24_mx_keycap_action.stl`** — Confirm crisp snap-fit on your chosen MX mechanical switch (Tier 3 builders only).

## Tier Pack Comparison

| Pack | Dimensions (`W × D × H`) | Solids (Printable) | CAD Vol. / Est. PLA | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Tier 1** (`exports/tier1/`) | `262 × 444 × 394 mm` | `21` (`19`) | `5,423.3 cm³` (`~2.33 kg`) | Core bridge + plain ledges + v3.4 glare baffles (zero soldering) |
| **Tier 2** (`exports/tier2/`) | `262 × 480 × 394 mm` | `23` (`21`) | `5,705.4 cm³` (`~2.45 kg`) | Adds `15_power_plenum`, shortened `34 mm` vent lid & hidden cable channels |
| **Tier 3** (`exports/tier3/`) | `262 × 480 × 394 mm` | `27` (`25`) | `5,758.3 cm³` (`~2.48 kg`) | Adds mirrored P1/P2 NFC consoles & MX keycaps |

## Verified Bambu Lab A1 Sliced Plate Bundles (`cad/bambu_a1_slice.mjs`)

Run `node cad/bambu_a1_slice.mjs` to auto-orient every Tier 3 STL onto its zero-support bed face and slice all 9 ready-to-open `.3mf` bundles into `cad/exports/bambu_a1/plates/` using the installed **Bambu Studio CLI** (`256×256 mm` Textured PEI, factory A1 speeds `200/300/700 mm/s`, `6000 mm/s²`, **supports OFF**):

| `.3mf` Bundle | Filament | Plates | Print Time | Weight |
| :--- | :--- | :---: | :---: | :---: |
| `00_Calibration_Test_PLA_Pure.3mf` | PLA Pure Absolute Black | 1 | `55m` | `28.8 g` |
| `01_Heat_Parts_PETG_Matte_Black.3mf` | **PETG Matte Black** *(heat parts)* | 3 | `13h 03m` | `516.1 g` |
| `02_Core_Frame_PLA_Pure_Black.3mf` | PLA Pure Absolute Black *(incl. 2× lower baffles)* | 8 | `61h 21m` | `2,160.1 g` |
| `03_Tier3_Consoles_PLA_Pure_Black.3mf` | PLA Pure Absolute Black | 1 | `5h 14m` | `185.1 g` |
| `04_LED_Diffusers_PLA_Matte_IvoryWhite.3mf` | PLA Matte Ivory White | 1 | `12m` | `7.0 g` |
| `05_MX_Keycaps_012mm_PLA_Matte_ScarletRed.3mf` | PLA Matte Scarlet Red (`0.12 mm`) | 1 | `31m` | `5.7 g` |
| `06_Optional_Side_Plate_Blank_PLA_Pure.3mf` | PLA Pure Absolute Black *(opt., ×1–4)* | 1 | `2h 26m` | `99.2 g` |
| `07_Phone_Bezels_6p1in_PLA_Pure.3mf` | PLA Pure Absolute Black *(6.1–6.3" iPhone Pro)* | 1 | `58m` | `32.8 g` |
| `08_Optional_Phone_Bezels_6p7in_PLA_Pure.3mf` | PLA Pure Absolute Black *(opt., 6.7–6.9" Pro Max/Ultra)* | 1 | `52m` | `28.2 g` |

**Core Tier 3 Build Total** *(`01`–`05` + `07` 6.1" bezels; excl. `00` test, `06` opt. side plate, `08` opt. 6.7" bezels)*: **15 plates · `81h 19m` · `2,906.8 g`**.

### Sync Project Metadata & Build the 18-Plate 4-Slot Master `.3mf` (`cad/sync_bambu_projects.mjs`)
Run `node cad/sync_bambu_projects.mjs` to:
- Sync the shared v3.4 Project tab (`Title`, `Description`, 5 CAD studio renders, `TCGField_v3.3_BOM.pdf`, and `TCGField_v3.3_Assembly_and_Wiring_Guide.pdf` from `profiles/project_tab_source.3mf`) plus each bundle's tailored Profile Name, Description, and Cover PNG into **`00`–`08`**.
- Generate the unified, Prepare-ready **`TCGField_v3.4_Full_A1_Master.3mf`** (`18` named plates across `36` objects, genuine **4-filament AMS Lite config preserved**, and per-object `0.12 mm / 20%` overrides on Plate 15 MX keycaps). Filaments are pre-assigned automatically:
  - Slot 1 (`PLA Pure Absolute Black`): Plates `1, 5–13, 16–18`
  - Slot 2 (`PETG Matte Black`): Plates `2–4`
  - Slot 3 (`PLA Matte Ivory White`): Plate `14`
  - Slot 4 (`PLA Matte Scarlet Red`): Plate `15`

**All 18 Master Plates Total** *(`00` test + `01`–`05` + `07` + `08` + 1× `06` side plate)*: **`85h 32m` · `3,063.0 g`**
- **PLA Pure Absolute Black (`17101`):** `2,534.2 g` *(core Tier 3: `2,378.0 g`, ~3 spools — load 2 black spools on AMS Lite with **AMS Filament Backup** enabled for the 8-plate Core Frame)*
- **PETG Matte Black (`35101`):** `516.1 g` *(~0.5 spool)*
- **PLA Matte Ivory White (`11100`):** `7.0 g` *(< 1% of 1 spool)*
- **PLA Matte Scarlet Red (`11200`):** `5.7 g` *(< 1% of 1 spool)*

> **Slicer Tip — Skip Helio Optimize/Enhance:** Use Bambu Studio's factory A1 `0.20 mm` / `0.12 mm` speed profiles. Measured G-code diffs showed Helio pushed outer walls up to `330–346 mm/s` (risking ringing and sheen banding on a bed-slinger) with negligible time savings on these flat zero-support parts. Helio's free **Assess** preview is fine as a visual thermal sanity check.

### Standalone Tier 1 & Tier 2 `.3mf` Profiles (`cad/build_tier1_tier2_profiles.mjs`)
Run `node cad/build_tier1_tier2_profiles.mjs` to generate two dedicated MakerWorld-ready `.3mf` profiles (incl. v3.4 lower glare baffles & both phone bezel sizes, excluding optional `29_side_faceplate_blank`):

| Tier Profile (`.3mf`) | Parts | Plates | Print Time | Filament Weight | Material Breakdown |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **`TCGField_v3.4_Tier1_Core_Bridge_A1.3mf`** | `23` | `12` | **`72h 21m`** | **`2,558.8 g`** | 100% **PLA Pure Black** *(leaner `444 mm` legs, zero PETG/soldering)* |
| **`TCGField_v3.4_Tier2_Power_Hub_A1.3mf`** | `25` | `13` | **`78h 42m`** | **`2,818.5 g`** | `2,302.4 g` PLA Pure Black (`10` plates) + `516.1 g` **PETG Matte Black** (`3` plates, pre-assigned) |
| **`TCGField_v3.4_Full_A1_Master.3mf`** *(Tier 3)* | `36` objs | `18` | **`85h 32m`** | **`3,063.0 g`** | Core Tier 3 (`01`–`05` + `07`: `15` plates, `81h 19m`, `2,906.8 g`) + `00` test + `08` opt. 6.7" bezels + 1× `06` opt. side plate |

*(Tip: delete optional Plate 17 `08 Opt Phone Bezels 6.7-6.9in` or Plate 18 `06 Optional Side Plate` inside Bambu Studio if you don't need them.)*

## Key Part Orientations
- **`01_calibration_coupon`:** Natively **face-down on textured PEI (`Z = 0..14.0 mm`)** — keeps the MX/EC11 faceplate deck flat on the bed with zero manual flipping and zero floating islands.
- **`10_center_blackout_divider`:** Lay **flat** on `Y = -0.75` (`0.00%` overhang).
- **`11–14_leg_*` (4× Gothic-arch legs):** Stand **upright** on the flat sled foot (`0.54%` overhang).
- **`06/07_top_deck`:** Print **upright** (`0.67%` overhang); slide **`27_glare_visor`** (`14 mm`) & **`28_lower_glare_baffle`** (`50 mm`) blades in flat after cooling.
- **`31_phone_bezel_6p1in` / `32_phone_bezel_6p7in`:** Print **flat** (`0.00%` overhang, `1.8 mm` thick).
- **Tier 3 Console Faceplates:** Print **face-down** on textured PEI (`0.97%` overhang) for crisp debossed NFC target marks.
- **`29_side_faceplate_blank` (Optional):** Print **flat** (`0.00%` overhang) — use the [1:1 printable SVG template](templates/side_plate_and_felt_1to1.svg) to design stickers or custom paint artwork (`217.8 × 195.4 mm`).

See [`cad/README.md`](../cad/README.md) for CAD parameter tweaks and [`docs/BUILD_GUIDE.md`](BUILD_GUIDE.md) for step-by-step assembly.
