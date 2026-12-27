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
1. **`01_calibration_coupon.stl`** — Print **face-down on textured PEI (`rotX180`)** so the MX/EC11 faceplate deck lies flat and the underside EC11 anti-rotation rails rise upward cleanly with zero floating islands. Check **`1.9 mm` glass + film groove fit**, **captive M3 hex nut press-fit**, **MX switch cutout**, and **EC11 hole + anti-rotation rails** with calipers.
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

### Sync Project Metadata & Build the 16-Plate Master `.3mf` (`cad/sync_bambu_projects.mjs`)
Run `node cad/sync_bambu_projects.mjs` after saving your Project tab inside `00_Calibration_Test_PLA_Pure.3mf` to:
- Sync the shared Project tab (`Title`, `Description`, 5 CAD studio renders, `TCGField_v3.3_BOM.pdf`, and `TCGField_v3.3_Assembly_and_Wiring_Guide.pdf`) plus each bundle's tailored Profile Name, Description, and Cover PNG into `01`–`06` (leaving `00` untouched).
- Generate the unified, lightweight Prepare-ready **`TCGField_v3.3_Full_A1_Master.3mf`** (`16` named plates across all 30 objects, per-object `0.12 mm / 20%` overrides on Plate 15 MX keycaps). In Bambu Studio, click **Sync info**, assign your 4 AMS Lite spools (PLA Pure Black → Plates `1, 5–13, 16`; PETG Matte Black → Plates `2–4`; PLA Matte Ivory White → Plate `14`; PLA Matte Scarlet Red → Plate `15`), and slice one plate at a time.

**All 16 Master Plates Total** *(`00` test + `01`–`05` + 1× `06` side plate)*: **`81h 46m` · `2,935.1 g`**
- **PLA Pure Absolute Black (`17101`):** `2,406.5 g` *(~3 spools; `2,704.1 g` w/ 4 side plates — load 2 black spools on AMS Lite with **AMS Filament Backup** enabled for the 8-plate Core Frame)*
- **PETG Matte Black (`35101`):** `515.9 g` *(~0.5 spool)*
- **PLA Matte Ivory White (`11100`):** `7.0 g` *(< 1% of 1 spool)*
- **PLA Matte Scarlet Red (`11200`):** `5.7 g` *(< 1% of 1 spool)*

> **Slicer Tip — Skip Helio Optimize/Enhance:** Use Bambu Studio's factory A1 `0.20 mm` / `0.12 mm` speed profiles. Measured G-code diffs showed Helio pushed outer walls up to `330–346 mm/s` (risking ringing and sheen banding on a bed-slinger) with negligible time savings on these flat zero-support parts. Helio's free **Assess** preview is fine as a visual thermal sanity check.

### Standalone Tier 1 & Tier 2 `.3mf` Profiles (`cad/build_tier1_tier2_profiles.mjs`)
Run `node cad/build_tier1_tier2_profiles.mjs` to generate two dedicated MakerWorld-ready `.3mf` profiles containing **strictly required parts only** (no optional `29_side_faceplate_blank`), leaving `00_Calibration_Test_PLA_Pure.3mf` and `TCGField_v3.3_Full_A1_Master.3mf` untouched:

| Tier Profile (`.3mf`) | Parts | Plates | Print Time | Filament Weight | Material Breakdown |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **`TCGField_v3.3_Tier1_Core_Bridge_A1.3mf`** | `17` | `10` | **`68h 34m`** | **`2,431.2 g`** | 100% **PLA Pure Black** *(leaner `444 mm` legs, zero PETG/soldering)* |
| **`TCGField_v3.3_Tier2_Power_Hub_A1.3mf`** | `19` | `11` | **`74h 56m`** | **`2,690.7 g`** | `2,174.8 g` PLA Pure Black (`8` plates) + `515.9 g` **PETG Matte Black** (`3` plates) |
| **`TCGField_v3.3_Full_A1_Master.3mf`** *(Tier 3)* | `23` + extras | `16` | **`81h 46m`** | **`2,935.1 g`** | Core Tier 3 (`01`–`05`: `14` plates, `78h 25m`, `2,807.2 g`) + `00` test + 1× `06` opt. side plate |

*(Tip: if you want `TCGField_v3.3_Full_A1_Master.3mf` to hold strictly required Tier 3 parts only, delete optional Plate 16 `06 Optional Side Plate` inside Bambu Studio.)*

## Key Part Orientations
- **`01_calibration_coupon`:** Print **face-down on textured PEI (`rotX180`)** — keeps the MX/EC11 faceplate deck flat on the bed and eliminates floating underside EC11 anti-rotation rails.
- **`10_center_blackout_divider`:** Lay **flat** on `Y = -0.75` (`0.00%` overhang).
- **`11–14_leg_*` (4× Gothic-arch legs):** Stand **upright** on the flat sled foot (`0.54%` overhang).
- **`06/07_top_deck`:** Print **upright** (`0.67%` overhang); slide **`27_glare_visor`** blades in flat after cooling.
- **Tier 3 Console Faceplates:** Print **face-down** on textured PEI (`0.97%` overhang) for crisp debossed NFC target marks.
- **`29_side_faceplate_blank` (Optional):** Print **flat** (`0.00%` overhang) — use the [1:1 printable SVG template](templates/side_plate_and_felt_1to1.svg) to design stickers or custom paint artwork (`217.8 × 195.4 mm`).

See [`cad/README.md`](../cad/README.md) for CAD parameter tweaks and [`docs/BUILD_GUIDE.md`](BUILD_GUIDE.md) for step-by-step assembly.
