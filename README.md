# TCGField

An open-source, strictly **1v1**, dual-phone, eye-level **Pepper's Ghost** tabletop hologram arena for trading card games (Yu-Gi-Oh!, Magic: The Gathering, Pokémon TCG, standard playing cards, and custom NFC card games).

Two players sit across from each other with one elevated 3D-printed **dual-glass `/\` A-Frame bridge** between them. Two back-to-back 45° **1.9 mm tempered glass** panes (**top-side first-surface Silver static-cling film**, eliminating ghosting) with a removable matte-black center blackout divider, slide-in lower ceiling-glare baffles, and drop-in phone light-seal bezels let **both phones sit screen-DOWN** in identical top cradles — giving both players symmetrical eye-level holograms, zero peeking, and an open playmat underneath.

![TCGField 3D Optical Loop — Dual-Sided Pepper's Ghost Arena](docs/release/tcgfield_optical_loop.gif)

### Rendered Optical Simulation Showcase (Cycles, Physical Luminance)

| Hero Tabletop (`50 lux`) | Player 1 Eye-Level (`200 lux`, Top-Side Film) | Player 2 Eye-Level (`200 lux`, Top-Side Film) |
| :---: | :---: | :---: |
| ![Hero tabletop 50 lux](cad/renders/04_hero_tabletop_50lux_topside.png) | ![P1 eyeball 200 lux](cad/renders/01_eyeball_P1_200lux_topside_film.png) | ![P2 eyeball 200 lux](cad/renders/06_eyeball_P2_200lux_topside_film.png) |

## Quick Start (Live PWA — No Hardware Required)

- **Live HTTPS PWA:** https://tcgfield.azterisk.net *(Vercel production; GitHub Pages mirror: https://azteriisk.github.io/TCGField/)*
- **Local dev server:**

```bash
cd app
npm install
npm run dev
```

### What's Inside the Live App
- **3D Hologram Console OS:** Full floating 3D menu system (`PLAY LOCAL`, `PLAY ONLINE`, `CARD LIBRARY`, `SETTINGS`), `0.24 s` carousel swoosh on dial rotation, Victory gold particle surge, Low-LP danger heartbeat (`≤ 25%` LP), and upright auto-hiding touch dock.
- **Anime-Style Rolling 3D LP Counter & Signature VFX:** Digits and fighting-game health bars roll smoothly (`0.55 s`) with Duel-Disk ticks and giant floating `-2000`/`+1000` popups. Iconic cards trigger curated 3D shaders and audio (*Dark Magician*, *Blue-Eyes*, *Red-Eyes*, *Mirror Force*, Egyptian Gods, *Charizard*, *Pikachu*, *Blastoise*, *Lightning Bolt*, *Counterspell*, *Raigeki*).
- **True 1v1 Multi-Game Rules & 1-Tap `DEMO DUEL`:**
  - **Yu-Gi-Oh!:** Exact **Duel Clash Preview** math (`OPP -500 LP · KO`, `YOU -1500 LP · RECOIL`, `ATTACK SET CARD · ???`), hidden Set card privacy, Trap reaction windows, **`÷2 LP` (`PAY HALF LP`)** (`Math.ceil(lp / 2)`), dual Graveyard browser + Revive, Tokens, LIFO Chain Stack, and `DEMO DUEL` (*Dark Magician + Set Mirror Force vs Blue-Eyes*).
  - **Magic: The Gathering:** Multi-creature board, Instant → GY without overwriting, Flying/Trample/Lifelink/Vigilance/Deathtouch, **Commander Damage tracker (`21` lethal)**, and `DEMO DUEL` (*Shivan Dragon vs Serra Angel*).
  - **Pokémon TCG:** Active + Bench, Attach Energy, Evolution preserving damage, Poison/Burn Checkup, **Weakness `×2` & Resistance `-20` math**, Prize counter, and `DEMO DUEL` (*Charizard + Pikachu vs Blastoise*).
  - **Standard Playing Cards:** Shuffled 52-card shoe, War tie-pot, Blackjack Soft/Hard Aces with hidden hole cards.
- **All Cards Catalog, NFC-Verified Owned Seal & Virtual Decks (Play Without Physical Cards):**
  - **3-Tab Library (`My Collection` | `All Cards` | `Virtual Decks`):** Browse official Yu-Gi-Oh!, Magic: The Gathering, and Pokémon TCG artwork with game-specific filters, **24-card viewport-gated pagination**, 10-minute caching, polite rate limiting, and a full-resolution **Card Detail Inspector** modal.
  - **NFC-Verified Owned Corner Seal (2D & 3D):** Cards linked to an NTAG215 sleeve automatically display an emerald/gold shield badge across the catalog, collection, virtual decks, private hand tray, and 3D hologram projection.
  - **Virtual Decks & 1-Click Starter Pre-Cons:** Seven ready-made starter decks (*Yugi*, *Kaiba*, *Red Burn*, *Azorius Sky Control*, *Charizard*, *Blastoise*, plus *Homebrew Starter*) with advisory legality hints and a private, un-mirrored Arena **Hand / Deck / Tutor** drawer.
  - **Playing Card Deck Theme & Color Studio:** Standard 52-card decks skip deck-building and instead offer 6 optical presets (*Field Instrument*, *Casino Royal*, *Cyber Neon*, *Emerald Felt*, *Midnight Gold*, *Ice Crystal*), custom stock/ink/trim/back color pickers, and a 4-color suit toggle applied live in the 3D hologram.
  - **1-Tap `READABLE` ↔ `45° GLASS` Toggle:** Switch the hologram canvas upright from the bottom dock anytime you test or demo without the 45° glass bridge.
- **NFC Tag Station, Decklist Import & Non-NFC Input Modes:**
  - **4 Input Modes:** `NFC Tags`, `Voice Cues` (auto-armed mic triggers), `Glass Scan` (projected `63:88` cyan alignment brackets + 1-tap burst scan), and `Touch / Manual`.
  - **Batch NFC Tag Station & Rapid NFC Sweep:** Import **`.ydk` Yu-Gi-Oh! passcodes** or plain-text MTG/Pokémon decklists into IndexedDB, then tap sleeved tags one by one to bind and auto-advance hands-free. Mid-game taps on unassigned tags open the bind prompt directly.
  - **Compressed P2P Invite Links & Direct Gestures:** Native `deflate-raw` WebRTC offer/answer links (`Share Invite Link`), optional `40M ROUND` / `60S TURN` shot clock, horizontal glass swipe (dial/carousel), and double-tap (180° flip / confirm).

## Tier 3 ESP32-S3 Setup — Zero Developer Tools Required

1. **1-Click Browser Firmware Installer (`ESP Web Tools`):**
   - Open https://tcgfield.azterisk.net in Chrome/Edge → **PAIR** → **WebSocket / ESP32** → **Configure ESP32-S3 Wi-Fi & Room (USB)** → **`Install / Update ESP32-S3 Firmware (USB)`**.
2. **3 Zero-Reflash Ways to Set Up or Update Wi-Fi:**
   - **Phone-Only Captive Portal:** First boot (or `15 s` after missing Wi-Fi, or holding **`BOOT`** for `3 s`) opens **`TCGField-Setup`** (`http://192.168.4.1/`) with a 2.4 GHz network scanner. Anytime after connecting, revisit **`http://<ESP32_IP>/`** to update credentials.
   - **Browser USB Setup:** Save SSID, password, relay IP/port, and room code directly from the Pairing dialog via Web Serial (stored strictly in onboard ESP32 NVS flash).
   - **Interactive CLI:** `python firmware/setup_console.py` (auto-detects COM port & PC LAN IP; supports `--status`, `--portal`, `--reset-wifi`, `--flash`).
3. **Live Free Cloud `wss://` Relay (Zero PC Required):**
   - Default hosted endpoint: **`wss://tcgfield-relay.azteriisk.workers.dev/ws`** (Cloudflare Workers Free Tier + SQLite Durable Objects, source in `relay-worker/`).
   - Optional local LAN fallback: `node firmware/relay.mjs`.

## Repository Layout

```text
TCGField/
├── api/
│   └── card-img.js          # Vercel allowlisted image proxy for native WebGL card textures
├── app/                     # Dual-phone PWA + Three.js Hologram Console OS
│   └── public/firmware/     # Prebuilt ESP32-S3 binaries + ESP Web Tools manifest.json
├── cad/                     # Parametric Build123d v3.4 Duel Bridge, Cycles optical sim & Bambu A1 .3mf scripts
│   └── renders/             # Optical demo stills, 1440p/portrait loops & Blender scripts
├── firmware/                # ESP32-S3 + Dual-PN532 NFC + WS2812B PlatformIO project
│   ├── src/wifi_portal.*    # On-device TCGField-Setup captive portal & live HTTP config page
│   ├── relay.mjs            # Zero-dependency RFC 6455 LAN WebSocket relay
│   └── setup_console.py     # Interactive cross-platform Wi-Fi & relay setup CLI
├── games/                   # Pluggable game definitions & JSON schema (yugioh, mtg, pokemon, playing-cards, custom)
├── relay-worker/            # Cloudflare Workers Free-Tier wss:// relay (SQLite Durable Objects)
└── docs/                    # Build Guide, BOM, Wiring, Print Guide, Architecture & release pack (incl. showcase GIF)
```

## Documentation

- [Build Guide (`docs/BUILD_GUIDE.md`)](docs/BUILD_GUIDE.md)
- [3D Print & Plate Guide (`docs/PRINT_GUIDE.md`)](docs/PRINT_GUIDE.md)
- [Tier 3 ESP32-S3 Wiring Guide (`docs/WIRING.md`)](docs/WIRING.md)
- [Firmware README (`firmware/README.md`)](firmware/README.md)
- [Bill of Materials (`docs/BOM.md`)](docs/BOM.md)
- [Build Roadmap (`docs/ROADMAP.md`)](docs/ROADMAP.md)
- [Technical Architecture (`docs/ARCHITECTURE.md`)](docs/ARCHITECTURE.md)
- [CAD README (`cad/README.md`)](cad/README.md)
- [MakerWorld Release Pack (`docs/release/`)](docs/release/)

## Core Hardware Tiers (Zero-Support FDM, `<= 255 mm` Bed Limit)

1. **Tier 1 — Core Duel Bridge (Zero Soldering, ~$33):** Elevated dual-glass `/\` bridge (`262 × 444 × 394 mm`) with plain card ledges, captive M3 hex nuts, grab-lip center blackout divider, **both phones screen-down**, and voice/glass-tap scanning.
2. **Tier 2 — Drop-In 65W Power Hub (Zero Soldering, +$43.48):** Adds the full-width `15_power_plenum` (`UGREEN X767` GaN hub, detachable AC cord), enclosed right-cheek USB-C chimneys, and hidden top-deck lay-in channels.
3. **Tier 3 — Dual Mirrored Duel Consoles (+~$84–$88):** Swaps in mirrored P1 & P2 sliding-dovetail consoles (`1×` or `2×` PN532 V3 NFC readers on ESP32-S3 dual hardware I2C, `2×` WS2812B diffuser bars, `2×` EC11 rotary dials, `4×` silent MX switches + sculpted keycaps) powered via a single `2 ft` USB-A → USB-C lead off Tier 2.

## License

Released under the [MIT License](LICENSE).
