# TCGField — Build & Production Roadmap

## Phase 0 — Zero-Dollar Physics & Focus Test
- [ ] Prop two clear glass/plastic panes back-to-back at 45° (`/\`) with a matte-black divider card between them.
- [ ] Place both Phone 1 and Phone 2 above their respective panes (both screen **DOWN**) displaying bright cyan/amber shapes on pure `#000000`.
- [ ] Confirm Player 1 sees only Phone 1 and Player 2 sees only Phone 2 from seated height.
- [ ] Measure **front-camera minimum focus distance** (test 4", 5", and 6") when tapping a trading card flat onto the 45° glass. Record this dimension for CAD.
- [ ] Verify indoor readability with room lights on (baseline before applying reflective window film).

## Phase 1 — Dual-Phone Sync & Three.js Hologram Engine (`app/`)
- [x] Scaffold Vite 6 + React 19 + TypeScript 5.8 + Three.js PWA (`vite-plugin-pwa`, zero App Store installs required; works on iOS Safari & Android Chrome).
- [x] Implement transport layer: `DirectP2PTransport` (serverless WebRTC over local Wi-Fi), `SameDeviceTransport` (`BroadcastChannel` two-tab dev mode), and `WebSocketTransport` (`ws://`/`wss://` relay for phones + ESP32-S3).
- [x] Load pluggable game definitions from `games/*/game.json` (`yugioh`, `mtg`, `pokemon`, `playing-cards`, `custom-template` validated against `games/schema.json`).
- [x] Implement `Screen Wake Lock API`, pure `#000000` OLED canvas, mirrored transforms, and opposite-angle cameras (`P1` front vs. `P2` opposite/incoming).
- [x] Add live QR scanner inside `PairingDialog` for one-tap side-by-side phone pairing (`BarcodeDetector` + copy/paste fallback).
- [x] Build reusable procedural GLSL hologram shader VFX (optical scanlines, Fresnel edge glow, precision astrolabe emitter ring, projection cone, kinetic attack lance, elastic summon pop-in, shield wave, screen shake, floating life deltas, and procedural Web Audio MX-switch SFX).

## Phase 2 — Voice-Triggered Scanner, Card Library & Parallax Window (`app/`)
- [x] Implement keyword listener driven by the active game's `voiceTriggers` (e.g., `"I play"`, `"I attack with"`, `"I defend with"`, `"I activate"`, `"you just activated"`).
- [x] Transition room state `IDLE → SCANNING` (~1.0–1.5 s burst only — zero always-on camera heat/throttling).
- [x] Wake front camera briefly with a white screen illumination pulse and unwarp the fixed 45° trapezoid (`1 / cos(45°) ≈ 1.41×`, plus photo upload fallback for devices without a camera).
- [x] Auto-detect card artwork vs. card back (`artScore` heuristic) and broadcast `SCAN_RESULT` for peer arbitration.
- [x] Route card lookup through the active game adapter (`ygoprodeck`, `scryfall`, `pokemontcg`, `playing-cards`, or `custom`) with offline library fallback and 64-bit perceptual-hash matching.
- [x] **Synced User Card Library:** Local-first IndexedDB store that automatically adds every scanned/summoned card (camera/voice or NFC), separates cards by **game** + user-defined **categories**, links and caches **game API metadata** for offline summons (with refresh), supports **binding, remapping, or removing NFC tag UIDs** right inside the library UI (manual, `Listen Tap` ESP32, or Web NFC), and syncs via peer `LIBRARY_SYNC` + JSON export/import.
- [x] **Parallax Window (Beta):** Toggleable (default OFF) selfie-camera off-axis Kooima frustum head tracking using native `FaceDetector` + offline YCbCr centroid fallback + One-Euro smoothing, pausing automatically during 1-second card-scan bursts.
- [x] **Industrial Dark UI, 5-Tier 3D Card Visuals, Custom Dark Deck & 1v1 Rules Engine:** Matte-carbon dark mode (`#111110` / `#1A1A18` / `#F2EFE9` / `#FF5422`), 5-tier card visual cascade with CORS-safe 3D card projection (`images.ygoprodeck.com`), custom dark Field Instrument 52-card + Joker vector deck, editable card descriptions in `ActionDialog` & `LibraryDialog`, and `rulesEngine.ts` tracking turn/step, ATK/DEF 90° rotation, graveyards, battle math, and trigger prompts.
- [x] **Upright Console Workspaces & 2-Player Arena Polish:** Pre-mount `01 SETUP` (Pair Phones, Mount Mode, Pre-Flight readiness strip), full-page `02 LIBRARY` grid + quick custom card creator, `03 STATS` match telemetry & ledger (`matchStats.ts` IndexedDB), `ExitMatchDialog` (concession override, Save & Rematch, Save & View Stats), dual-player card readouts, `YOUR TURN` / mirrored `.ruling-banner` / `.victory-banner`, `UNDO` stack, `VIEW: MINE / OPP`, shuffled 52-card `DRAW` shoe, multi-attack move buttons, and full `CONSOLE_INPUT` wiring.
- [x] **ESP32-S3 Tier 3 Firmware Draft (`firmware/`):** Complete PlatformIO draft (dual hardware I2C PN532 readers, FastLED split P1/P2 diffuser strips capped at `450 mA`, quadrature EC11 encoders, debounced MX short/long press, WebSocket auto-reconnect, and Serial bench-test CLI) with GitHub Actions compile CI (`.github/workflows/firmware-ci.yml`).
- [x] **Maker Prep & Player Customization Pack:** Persistent IndexedDB `.glb`/audio asset store (`assetStore.ts`), in-browser Custom Game Cartridge Builder (`GameBuilderDialog.tsx`), one-scan QR join links (`?room=&seat=&game=&mode=`), `CAL` `202 × 252 mm` optical calibration overlay, OG/social meta tags, Tier 3 SVG wiring schematic (`docs/WIRING.md`), print & plate guide (`docs/PRINT_GUIDE.md`), and 1:1 SVG artwork/felt template (`docs/templates/side_plate_and_felt_1to1.svg`).
- [x] **All Cards Catalog, NFC-Verified Owned Seal & Virtual Decks:** 3-tab library (`My Collection` | `All Cards` | `Virtual Decks`), game-specific filters, rate-limited 24-card viewport-gated pagination + 10-minute cache, full-res **Card Detail Inspector**, emerald/gold **NFC-Verified Owned** corner shield (2D & 3D hologram), **6 one-click 20-card Starter Pre-Con Decks**, advisory deck validation badges, private un-mirrored Arena **Hand / Deck / Tutor** drawer, and 1-tap **`READABLE` ↔ `45° GLASS`** toggle.
- [x] **Live Hosted Cloud `wss://` Relay & 1-Click ESP32-S3 Browser Installer:** Deployed `relay-worker/` on Cloudflare Workers Free Tier (`wss://tcgfield-relay.azteriisk.workers.dev/ws`), bench-tested live ESP32-S3 on `COM3` end-to-end with the live PWA (zero PC relay), added `TCGField-Setup` Wi-Fi captive portal, Web Serial setup, and bundled `ESP Web Tools` binaries under `app/public/firmware/`.

## Phase 3 — Parametric CAD Design (`cad/` — v3.3 Verified)
- [x] Build Duel Bridge parametrically in Build123d (`cad/params.py`, `cad/duel_bridge.py`, `cad/side_faceplate.py`, `cad/calibration_coupon.py`, `cad/mx_keycap.py`, `cad/tier1_card_ledge.py`) with zero collisions, zero near-miss gaps, and all printable parts `<= 255 mm` for Bambu Lab A1 beds.
- [x] Generate separate **3-tier export packs**: **Tier 1** (`exports/tier1/`, core bridge + plain ledges, zero power/controls/NFC), **Tier 2** (`exports/tier2/`, power plenum + cable routes only, zero controls/NFC), and **Tier 3** (`exports/tier3/`, full dual consoles + Dual-PN532 NFC + LEDs; `25` solids / `23` printable).
- [x] Design universal phone cradles (`158 × 60 mm` aperture, `42 mm` `+X` 90° USB-C slot) with felt-tape clearance & retainer lips so face-down phones cannot slip.
- [x] Eliminate print supports across the entire bridge: rounded Gothic-arch legs (`0.54%` overhang upright), 45° peaked outer pier pockets & AC roofs, upright top decks (`0.67%` overhang) with flat slide-in **`27_glare_visor`** blades, debossed face-down NFC console faceplates (`0.97%` overhang), and grab-lip **`10_center_blackout_divider`** (`14 mm` proud w/ `+Y` finger-hook lip, `0.00%` overhang flat).
- [x] Apply FDM-safe consumer rounding (2D fillets + ruled-loft 45° top chamfers) across consoles, card ledges, top decks, sled legs (rounded Gothic arch, pill sled slots & ballast pockets, inner/outer sled chamfers, seamless rounded outer piers), and exposed cheeks.
- [x] Add **tool-free `Y = 0` leg dovetails** for flat travel storage plus built-in 45° side rails ready for the **optional flat slide-in plate (`29_side_faceplate_blank`, `0.00%` overhang)** for painting, stickers, or user remixes (cheeks stay open by default).
- [x] Elevate bridge ~7" (`150 mm` clear under-arch) with hidden internal cable routes: full-width **`15_power_plenum`** sized for **UGREEN `X767` 65W desktop hub (`73 × 69 × 29 mm`)**, enclosed cheek chimneys, and sealed top-deck lay-in channels for **2 ft 90° USB-C** leads.
- [x] Package mirrored Tier 3 **Duel Consoles** with ESP32-S3 bay, raised **Dual-PN532 V3 NFC** pedestals (`2.4 mm` card-to-antenna), EC11 underside anti-rotation rails, WS2812B backing wall (`5.8 mm` diffusion gap), and **3 bespoke sculpted face-down MX keycaps** (`24_mx_keycap_action`, `25_mx_keycap_phase`, `26_mx_keycap_blank`).
- [x] Use **captive M3 hex-nut pockets** so **Tier 1 + Tier 2 require zero soldering iron** (only the included 2.5 mm Allen key).
- [x] Automatable Bambu Lab A1 CLI `.3mf` pipeline (`cad/bambu_a1_slice.mjs`), Project/Master `.3mf` sync (`cad/sync_bambu_projects.mjs`, unified 16-plate Master `81h 46m` / `2,935.1 g`), face-down `01_calibration_coupon` orientation (`rotX180`, zero floating islands), and MakerWorld release pack (`docs/release/` BOM PDF, Assembly & Wiring Guide PDF, and 12 4:3 CAD studio renders).
- [ ] Print `01_calibration_coupon.stl` + `24_mx_keycap_action.stl` and verify real-world caliper tolerances before printing the full frame.

## Phase 4 — Multi-Color Print & Tier 1 Playtest
- [ ] Print matte-black structural frame and multi-color accents face-down on textured PEI plate (no sanding/painting).
- [ ] Measure the **1.9 mm 8"×10" tempered glass** with calipers, wet-apply the **Rabbitgoo Silver static-cling film** to the **underside** of Pane #2 (leaving Pane #1 bare clear glass), and film a **bare glass vs. filmed glass** indoor lighting comparison.
- [ ] Assemble with **captive M3 hex nuts & black socket-head screws** (zero soldering iron), adhesive felt/velvet tape, and silicone rubber table feet.
- [ ] Run a full 1v1 unmodified-card duel with a friend and note any lighting/focus/voice-trigger tweaks.

## Phase 5 — Tier 2 Power Hub, Tier 3 Duel Console & Custom Games (`firmware/`, `app/`)
- [ ] Drop the **UGREEN `X767` 65W hub** into the ventilated base bay and route the two **2 ft 90° USB-C cables** up the hollow pillars.
- [ ] Verify both phones stay charged at max OLED brightness with zero thermal dimming during a 20-minute duel.
- [ ] Solder **ESP32-S3 + `1×` or `2×` PN532 V3 (dual hardware I2C `Wire`/`Wire1`, zero mux chips) + 2× WS2812B strips (daisy-chained via 330Ω resistor) + 2× EC11 rotary encoders + 4× MX mechanical switches** into the mirrored consoles, connected to the hub's **`USB-A` port** via one `2 ft` USB-A → USB-C cable.
- [ ] Connect ESP32-S3 as Client #3 (`esp32-pad`) to the same WebSocket room and test silent night-mode `CONSOLE_INPUT` controls alongside voice triggers.
- [ ] Build the **Custom Card Creator** UI in `app/` integrated with the **Synced User Card Library**: photograph a custom/kid-drawn card, assign stats + VFX theme, and bind/remap/remove NTAG215 sleeve UIDs directly from the library.

## Phase 6 — Filming & Open-Source Release
- [ ] Structure video arc: (1) No-solder 1v1 anime duel, (2) Indoor beam-splitter comparison & optical explainer, (3) Modular power + soldered NFC pad + making a custom card game from scratch.
- [ ] Publish open-source repo, game JSON guide, BOM, and printable STLs (MakerWorld / Printables).
