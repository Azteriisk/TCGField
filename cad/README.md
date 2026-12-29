# TCGField v3.4 Parametric CAD (`cad/`) — Zero-Support, Optical Light-Sealed A-Frame

All models are authored in **Build123d** (`mm`) from one shared parametric source of truth: [`params.py`](params.py). Every printable solid fits inside a **255 × 255 × 255 mm** build volume (Bambu Lab A1 `256³` bed) with **zero brass heat-set inserts** for Tier 1 + Tier 2 and **zero supports required** when printed per the orientation table below.

## Choose Your Build Tier (Separate Export Packs)

Every tier exports both a full reference `.step` assembly and its own clean folder of printable `.stl` / `.step` parts (all 3 tiers include the built-in side faceplate rails ready for the **optional** flat blank slide-in plate, plus v3.4 `28_lower_glare_baffle` and `31/32_phone_bezel_*` adapters):

| Tier | Folder / Assembly STEP | Solids (Printable) | Est. PLA (`0.43 g/cm³` eff.) | vs. v2.3 (`6,901 cm³`) | Footprint (`mm`) | Single-Phone Stability (F/B · L/R) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Tier 1** *(Core Bridge — no hub, no controls/NFC)* | [`exports/tier1/`](exports/tier1/) · `tcgfield_tier1_assembly.step` | `21` (`19`) | `5,423.3 cm³` (`~2.33 kg`) | **-21.4%** | `262 × 444 × 394` | `42.6°` · `29.5° / 29.6°` |
| **Tier 2** *(Power Hub + Cable Routes — no controls/NFC)* | [`exports/tier2/`](exports/tier2/) · `tcgfield_tier2_assembly.step` | `23` (`21`) | `5,705.4 cm³` (`~2.45 kg`) | **-17.3%** | `262 × 480 × 394` | `45.9°` · `30.1° / 30.5°` |
| **Tier 3** *(Full Dual Consoles + NFC + LEDs)* | [`exports/tier3/`](exports/tier3/) · `tcgfield_full_assembly.step` | `27` (`25`) | `5,758.3 cm³` (`~2.48 kg`) | **-16.6%** | `262 × 480 × 394` | `46.0°` · `30.2° / 30.5°` |

*All three assemblies are audited **0 collisions, 0 floating solids, 0 near-miss gaps, 1 connected component, and 100% valid B-Rep solids** via Build123d/OpenCASCADE (`spatial_audit_passed = True`), and visually verified via zero-adaptive-lighting Blender Cycles raytracing (`renders/build_optical_scene.py`, `renders/tcgfield_optical_demo.blend`).*

## Optional Tool-Less Slide-In Side Plates (`side_faceplate.py`)
All 4 cheeks (`02..05_cheek_*`) have integrated **45° top/bottom sliding dovetail retainer rails** (`X = ±115.0..±118.5 mm`, `12.5 mm` inside the `±131 mm` leg stance) and a **spine end-stop rib** (`|Y| = 0..1.5 mm`). By default the cheeks stay **open**, showing the rounded architectural pockets; print up to 4 optional flat blank plates whenever you want a clean canvas for painting, stickers/vinyl, or custom remixes:

- **One symmetrical size fits all 4 quadrants:** **`217.8 × 195.4 × 3.3 mm`** (`45°` top/bottom slide bevels, `0.30 mm` `Z` clearance, rounded thumb-pull scoop on outer edge).
- **[`29_side_faceplate_blank.stl`](exports/29_side_faceplate_blank.stl) / `.step`:** Optional flat slide-in plate (`0.00%` overhang) bundled in all 3 tier folders — paint it, apply decals, print face-down for multi-color AMS art, or remix it in CAD. *(A scripted `cyber_armor` variant stays in `side_faceplate.py` as a reference remixer example only.)*

### Remixer Rail Specs
- **Vertical clearance between rails:** `196.0 mm` back span (`Z = 167.0..363.0` → faceplate `195.4 mm` with `0.30 mm/side` clearance)
- **Horizontal slide length:** `218.5 mm` (`|Y| = 1.5..220.0` → faceplate `217.8 mm` spanning `1.7..219.5`)
- **Base thickness / 45° bevel:** `3.3 mm` (`45.0°` chamfer on both top and bottom long edges; front face `188.8 mm` tall)

## v3.3 Consumer-Grade Rounding, Grab-Lip Divider & Zero-Support Upgrades
Built purely with **2D sketch fillets + 45° ruled-`loft` chamfers** (zero fragile 3D fillets, zero supports):
- **Center Blackout Divider (`10`):** Rounded pull-tab rising **`14 mm` proud** (`Z = 394.0 mm`) above the top deck with a **`+Y` finger-hook top grab lip** (`Z = 388.5..394.0 mm`, `6.0 mm` total thickness) so it lifts effortlessly and physically cannot be inserted upside down; `4 mm` bottom lead-in chamfers (`0.00%` overhang flat on `Y = -0.75`).
- **Duel Consoles & Faceplates (`17–21`):** `r = 6.0 mm` rounded front corners (`r = 3.5 mm` inner cavity), `0.7 mm` 45° faceplate comfort bevel, `0.40 mm` debossed NFC tap ring (`0.97%` overhang face-down).
- **Tier 1 / 2 Card Ledge (`23`):** Matching `r = 6.0 mm` front corners + `1.5 mm` 45° top-perimeter comfort bevel.
- **Top Decks (`06/07`):** `r = 6.0 mm` outer corners, `2.5 mm` 45° top-edge chamfer, `r = 8.0 mm` phone trays, `r = 5.0 mm` optical windows, `r = 6.0 mm` CNC-style top lightweighting pockets (`0.67%` overhang upright).
- **Gothic-Arch Legs (`11–14`):** Fully rounded Gothic arch (`r = 12 mm` floor sweeps, `r = 18 mm` shoulder arcs, `r = 5 mm` crown apex), rounded pill sled through-slot (`r = 7.5 mm` w/ `1.5 mm` 45° chamfer) & pill ballast pocket (`r = 4.5 mm` w/ `1.0 mm` 45° chamfer), inner + outer `2.0 mm` sled chamfers, seamless `r = 5.0 mm` outer piers/top beams, `r = 3.0 mm` rounded pier C-channel, and outer-flange bumper alignment (**`0.54%` overhang upright**, 0 findings).
- **Exposed Cheeks (`02–05`):** CNC-rounded triangular pockets (`r = 8.0 / 4.0 mm`) stay cleanly visible with optional plates left off (`2.95%` overhang inner-face down).

## Zero-Support Print Orientations (`exports/`)

| File (`.stl` / `.step`) | Tier | Qty | Size (`mm`) | Print Orientation | Verified Overhang |
| :--- | :---: | :---: | :--- | :--- | :---: |
| `01_calibration_coupon` | All | 1 | `104 × 46 × 14` | **Natively face-down (`Z = 0..14`)** | Zero floating islands *(no flip needed)* |
| `02–05_cheek_*` | 1–3 | 4 | `21.5 × 220 × 202` | **Flat (inner face down)** | **`2.95%` (PASS)** |
| `06_top_deck_p1` / `07_top_deck_p2` | 1–3 | 2 | `230 × 220 × 14` | **Upright (bottom on bed)** | **`0.67%` (PASS)** |
| `08_base_frame_p1` / `09_base_frame_p2` | 1–3 | 2 | `230 × 220 × 18` | Flat on bed | `0.87–3.56%` (PASS) |
| `10_center_blackout_divider` | 1–3 | 1 | `200 × 6.0 × 191–230` | **Flat back-down (`Y = -0.75`)** | **`0.00%` (PASS)** |
| `27_glare_visor` *(v3.4 trimmed)* | 1–3 | 2 | `200 × 1.5 × 14` | **Flat on bed** | `0.00%` (PASS) |
| `28_lower_glare_baffle` *(v3.4 new)* | 1–3 | 2 | `200 × 1.5 × 50` | **Flat on bed** | `0.00%` (PASS) |
| `11–14_leg_*` | 1–3 | 4 | `51 × 222–249.6 × 158` | **Upright (sled flat on bed)** | **`0.54%` (PASS)** |
| `15_power_plenum` / `16_power_plenum_lid` | 2–3 | 1 ea | `193.4 × 85 × 36 / 3` | Upright / flat (`34 mm` top vents) | `0.00–0.58%` (PASS) |
| `17_console_p1_body` / `20_console_p2_body` | 3 | 1 ea | `193.2 × 61 × 24` | Upright on floor | **`3.42%` (PASS)** |
| `18_console_p1_faceplate` / `21_console_p2_faceplate` | 3 | 1 ea | `193.2 × 56 × 5.0` | **Face-down on textured PEI** | **`0.97%` (PASS)** |
| `19_led_diffuser_p1` / `22_led_diffuser_p2` | 3 | 1 ea | `168 × 1.2 × 13.5` | Flat (**Matte White PLA**) | `0.00%` (PASS) |
| `23_tier1_card_ledge` | 1–2 | 2 | `193.2 × 43 × 12` | Flat on PEI (rotate 180° for P2) | `5.17%` *(45° rail bevel)* |
| `24_mx_keycap_action` / `25_mx_keycap_phase` / `26_mx_keycap_blank` | 3 | 2+2 | `18 × 18 × 8.5` | **Face-down on textured PEI** | `0.96%` (PASS) |
| `29_side_faceplate_blank` *(optional)* | Opt. 1–3 | 0–4 | `217.8 × 195.4 × 3.3` | **Flat back-down** (or face-down AMS) | **`0.00%` (PASS)** |
| `31_phone_bezel_6p1in` *(v3.4 new)* | 1–3 | 2 | `177.2 × 89.2 × 1.8` | **Flat on bed** (`138 × 58 mm` window) | **`0.00%` (PASS)** |
| `32_phone_bezel_6p7in` *(v3.4 opt.)* | Opt. 1–3 | 0–2 | `177.2 × 89.2 × 1.8` | **Flat on bed** (`152 × 60 mm` window) | **`0.00%` (PASS)** |

## Recommended Slicer Settings
- **Layer height:** `0.20 mm` (`0.12–0.16 mm` optional for `24–26_mx_keycap_*` and `30_side_faceplate_cyber_armor`)
- **Walls:** `3` perimeters
- **Infill:** `15–20%` Gyroid
- **Supports:** **None required**
