# TCGField — Bill of Materials (US Links)

Assumes the builder already owns a 3D printer, digital calipers, and standard matte filament (see [3D Printer & Filament Used](#3d-printer--filament-used-bring-your-own--optional) below if you want the exact setup we recommend).

---

## Tier 1: Core Duel Bridge — Zero Soldering / Zero Iron ($32.67)

Everything needed for the elevated dual-phone Pepper's Ghost bridge and voice-triggered glass-tap scanning:

| Item | Est. Price | Link / Notes |
| :--- | :--- | :--- |
| **8"×10" Heat-Strengthened / Tempered Replacement Glass (2-Pack, 7.9" × 9.9" / 202 × 252 mm, 1.9 mm)** | ~$10 | [Amazon (`a.co/d/0ioQkoEQ`)](https://a.co/d/0ioQkoEQ) — used in **Portrait orientation** (`202 mm` wide × `252 mm` 45° slope). The dual-glass `/\` A-frame uses **both** panes back-to-back with a removable center blackout divider. Dead-flat, shatter-resistant, scratch-proof outer faces; **do not attempt to cut tempered glass**. |
| **Rabbitgoo Silver One-Way Static-Cling Mirror Film (17.5" × 78.7", ~20% VLT)** | ~$7.99 | [Amazon (`B0CX56MV8Z`)](https://www.amazon.com/dp/B0CX56MV8Z) — neutral Silver mirror finish (no blue/brown/black tint), glue-free static cling. Wet-apply to the **top-side (first-surface, player/phone-facing)** surface of **both** glass panes for ghost-free holograms (`~0.4%` ghost) and 12× cleaner eye-tracking signal. *(Optional scratch-safe alt: underside mount gives `~14%` soft ghost.)* |
| **Taiss 1,015-Pc Black M3 Socket-Head Screws, Hex Nuts & Washers Kit (w/ Allen Key)** | $8.99 | [Amazon (`B0CWXRG6VL`)](https://www.amazon.com/dp/B0CWXRG6VL) *(4.6★, Amazon's Choice)* — black zinc-plated 12.9 alloy steel (`M3 × 6–30 mm`), hex nuts, washers + included 2.5 mm hex wrench. Drops into **captive M3 hex-nut pockets** so Tier 1 + Tier 2 need zero soldering iron! |
| **Mesheshe 1/2" × 16 ft Black Self-Adhesive Felt/Velvet Tape** | $5.69 | [Amazon (`B0D13TBZV1`)](https://www.amazon.com/dp/B0D13TBZV1) — cushions/grips phones inside universal cradles *and* doubles as a light-absorbing hood liner to kill stray glare. |
| *Optional:* **QUEENTI 160-Pc Clear Silicone Bumper Feet (1/2")** | $6.99 | [Amazon (`B08BR6CGWL`)](https://www.amazon.com/dp/B08BR6CGWL) — optional non-slip pads for bare hardwood/glass tables (skip if resting on a playmat). |
| **Filament (already owned)** | — | **`~2.56–2.91 kg`** **Matte Black PLA / PETG** (~3 spools for full v3.4 dual-glass A-frame, incl. lower glare baffles & 6.1" phone bezels; plus small accents of **Matte White** for LED diffusers and accent colors — see [3D Printer & Filament Used](#3d-printer--filament-used-bring-your-own--optional)). |

> **Alternative Optics:**
> - *No-film drop-in budget alt (~$16.99):* [Novabright 8"×8"×1 mm Two-Way Acrylic 6-Pack (`B0GR8CSR33`)](https://www.amazon.com/dp/B0GR8CSR33) — 30% transparent, no wet-apply film needed, though flexible `1 mm` acrylic needs a 4-sided CAD bezel to stay flat.
> - *Pro studio glass upgrade (~$81–$106):* Custom dielectric teleprompter glass from [TwoWayMirrors.com](https://www.twowaymirrors.com/teleprompter-mirror/) (7"×9" 40R/60T or 8"×10" 30R/70T).

---

## Tier 2: Drop-In 65W Desktop Power Hub — No Soldering ($43.48)

One compact, UL-certified desktop GaN hub with a detachable AC cord drops straight into the Duel Bridge base — zero power-board soldering, fast-charges both phones, reserves a clean 5V port for Tier 3 onboard controls, and even powers the Pinecil V2 soldering iron on your bench:

| Item | Est. Price | Link / Notes |
| :--- | :--- | :--- |
| **UGREEN 65W 5-Port GaN Desktop Charging Station (`X767`)** | $34.99 | [Amazon (`B0DNST68C1`)](https://www.amazon.com/dp/B0DNST68C1) *(Prime; $39.99 reg, 4.6★)*. Compact **`73 × 69 × 29 mm`** (`2.87" × 2.72" × 1.14"`), detachable rear 6.5 ft AC cord, 4× USB-C + 1× USB-A. `USB-C1` delivers dedicated **45W** (Phone 1 or Pinecil V2); `USB-C2` + `USB-A` share **20W** (Phone 2 + Tier 3 5V ESP32/LEDs). |
| **SUNGUY 2 ft 90° Right-Angle USB-C to USB-C 60W PD Cables (2-Pack)** | $8.49 | [Amazon (`B0DCG4X16N`)](https://www.amazon.com/dp/B0DCG4X16N) — `2 ft` length routes symmetrically up both enclosed right-cheek chimneys and underside top-deck channels into the two screen-down top phone cradles. |

---

## Tier 3: Embedded NFC + NeoPixel + Duel Console (~$84–$88)

Self-contained snap-in cartridge along the bottom ledge of the glass — plugs straight into Tier 2's **`USB-A` port** via one `2 ft` USB-A → USB-C cable (which doubles as the quick-disconnect, so zero JST connectors or buck converters are needed). Adds instant NFC card scanning, summon-flash LEDs, **2× clicky rotary encoders + 4× tactile buttons** for silent night-mode duels, and custom/homebrew card games:

| Item | Est. Price | Link / Notes |
| :--- | :--- | :--- |
| **ESP32-S3 Dev Board (1–2×)** | ~$11–$15 | [Freenove ESP32-S3-WROOM Board Lite (`B0DHJYR4D4`)](https://www.amazon.com/dp/B0DHJYR4D4) or [Espressif ESP32-S3-DevKitC-1 (`B09MHP42LY`)](https://www.amazon.com/dp/B09MHP42LY) — drives all 13 GPIOs effortlessly. |
| **HiLetgo PN532 NFC RFID V3 Module (1× P1 — or 2× Dual-Player I2C)** | ~$10 *(opt. ~$20)* | [Amazon (`B01I1J17LC`)](https://www.amazon.com/dp/B01I1J17LC) — strong read range through sleeves and `1.5 mm` PLA. **Both** P1 & P2 v3.0 consoles include elevated `Z = 185.5 mm` PN532 cradles (`2.4 mm` card-to-antenna); use **1×** on `Wire` or add a **2nd `$10` reader** on ESP32-S3's second hardware I2C bus (`Wire1`, zero mux chips) so neither player reaches across! |
| **50-Pc NTAG215 25 mm Round NFC Stickers** | $9.99 | [Amazon (`B0CHVWTRGC`)](https://www.amazon.com/dp/B0CHVWTRGC) — 504-byte rewritable tags; slip inside clear sleeves, never stuck directly on real cards. |
| **BTF-LIGHTING WS2812B 5V Addressable LED Strip (1 m, 60 LEDs/m)** | ~$10 | [Amazon (`B01CDTED80`)](https://www.amazon.com/dp/B01CDTED80) — black PCB; use ~14–16 LEDs along the ledge diffuser (~40–50% brightness cap keeps current safe on USB 5V). |
| **WWZMDiB 6-Pc EC11 Panel-Mount Rotary Encoders w/ Push Button, Knobs & Nuts** | $8.88 | [Amazon (`B0C6Q67V97`)](https://www.amazon.com/dp/B0C6Q67V97) — use **2×** (1 per player): spin to adjust LP / select slot, click to confirm. |
| **Outemu Pomelo Silent Tactile MX Switches (20-Pack, Pre-Lubed)** | $6.90 | [Amazon (`B0GWR54CN8`)](https://www.amazon.com/dp/B0GWR54CN8) *(4.8★)* — whisper-quiet silent tactile; use **4×** (2 per player), snapped straight into `14 × 14 mm` cutouts in a `1.5 mm` printed faceplate. *Crisper tactile alt:* [Gateron G Pro 3.0 Brown 35-Pack (`B0C65H6LBW`)](https://www.amazon.com/dp/B0C65H6LBW) ($10.18). |
| **Keycaps (3D-Printed — or Optional PBT Pack)** | $0 *(opt. $8.99)* | Print custom flush multi-color MX keycaps face-down on textured PEI (`$0`). *Optional plug-and-play molded caps:* [Mechkeeb 24-Pc Blank Matte Black PBT DSA 1u Keycaps (`B0BWDTBF1L`)](https://www.amazon.com/dp/B0BWDTBF1L) ($8.99, 4.8★). |
| **Fermerry 22 AWG Silicone Stranded Wire Kit (6 Colors × 5 ft)** | $9.69 | [Amazon (`B089CQ2N69`)](https://www.amazon.com/dp/B089CQ2N69) — includes 18 heat-shrink tubes & wire ties for clean internal cartridge wiring. |
| **EDGELEC 100-Pc 330Ω 1/4W Metal Film Resistors** | $5.49 | [Amazon (`B07HDFFN81`)](https://www.amazon.com/dp/B07HDFFN81) — use 1× in series on the WS2812B data line. |
| **Ultra PRO Clear Standard Card Sleeves (100-Pack)** | $4.78 | [Amazon (`B0002TT3N4`)](https://www.amazon.com/dp/B0002TT3N4) — acid-free soft sleeves hold NFC stickers safely behind real or homebrew cards. |
| **etguuds 2 ft USB-A to USB-C Cable (2-Pack)** | $6.99 | [Amazon (`B0B8D4DS19`)](https://www.amazon.com/dp/B0B8D4DS19) — single quick-disconnect power/data lead from Tier 3 ESP32-S3 down to Tier 2's UGREEN `USB-A` port. |

---

## Bench Tools (Tier 3 Soldering Only — Buy What You Don't Own)

| Item | Est. Price | Link / Notes |
| :--- | :--- | :--- |
| **Pinecil V2 Smart Mini Soldering Iron** | ~$26–$40 | [Pine64 Official US Store](https://pine64.com/product/pinecil-smart-mini-portable-soldering-iron/) (~$26 + ship) or [Amazon (`B096X6SG13`)](https://www.amazon.com/dp/B096X6SG13) — runs right off Tier 2's UGREEN 65W hub (`USB-C1`, 45W PD) so no separate wall brick is needed! |
| **0.8 mm Lead-Free Rosin-Core Solder (SAC305)** | ~$10 | [Amazon Search](https://www.amazon.com/s?k=0.8mm+lead+free+rosin+core+solder+tube+MG+Chemicals) |
| **Small Silicone Soldering Mat** | ~$4–$8 | [Amazon Search](https://www.amazon.com/s?k=silicone+soldering+mat+small) — keeps tiny M3 hardware from rolling off the table. |
| *Optional:* **Hakko CHP-170 Micro Flush Cutters** | ~$8 | [Amazon (`B00FZPDG1K`)](https://www.amazon.com/dp/B00FZPDG1K) — skip if already owned. |
| *Optional:* **22 AWG Wire Stripper** | ~$10 | [Amazon Search](https://www.amazon.com/s?k=22+awg+wire+stripper) — skip if already owned. |

---

## 3D Printer & Filament Used (Bring Your Own — Optional)

Any **220–256 mm+ FDM printer** and single-color **Matte Black PLA** will print TCGField cleanly. If you are starting fresh or upgrading from an older bed-slinger for zero-sanding, multi-color prints, this is the exact bundle we recommend:

| Item | Est. Price | Link / Notes |
| :--- | :--- | :--- |
| **Bambu Lab A1 Combo (256×256×256 mm + AMS Lite 4-Color)** | ~$359–$399 | [Bambu Lab US Store](https://us.store.bambulab.com/products/a1) — select **A1 Combo**. Full 256 mm bed prints the ~220 mm Duel Bridge frame in one seamless piece and adds flush 4-color inlays/logos with zero painting. |
| **Bambu Lab PLA Matte (1 kg Spools — RFID Auto-Load)** | ~$14–$20 / spool | [Bambu Lab US Store](https://us.store.bambulab.com/products/pla-matte) — best bundled with the printer. Recommended palette: **Charcoal** / **PLA Pure Absolute Black** (light-trapping matte-black body), **Ivory White** (LED diffuser & text), **Scarlet Red** (keycap accents), plus **PETG Matte Black** for heat parts. Full v3.4 Duel Bridge uses `~2.56–2.91 kg` core (`3.06 kg` all 18 Master plates). |
| *Amazon Matte PLA Alternatives* | ~$14–$20 / spool | [ELEGOO Matte PLA 1.75mm](https://www.amazon.com/s?k=ELEGOO+Matte+PLA+1.75mm+1kg) · [Overture Matte PLA 1.75mm](https://www.amazon.com/s?k=Overture+Matte+PLA+1.75mm+1kg) *(good value if not bundling with Bambu; cardboard spools may need a printed rim adapter for smooth AMS Lite spinning).* |

---

## Totals at a Glance

| Scenario | Tier Cost | Running Total |
| :--- | :--- | :--- |
| **Tier 1: Core Duel Bridge (zero soldering / zero iron)** | **$32.67** *(+$6.99 opt. rubber feet)* | **~$33** |
| **Tier 2: Drop-In 65W Power Hub (zero soldering / zero iron)** | **+$43.48** | **~$76** *(no separate wall brick needed!)* |
| **Tier 3: Embedded NFC + NeoPixel + Duel Console** | **+~$84–$88** *(+$8.99 opt. PBT caps)* | **~$160–$164** |
| **Bench Soldering Tools (Tier 3 only, if starting from scratch)** | **+~$40–$58** *(less any tools owned)* | — |
| **Optional Printer + 4× Matte PLA Bundle (Bambu A1 Combo)** | **+~$420–$480** | — |
