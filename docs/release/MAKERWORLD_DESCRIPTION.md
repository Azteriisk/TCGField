# TCGField v3.4 — Dual-Phone Tabletop Hologram Arena (Pepper's Ghost Bridge)

**TCGField** is an open-source, strictly **1v1**, dual-phone **Pepper's Ghost** tabletop hologram arena for **Yu-Gi-Oh!**, **Magic: The Gathering**, **Pokémon TCG**, **standard 52-card playing cards**, and **custom NFC card games**.

Two back-to-back 45° **8"×10" (1.9 mm) tempered glass** panes sit inside a 100% zero-support FDM bridge with a removable matte-black center blackout divider, slide-in lower glare baffles, and drop-in phone light-seal bezels. **Both phones sit screen-DOWN** in identical top cradles so Player 1 and Player 2 get symmetrical, eye-level holograms with zero peeking and ~6" (`150 mm`) of open playmat clearance underneath.

---

## Try the Free Live App Right Now (Zero Hardware or Physical Cards Needed)

- **Live Web App (PWA — iOS Safari & Android Chrome):** https://tcgfield.azterisk.net
- **Mirror (GitHub Pages):** https://azteriisk.github.io/TCGField/
- **No account, no App Store, zero setup:**
  - **All Cards Catalog:** Browse official Yu-Gi-Oh!, MTG, and Pokémon card artwork with game-specific filters (rate-limited, 24 cards/page cached) + tap any card for full stats and Oracle/effect text.
  - **Virtual Decks & 7 Starter Pre-Cons:** Jump straight into a match with *Yugi — Dark Spellcaster*, *Kaiba — Blue-Eyes Assault*, *Red Burn Aggro*, *Azorius Sky Control*, *Charizard Fire Strike*, *Blastoise Hydro Wave*, or *Homebrew Starter Deck* — or build your own virtual deck using the private upright **Hand / Deck / Tutor** drawer.
  - **Playing Card Theme & Color Studio:** Customize standard 52-card decks with 6 presets (including 4-color poker suits) and live color pickers reflected directly on the 3D hologram.
  - **NFC-Verified Owned Corner Seal:** Link physical NTAG215 sleeves to light up an emerald/gold corner shield badge across the catalog, virtual decks, and 3D hologram projection.
  - **1-Tap `READABLE` ↔ `45° GLASS` Toggle:** Flip the projection upright anytime for handheld play or testing without the bridge.
  - **Global Cloud `wss://` Relay Included:** Free-tier Cloudflare Workers relay (`wss://tcgfield-relay.azteriisk.workers.dev/ws`) pairs two phones or an ESP32-S3 console anywhere in the world — zero PC needed.

---

## Key Hardware & Optical Features (v3.4)

- **100% Zero-Support FDM Design** — every printable part fits a `256 × 256 mm` **Bambu Lab A1** bed (`<= 255 mm`).
- **Top-Side First-Surface Mirror Film Tip:** Wet-apply Rabbitgoo Silver static-cling film to the **top side** of each `1.9 mm` tempered glass pane (facing player/phone) for crisp, ghost-free reflections (`~0.4%` ghost) and clean eye-tracking parallax.
- **Zero-Glare Framing:** Removable grab-lip matte-black center blackout divider, slide-in `28_lower_glare_baffle` blades, and drop-in `31_phone_bezel_6p1in` / `32_phone_bezel_6p7in` bezels kill stray room/ceiling light leaks.
- **Captive M3 Hex-Nut Pockets:** Tier 1 and Tier 2 require **zero soldering iron** or brass heat-set inserts.
- **Tool-Free `Y = 0` Leg Dovetails:** Disassembles flat for travel packing + 5-second tool-free glass removal.
- **Optional Flat 45° Side Cheek Plates:** Slide-in blanks ideal for painting, vinyl decals, or community remixes.

---

## 3 Modular Hardware Tiers

1. **Tier 1 — Core Duel Bridge (Zero Soldering, ~$33):** Elevated dual-glass `/\` bridge (`262 × 444 × 394 mm`), plain card ledges, captive M3 hardware, voice/glass-tap card scanning, and full PWA support.
2. **Tier 2 — Drop-In 65W Power Hub (Zero Soldering, +$43.48):** Adds the ventilated `15_power_plenum` (`UGREEN X767` GaN hub) + hidden cheek/top-deck cable channels to keep both phones charged at 100% brightness.
3. **Tier 3 — Dual Mirrored Duel Consoles (+~$84–$88):** Mirrored P1 & P2 sliding-dovetail consoles with **ESP32-S3**, `1×` or `2×` **PN532 V3 NFC readers** (dual hardware I2C), **WS2812B** diffuser bars, **EC11** rotary dials, and silent **MX switches** + sculpted keycaps.
   - **1-Click Browser Firmware Installer:** Flash the ESP32-S3 straight from Chrome/Edge inside the live app (**PAIR → WebSocket / ESP32**) — plus on-device **`TCGField-Setup`** Wi-Fi captive portal (`http://192.168.4.1/`).

---

## Verified Bambu Lab A1 Print Specs (0.4 mm Nozzle, Textured PEI)

- **Layer height:** `0.20 mm` (`0.12 mm` for MX keycaps) | **Walls:** `3` | **Infill:** `15%` Gyroid (`20%` keycaps) | **Supports:** **OFF**
- **Calibration Coupon First:** Print `00_Calibration_Test` (~55 min) to confirm dovetail, M3 pocket, and glass tolerances before starting the main plates.
- **Core Tier 3 Build (`01–05` + `07` 6.1" bezels):** 15 plates · `81h 19m` · `2,906.8 g`
- **Full 18-Plate Master (`.3mf`):** `85h 32m` · `3,063.0 g`
- **Tier 1 Profile:** 12 plates · `72h 21m` · `2,558.8 g` PLA
- **Tier 2 Profile:** 13 plates · `78h 42m` · `2,818.5 g` (`2,302.4 g` PLA + `516.1 g` PETG)

Recommended filament: Matte/Absolute Black PLA for frame & consoles (absorbs stray glare), Matte Black PETG for the power plenum & top decks, Matte Ivory White PLA for LED diffusers, and Matte Scarlet Red PLA for MX keycaps.

---

## Source, BOM, Wiring & MIT License

- **Full Repo, Parametric Build123d CAD, Firmware & Guides:** https://github.com/Azteriisk/TCGField
- **Live PWA:** https://tcgfield.azterisk.net
- **Issues & Remixes:** https://github.com/Azteriisk/TCGField/issues
- **License:** MIT (Hardware, CAD, Firmware & Software)
