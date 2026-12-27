# TCGField

An open-source, dual-phone, eye-level **Pepper's Ghost** tabletop hologram arena for trading card games (Yu-Gi-Oh!, Magic: The Gathering, Pokémon TCG, 1v1 standard playing card games like War/Blackjack/Poker, and custom/homebrew NFC card games).

Two players sit across from each other with one elevated 3D-printed **dual-glass `/\` A-Frame bridge** between them. Two back-to-back 45° **1.9 mm tempered glass** panes (underside Silver static-cling film) with a removable matte-black center blackout divider let **both phones sit screen-DOWN** in identical top cradles — giving both players symmetrical eye-level holograms, zero peeking, and an open playmat underneath.

## Quick Start (Try Live on Your Phone or Locally — No Hardware Needed)

- **Live HTTPS PWA (GitHub Pages):** https://azteriisk.github.io/TCGField/ *(add to Home Screen on iOS Safari / Android Chrome)*
- **Vercel deploy ready:** [`vercel.json`](vercel.json) is preconfigured at the repo root (`vercel login && vercel --prod`).
- **Local dev server:**

```bash
cd app
npm install
npm run dev
```

Open the printed local URL in two browser tabs (using **2-Tab Local Test**) or on two phones on the same Wi-Fi (**Direct P2P + QR pairing**). Strictly **1v1** for now. Includes:
- **Field Instrument UI & Optical Black Arena:** Warm matte-bone drafting-bench lobby (`Space Grotesk` + `IBM Plex Mono`, interactive `/\` bridge cross-section schematic) paired with a pure `#000000` optical-black Three.js arena with corner-bracketed life counters, inline `-`/`+` steppers, floating damage deltas, and `ATK / DEF / ACT / CTR` triggers.
- **3D Model (`.glb`/`.gltf`), Animation & Custom FX/SFX Foundation:** Attach optional `.glb`/`.gltf` models (URL or local file preview), map `idle` / `summon` / `attack` / `defend` / `activate` / `counter` animation clips, pick from **8 GLSL/procedural VFX presets** (`portal-vortex`, `ring-burst`, `beam-lance`, `slash-arc`, `lightning-strike`, `shield-hex`, `arcane-pulse`, `flame-nova`), and pair **9 procedural Web Audio SFX presets** or custom `.mp3`/`.wav` URLs per card or per `game.json`.
- **Synced User Card Library (IndexedDB):** Auto-captures every scanned/summoned card, groups by game & custom categories, caches API metadata (`ygoprodeck`, `scryfall`, `pokemontcg`, `playing-cards`, `custom`), supports peer sync + JSON backup, and pairs/remaps/unlinks NTAG215 NFC UIDs right inside the library UI.
- **1-Second Burst Glass-Tap Scanner:** Voice-triggered camera burst with `150 ms` white illumination pulse, `1.41×` 45° perspective unwarp, artwork-vs-back detection, and offline 64-bit perceptual-hash matching (plus photo upload fallback for testing without a webcam).
- **Parallax Window (Beta):** Opt-in (default OFF) selfie-camera off-axis Kooima frustum head tracking using native `FaceDetector` or an offline YCbCr centroid fallback; automatically pauses during 1-second scan bursts.

## Repository Layout

```text
TCGField/
├── app/                     # Dual-phone PWA + Three.js hologram engine (Phase 1–2)
├── cad/                     # Parametric Build123d v3.3 Duel Bridge & side-plate template (Phase 3)
├── firmware/                # ESP32-S3 + Dual-PN532 NFC + WS2812B client (Phase 5 planned)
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
    └── ARCHITECTURE.md      # Optics, drop-in 65W power hub, sync protocol, Library & Parallax Beta
```

## Documentation

- [Build Guide (`docs/BUILD_GUIDE.md`)](docs/BUILD_GUIDE.md)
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
