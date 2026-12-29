# TCGField

An open-source, dual-phone, eye-level **Pepper's Ghost** tabletop hologram arena for trading card games (Yu-Gi-Oh!, Magic: The Gathering, Pokémon TCG, 1v1 standard playing card games like War/Blackjack/Poker, and custom/homebrew NFC card games).

Two players sit across from each other with one elevated 3D-printed **dual-glass `/\` A-Frame bridge** between them. Two back-to-back 45° **1.9 mm tempered glass** panes (**top-side first-surface Silver static-cling film**, eliminating ghosting) with a removable matte-black center blackout divider, slide-in lower ceiling-glare baffles, and drop-in phone light-seal bezels let **both phones sit screen-DOWN** in identical top cradles — giving both players symmetrical eye-level holograms, zero peeking, and an open playmat underneath.

![TCGField v3.4 — Dual-Phone 1v1 Hologram Arena](docs/release/pictures/01_Hero_Full_Assembly.png)

## Quick Start (Try Live on Your Phone or Locally — No Hardware Needed)

- **Live HTTPS PWA (Custom Domain):** https://tcgfield.azterisk.net *(Vercel production; GitHub Pages mirror: https://azteriisk.github.io/TCGField/)*
- **Local dev server:**

```bash
cd app
npm install
npm run dev
```

Open the printed local URL in two browser tabs (**2-Tab Local Test**), scan a **One-Scan Join QR** link (`?room=&seat=&game=&mode=`), or pair two phones on the same Wi-Fi (**Direct P2P + QR pairing**). Strictly **1v1** for now. Includes:
- **Industrial Dark Instrument UI & Upright Console:** Matte anodized carbon (`#111110` / `#1A1A18`), warm bone ink (`#F2EFE9`), and International Vermilion (`#FF5422`) across **`01 SETUP`** (Pre-Flight readiness strip, upright pairing, mount mode), **`02 LIBRARY`** (2-column grid + custom card creator + NFC tag management), and **`03 STATS`** (local IndexedDB match telemetry, win-rate bars, leaderboard, and expandable ruling-log ledger).
- **5-Tier 3D Card Visuals, Dark Standard Deck & 1v1 Rules Engine:** Resolves `3D animated → 3D static → real full API card graphic → enhanced scan → reconstructed card with text` (CORS-safe 3D HTML layer for YGOProDeck), custom dark Field Instrument 52-card + Joker vector deck, dual side-by-side P1/P2 card readouts, `UNDO` stack, `VIEW: MINE / OPP`, shuffled 52-card `DRAW` shoe, mirrored `.ruling-banner` / `.victory-banner`, `ExitMatchDialog` (concession override + `Save & Rematch`), and `CAL` `202 × 252 mm` optical calibration overlay.
- **Custom Game Cartridge Builder & Offline Media Storage:** Create/edit/export/import custom `game.json` cartridges right in the browser (`+ NEW GAME`), and persist uploaded `.glb`/`.gltf` 3D models & custom audio clips offline in IndexedDB (`idb-asset://`).
- **Synced User Card Library (IndexedDB):** Auto-captures every scanned/summoned card, groups by game & custom categories, caches API metadata (`ygoprodeck`, `scryfall`, `pokemontcg`, `playing-cards`, `custom`), supports peer sync + JSON backup, and pairs/remaps/unlinks NTAG215 NFC UIDs right inside the library UI.
- **1-Second Burst Glass-Tap Scanner & Parallax Window (Beta):** Voice-triggered camera burst with `150 ms` white illumination pulse, `1.41×` 45° unwarp, artwork-vs-back detection, and offline 64-bit perceptual-hash matching, plus optional (default OFF) selfie-camera off-axis head tracking.

## Repository Layout

```text
TCGField/
├── app/                     # Dual-phone PWA + Three.js hologram engine (Phase 1–2)
├── cad/                     # Parametric Build123d v3.4 Duel Bridge, Cycles optical sim & Bambu A1 .3mf scripts
├── firmware/                # ESP32-S3 + Dual-PN532 NFC + WS2812B PlatformIO draft (CI compile-checked)
├── games/                   # Pluggable game definitions & JSON schema
│   ├── schema.json          # Schema for built-in and custom TCGField games
│   ├── yugioh/game.json     # Yu-Gi-Oh! starter config (YGOProDeck API)
│   ├── mtg/game.json        # Magic: The Gathering starter config (Scryfall API)
│   ├── pokemon/game.json    # Pokémon TCG starter config (Pokémon TCG API)
│   ├── playing-cards/       # 1v1 standard 52-card deck games (War, Blackjack, Poker, Gin Rummy, Cribbage)
│   └── custom-template/     # Starter homebrew / kid-drawn NFC card game template
└── docs/
    ├── BUILD_GUIDE.md       # Step-by-step build guide, community links & kit interest
    ├── BOM.md               # Finalized US Bill of Materials (Tier 1, Tier 2, Tier 3, Tools)
    ├── ROADMAP.md           # Phase 0–6 build & video production roadmap
    ├── ARCHITECTURE.md      # Optics, drop-in 65W power hub, sync protocol, Library & Parallax Beta
    └── release/             # MakerWorld release pack: BOM PDF, Assembly Guide PDF & 4:3 CAD renders
```

## Documentation

- [Build Guide (`docs/BUILD_GUIDE.md`)](docs/BUILD_GUIDE.md)
- [3D Print & Plate Guide (`docs/PRINT_GUIDE.md`)](docs/PRINT_GUIDE.md)
- [MakerWorld Release Pack (`docs/release/` — BOM PDF, Assembly & Wiring PDF, 4:3 CAD renders)](docs/release/)
- [1:1 Side-Plate & Felt Pad Template (`docs/templates/side_plate_and_felt_1to1.svg`)](docs/templates/side_plate_and_felt_1to1.svg)
- [Tier 3 ESP32-S3 Wiring Guide (`docs/WIRING.md`)](docs/WIRING.md)
- [Bill of Materials (`docs/BOM.md`)](docs/BOM.md)
- [Build Roadmap (`docs/ROADMAP.md`)](docs/ROADMAP.md)
- [Technical Architecture (`docs/ARCHITECTURE.md`)](docs/ARCHITECTURE.md)
- [CAD README & Print Orientations (`cad/README.md`)](cad/README.md)
- [Game Config Schema (`games/schema.json`)](games/schema.json)

## Core Tiers (Zero-Support FDM, `<= 255 mm` Bed Limit)

All three tiers ship built-in 45° cheek rails for the optional flat slide-in side plate (`29_side_faceplate_blank`, great for painting, stickers, or custom remixes; cheeks stay open by default):

1. **Tier 1 — Core Duel Bridge (Zero Soldering / Zero Iron, ~$33):** Elevated dual-glass `/\` bridge (`262 × 444 × 394 mm`) with plain card ledges, captive M3 hex nuts, grab-lip center blackout divider, **both phones screen-down**, and voice-triggered glass-tap scanning. Zero power hub, zero physical controls/NFC.
2. **Tier 2 — Drop-In 65W Power Hub (Zero Soldering / Zero Iron, +$43.48):** Adds the full-width `15_power_plenum` (`UGREEN X767` GaN hub, detachable AC cord), enclosed right-cheek USB-C chimneys, and hidden top-deck lay-in channels to fast-charge both phones. Keeps plain card ledges (zero physical controls/NFC).
3. **Tier 3 — Dual Mirrored Duel Consoles (+~$84–$88):** Swaps in mirrored P1 & P2 sliding-dovetail consoles (`1×` or `2×` PN532 V3 NFC readers on ESP32-S3 dual hardware I2C `Wire`/`Wire1`, `2×` WS2812B LED diffuser bars, `2×` EC11 rotary dials, `4×` silent MX switches + sculpted face-down keycaps) powered by a single `2 ft` USB-A → USB-C lead off Tier 2.

## License

Released under the [MIT License](LICENSE).
