# TCGField — Technical Architecture

## 1. Dual-Glass Back-to-Back `/\` ("A-Frame") Pepper's Ghost Optics

Two flat **`1.9 mm` tempered glass panes (`202 × 252 mm`, Portrait — both panes from the `$10` 2-pack)** with neutral **Silver static-cling mirror film** applied to each **top-side (first-surface, player/phone-facing) face** sit back-to-back at **45° (`/\`)** inside a symmetrical elevated matte-black bridge (~7" open playmat clearance underneath). **Both phones sit screen-DOWN in the top hood**, giving Player 1 and Player 2 **100% identical viewing angles** and preventing either player from peeking directly at a glowing phone screen. *(Verified via zero-adaptive-lighting Blender Cycles raytracing in `cad/renders/`: top-side film reduces double-image ghost from `~14%` underside to `~0.4%`, and provides a 12× brighter face reflection for Parallax eye tracking.)*

```text
    [ Phone 1 — Screen DOWN ]   │   [ Phone 2 — Screen DOWN ]
                │               │               │
                ▼               │               ▼
  P1 ──►      ╱  (Pane 1, 45°)  │  (Pane 2, 45°)  ╲      ◄── P2
              ▲                 │                 ▲
        [ P1 Console ]   [Blackout Sheet]   [ P2 Console ]
```

- **Zero cross-talk & higher indoor contrast:** A removable **`1.5 mm` matte-black PLA center divider** slides straight down between the two panes at `Y = 0`, giving *both* players a pitch-black void behind their hologram (pull it out anytime for see-through mode).
- **Zero peeking & zero ceiling-light leaks (v3.4):** Trimmed **`14 mm`** front/rear glare visor lips (`27_glare_visor`) raise tall-player viewing height to `Z_eye ≈ 496 mm` (`19.5"`). Slide-in **`28_lower_glare_baffle`** blades (`|Y| = 182 mm`, `Z = 176..226 mm`) kill the bottom glass ceiling reflection, drop-in **phone light-seal bezels** (`31_phone_bezel_6p1in` / `32_phone_bezel_6p7in`, `1.8 mm` flat) seal side cradle gaps while keeping phone backs open to air, and `16_power_plenum_lid` vents are trimmed (`48 mm → 34 mm`) strictly over the black UGREEN X767 brick.
- **Indoor brightness:** Neutral Silver static-cling mirror film (`~20% VLT`, `~55% VLR`, glue-free) on each pane's top side delivers `~468 nits` on an `850 nit` iPhone 15 Pro OLED (`~301:1` contrast even at `500 lux` bright game-store lighting). *(Underside mount remains optional if scratch-proof card tapping is preferred over `~0.4%` ghost.)*
- **Invisible black:** On OLED screens, `#000000` emits zero light, leaving only the glowing monster, attack VFX, and un-mirrored stat HUD floating upright at eye level.
- **Focus clearance:** **~128 mm (`5.05"`)** vertical glass-to-phone distance keeps fixed-focus selfie cameras sharp during per-player glass-tap scans.

### v3.4 A-Frame Reference Dimensions (Locked In)
- **Optic panes:** **2× 8" × 10" Portrait** (`202 mm` wide × `252 mm` 45° slope, `1.9 mm` tempered glass + `~0.15 mm` film → **`2.45 mm`** CAD retention groove; do not cut tempered glass).
- **Separate 3-tier hardware packs (all 0-collision, 0-support FDM, `<= 255 mm` Bambu Lab A1 bed):**
  - **Tier 1 (`exports/tier1/`):** **`262 × 444 × 394 mm`**, `21` solids (`19` printable + `2` ref glass), **`5,423.3 cm³`** (`~2.33 kg` PLA CAD est.), stability `42.6°` F/B · `29.5°/29.6°` L/R — core bridge + plain card ledges + lower glare baffles (zero power/controls/NFC).
  - **Tier 2 (`exports/tier2/`):** **`262 × 480 × 394 mm`**, `23` solids (`21` printable + `2` ref glass), **`5,705.4 cm³`** (`~2.45 kg` PLA CAD est.), stability `45.9°` F/B · `30.1°/30.5°` L/R — adds `15_power_plenum` + shortened-vent `16_power_plenum_lid` + hidden cable routes, keeps plain card ledges (zero physical controls/NFC).
  - **Tier 3 (`exports/tier3/`):** **`262 × 480 × 394 mm`**, `27` solids (`25` printable + `2` ref glass), **`5,758.3 cm³`** (`~2.48 kg` PLA CAD est.), stability `46.0°` F/B · `30.2°/30.5°` L/R — full dual consoles + Dual-PN532 NFC + LEDs + MX switches + EC11 dials.
- **Zero-support FDM & consumer rounding:** Rounded Gothic-arch legs (`r = 12/18/5 mm` arch fillets, pill sled cutouts w/ 45° top chamfers, seamless `r = 5 mm` outer piers, `0.54%` overhang upright), 45° peaked pier pockets/AC roofs, upright top decks (`0.67%` overhang) with flat slide-in **`27_glare_visor`** blades, debossed face-down NFC console faceplates (`0.97%` overhang), and FDM-safe **2D fillets + ruled-loft 45° top chamfers** throughout.
- **Grab-lip center divider (`10_center_blackout_divider`):** Rises **`14 mm` proud** (`Z = 394.0 mm`) with a rounded pull-tab and **`+Y` finger-hook top lip** (`6.0 mm` total depth) so it lifts out effortlessly and cannot be inserted upside down (`0.00%` overhang flat on `Y = -0.75`).
- **Modular halves & quick breakdown:** Bolts together at `Y = 0` (`220 mm` deep per half; outer width `230 mm`). **Tool-free `Y = 0` leg dovetails** separate cleanly for flat travel packing; consoles/ledges ride on **45° sliding dovetail rails** for **5-second tool-free glass removal**; the upper hood lifts cleanly off **8× tapered alignment pegs**. All M3 fastener holes and counterbores maintain **`>= 3.3 mm` solid edge wall** (`5.9 mm` around top deck counterbores at `X = ±106 mm`).
- **Optional tool-less slide-in side plates:** All 4 cheek quadrants across Tiers 1–3 carry integrated **45° top/bottom sliding dovetail retainer rails** (`X = ±115.0..±118.5 mm`) and a spine end-stop rib (`|Y| = 0..1.5 mm`). Cheeks remain open by default; the optional flat blank slide-in plate (**`29_side_faceplate_blank`**, `217.8 × 195.4 × 3.3 mm`, `0.00%` overhang) is bundled in all tier packs as a painting/sticker/remix canvas.
- **Anti-tip arch-sled stance (zero side protrusions):** 4 symmetrical full-length legs (`150 mm` / `5.9"` open playmat clearance underneath) run continuously directly beneath both consoles (optional ballast pockets on both outer sled rails).
- **100% hidden lay-in cable routing (Tier 2 & Tier 3):** Full-width wall-to-wall **`15_power_plenum` (`193.4 × 85 × 40 mm`)** sits cleanly beneath the un-notched blackout divider (`Z = 164–204 mm`), holding the UGREEN `X767` hub dead center with enclosed left/right wiring chambers. Two `2 ft` 90° USB-C cables pass directly into the **right cheeks' enclosed `9 × 28 mm` vertical chimneys**, then lie into **sealed open-bottom channels (`9 × 9.5 mm`) on the underside of `06/07_top_deck`** before popping into each phone cradle (`158 × 60 mm` aperture, `42 mm` `+X` 90° USB-C slot). The detachable AC cord drops straight down the hollow left leg and exits flat at tabletop level (`Z = 0..14 mm`).
- **Dual-sided consoles (Tier 3):** Identical mirrored modular bays at `Y = ±184..±236 mm` (`194 × 52 mm`), keeping controls directly in front of each player.
- **Per-player glass-tap scanning:** Each player taps their card on *their own* 45° pane — Phone 1's front camera only ever sees Player 1's card, and Phone 2's only sees Player 2's.

### Voice-Triggered Glass-Tap Scanning (Tier 1)
Instead of running an always-on camera feed (which throttles and dims OLED screens):
1. Both phones stay **camera-off** (zero extra heat, symmetrical load) and listen passively for lightweight voice triggers from the active game config (`"I play"`, `"I attack with"`, `"I defend with"`, `"I activate"`, `"you just activated"`, etc.).
2. On trigger, the room enters `SCANNING` for ~1.0–1.5 seconds: the active player rests their card against the 45° glass ledge facing themselves.
3. Both front cameras snap a brief burst with an optional **150 ms white illumination pulse**. Because the glass sits at 45°, direct specular flash glare bounces **90° sideways** away from the lens.
4. A fixed `1 / cos(45°) ≈ 1.41×` perspective unwarp flattens the card. The phone seeing **card artwork** (vs. card back) identifies the scanning player automatically, and voice transcript + art match resolve the card via the active game's API adapter.

---

## 2. Drop-In 65W Desktop Power Hub (Tier 2 — Zero Soldering)

Instead of soldering multiple DC-DC buck boards, a single compact **UGREEN `X767` 65W 5-Port GaN Desktop Charging Station** (`73 × 69 × 29 mm` / `2.87" × 2.72" × 1.14"`, detachable rear 6.5 ft AC cord) snaps straight into a ventilated 3D-printed base bay (`75 × 71 × 31 mm` CAD pocket with rear AC cutout and front cable channels).

```text
[ Wall: 1× Detachable AC Cord ] ──► [ UGREEN X767 65W GaN Hub (73 × 69 × 29 mm) ]
                                                  │
                      ┌───────────────────────────┼───────────────────────────┐
                      ▼                           ▼                           ▼
           [ USB-C1 (45W Max) ]        [ USB-C2 (shared 20W) ]     [ USB-A (5V, shared 20W) ]
             Phone 1 (PD fast)           Phone 2 (PD/USB-C)         Tier 3 ESP32-S3 + WS2812B
          2 ft 90° USB-C in pillar    2 ft 90° USB-C in pillar      Short USB / JST lead
```

- **Zero-solder, UL-certified power:** One external cord powers both phones *and* the optional Tier 3 Summon Pad with zero high-current DIY soldering — and `USB-C1` (45W PD) doubles as the bench power supply for a Pinecil V2 soldering iron.
- **Port wattage split:** `USB-C1` delivers a dedicated **45W**; `USB-C2/3/4 + USB-A` share **20W combined**. Cap WS2812B brightness modestly in firmware so simultaneous Phone 2 charging and bright summon flashes stay comfortably inside that 20W secondary rail, and keep a **330Ω resistor** in series on the LED data line.
- **Cable length:** Use **`2 ft`** right-angle USB-C cables (`1 ft` is too short for the ~17" vertical run up an 8–9" pillar plus the ~7" viewing window to reach the top phone cradle).
- **Why wired instead of Qi:** Wireless charging adds substantial waste heat directly behind a max-brightness OLED screen, accelerating thermal dimming.

---

## 3. Sync Transports & Three-Client Room Protocol

The PWA (`app/`) supports **local-first direct phone-to-phone sync** without requiring an internet server, while sharing the exact same JSON message protocol with WebSocket relays and the Tier 3 ESP32-S3:

- **`DirectP2PTransport` (Local-First, Zero Server):** Serverless WebRTC `RTCDataChannel` over local Wi-Fi using a QR/copy-paste SDP handshake between the two phones standing side by side — works offline or without cloud hosting.
- **`SameDeviceTransport` (`BroadcastChannel`):** Instant two-tab dev/demo testing on one laptop or desktop.
- **`WebSocketTransport` (`ws://` / `wss://`):** Connects both phones and the optional Tier 3 ESP32-S3 (`esp32-pad`) through a local LAN relay or Cloudflare Workers / PartyKit room (e.g., `DUEL-4821`).

| Client ID | Role | Sends | Receives |
| :--- | :--- | :--- | :--- |
| `phone-p1` | Top display + P1 voice/scan | `VOICE_TRIGGER`, `CARD_SCANNED`, `LIFE_DELTA` | Synced `STATE_UPDATE`, `PLAY_VFX`, `SCAN_WINDOW` |
| `phone-p2` | Bottom display + P2 voice/scan | `VOICE_TRIGGER`, `CARD_SCANNED`, `LIFE_DELTA` | Synced `STATE_UPDATE`, `PLAY_VFX`, `SCAN_WINDOW` |
| `esp32-pad` | Tier 3 Duel Console (NFC + LEDs + Controls) | `NFC_TAP` (`uid`, `owner`), `CONSOLE_INPUT` (`player`, `control`, `delta` / `action`) | `LED_PULSE` (`color`, `pattern`, `durationMs`) |

### Tier 3 Dual-Sided Duel Console Hardware & Pin Budget (13–15 GPIOs on One ESP32-S3)
Player 1 (`-Y`) and Player 2 (`+Y`) each get an identical mirrored snap-in console right at their fingertips (`2×` MX switches with sculpted face-down printed `Action`/`Phase` keycaps, `1×` EC11 rotary dial w/ underside anti-rotation rails, `~8`-LED Matte White diffuser bar w/ `5.8 mm` diffusion air gap, and an elevated `Z = 185.5 mm` PN532 V3 NFC cradle sitting `0.9 mm` beneath the `1.5 mm` faceplate). One ESP32-S3 sits in Player 1's dedicated `64 × 29 × 18 mm` bay and feeds Player 2's console via a widened `14 mm` enclosed wire channel inside `08_base_frame_p1` / `09_base_frame_p2` — still powered by a **single `2 ft` USB-A → USB-C cable** routed down to Tier 2's UGREEN `USB-A` port:
- **1× or 2× PN532 NFC Readers (I2C — 2 GPIOs for P1; +2 GPIOs on `Wire1` for optional 2nd P2 reader):** `SDA`/`SCL` (no I2C multiplexer needed on ESP32-S3). Maps card UIDs + `owner` (`p1`/`p2`) directly from each player's own tap zone.
- **2× WS2812B LED Strips (~8 LEDs per player — 1 GPIO daisy-chained):** Driven via a **`330Ω` series data resistor** from the ESP32 `5V` USB rail, brightness capped ~40–50% in firmware (~350–500 mA max).
- **2× EC11 Push-Button Rotary Encoders (1 per player — 6 GPIOs):** `CLK`, `DT`, `SW` × 2. Spin to adjust Life Points or select slots; click to confirm.
- **4× MX Mechanical Switches (2 per player — 4 GPIOs, `INPUT_PULLUP`):** Silent/tactile MX switches snapped into `14 × 14 mm` cutouts in each `1.5 mm` printed faceplate, topped with sculpted face-down printed `24_mx_keycap_action` (bolt) and `25_mx_keycap_phase` (double-chevron) caps.

### Deterministic Synced Animations
Rather than streaming video, both phones run the exact same local 60 FPS Three.js scene and exchange compact JSON events carrying a shared trigger timestamp (`startAt: serverNow + 120ms`). Phone 1 renders from `Camera P1` (front view); Phone 2 renders from `Camera P2` (180° opposite/incoming view).

### Core State Machine
```text
IDLE ──(voice trigger / NFC tap)──► SCANNING ──(match)──► SUMMONED / ACTIVATED
  ▲                                                                │
  └──────────────────(resolve / end turn)◄──── ATTACKING ◄─────────┘
```

---

## 4. Multi-Game & Custom Game Plugin Model

Every supported game lives in `games/<game-id>/game.json` conforming to [`games/schema.json`](../games/schema.json):

- **`cardSource.type`:**
  - `"ygoprodeck"` — fetches stats, archetype, and card art from the public YGOProDeck API.
  - `"scryfall"` — fetches stats, mana cost, oracle text, and art from the public Scryfall API.
  - `"pokemontcg"` — fetches Pokémon HP, attacks, types, and card art from the public Pokémon TCG API.
  - `"playing-cards"` — built-in 52-card standard deck definitions (poker, blackjack, and custom 1v1 rulesets) with zero external API required.
  - `"custom"` — loads locally defined cards (including NFC tag UID bindings, custom artwork, custom stats, and shader VFX themes) with zero external API required.
- **`voiceTriggers`:** Maps natural phrases to state transitions (`play`, `attack`, `defend`, `activate`, `counter`).
- **`zones` & `statFields`:** Controls how the floating HUD lays out life counters, monster slots, and primary/secondary card stats for each game.
- **NFC Tagging Rule:** NTAG215 stickers slip **inside** clear penny sleeves behind physical cards or homebrew index cards — never adhered directly onto collectible cards.

---

## 5. Synced User Card Library & Parallax Window (Beta)

### Synced User Card Library (Local-First + Cross-Device Sync)
Every player builds a persistent, synced card library automatically simply by playing duels:

- **Auto-Capture on Scan:** Any card resolved via camera/voice burst scan or Tier 3 NFC tap is automatically upserted into the user's library (incrementing `scanCount` and recording `firstScannedAt` / `lastScannedAt`).
- **Organization & Filtering:** Automatically partitioned by `gameId` (`yugioh`, `mtg`, `pokemon`, `playing-cards`, `custom`), plus user-defined `categories`, `decks`, and custom tags so collections stay tidy across multiple card games.
- **Linked Game API Data Cache:** Cards from API-backed games (`ygoprodeck`, `scryfall`, `pokemontcg`, `playing-cards`) stay linked to their canonical `apiSource` + `externalCardId`. Artwork URLs, stats, and metadata are cached locally in IndexedDB for instant offline hologram summons and can be refreshed anytime when online.
- **NFC Tag Pairing, Remapping & Unlinking:** Each library entry stores an `nfcUids: string[]` array (supporting multiple sleeved copies or a single 1-to-1 binding). Right inside the Library UI, users can:
  - **Pair** a new NTAG215 sleeve UID by tapping it on a Tier 3 console.
  - **Remap** an existing UID to a different card (atomically clearing its prior binding so two cards never collide on the same UID).
  - **Remove / unlink** an NFC binding without deleting the card's library entry or scan history.
- **Sync Architecture:** Local-first **IndexedDB** storage for zero-latency offline play, paired with optional cross-device sync (encrypted cloud sync when signed in, LAN/P2P sync between paired phones, and portable JSON export/import backup).

```ts
export interface LibraryCard {
  id: string;                 // Stable local UUID
  gameId: string;             // 'yugioh' | 'mtg' | 'pokemon' | 'playing-cards' | 'custom'
  apiSource?: string;         // 'ygoprodeck' | 'scryfall' | 'pokemontcg' | 'playing-cards' | 'custom'
  externalCardId?: string;    // Canonical ID from linked game API
  name: string;
  imageUrl?: string;
  stats: Record<string, string | number>;
  metadata?: Record<string, unknown>;
  categories: string[];       // User-defined groups/tags
  decks: string[];            // Deck memberships
  nfcUids: string[];          // 0..N bound NTAG215 sleeve UIDs (remappable/unlinkable)
  scanCount: number;
  firstScannedAt: number;
  lastScannedAt: number;
  customOverrides?: Partial<Pick<LibraryCard, 'name' | 'imageUrl' | 'stats'>>;
}
```

### Parallax Window (Beta) — Optional Selfie-Camera Head Tracking
Because both phones sit screen-DOWN behind reciprocal 45° optics, each phone's existing **front selfie camera already looks straight at its own player's eyes** (`$0` extra hardware):

- **Off-Axis Kooima Frustum Projection:** Uses native `FaceDetector` (with a zero-dependency offline YCbCr skin-chroma centroid fallback) + a **One-Euro filter** to shift each phone's Three.js camera frustum in real time, turning the 45° glass into a subtle hologram "window" with depth parallax as a player leans left/right.
- **Opt-In Beta Toggle & Thermal Safety:** Ships **OFF by default** behind a `"PRLX"` toggle so players control battery/thermal draw, and automatically pauses head tracking during the ~1.0–1.5 second card-scan burst window before resuming cleanly.

---

## 6. 3D Models (`.glb`/`.gltf`), Animations & Custom Per-Action VFX/SFX (1v1)

Both `games/*/game.json` (`vfxTheme.defaultEffects`, `customCards[].model3d`, `customCards[].effects`) and the in-app **Card Library** editor support rich, per-action customization — scoped strictly to **1v1 duels** for now:

- **Optional 3D Models (`model3d`):** Load any `.glb` / `.gltf` mesh by HTTPS URL or local file preview (`GLTFLoader`), auto-normalized to `2.15` world units height with optional `scale`, `yOffset`, `rotationYDeg`, and additive `hologramTint`.
- **Animation Clips (`model3d.animations`):** Auto-plays `idle` in a loop and crossfades (`0.18s`) one-shot clips mapped to `summon`, `attack`, `defend`, `activate`, or `counter` (falling back to fuzzy clip-name matching if omitted).
- **8 Procedural / GLSL VFX Presets (`vfxShaders.ts`):** `portal-vortex`, `ring-burst`, `beam-lance`, `slash-arc`, `lightning-strike`, `shield-hex`, `arcane-pulse`, and `flame-nova` — synced identically across both phones via `VfxEvent.preset` and `VfxEvent.color`.
- **9 Procedural Web Audio SFX Presets (`sfx.ts`) + Custom Audio URLs:** `synth-chime`, `portal-whoosh`, `laser-beam`, `blade-slash`, `thunder-crack`, `shield-bell`, `arcane-activate`, `heavy-impact`, and `shutter-click` — with per-action `customAudioUrl` override (`.mp3`/`.wav`/`.ogg`) that gracefully falls back to the selected procedural synth if blocked or offline.
- **Override Resolution Order:** `card.effects[action]` → `game.vfxTheme.defaultEffects[action]` → built-in action default.

---

## 7. 5-Tier Card Visual Priority, Dark Instrument UI & 1v1 Rules Engine

### 5-Tier Card Visual Priority Cascade (`HologramStage.tsx`)
Every card rendered on the true 3D slab (`BoxGeometry(1.9, 2.66, 0.055)`, `NormalBlending` `SLAB_FACE_FRAG` to keep real artwork razor sharp) resolves in strict priority order:
1. **3D model + animations** (`model3d-animated`) — `.glb`/`.gltf` with `AnimationMixer` clips.
2. **3D model alone** (`model3d-static`) — static `.glb`/`.gltf` normalized above the emitter.
3. **Real full card graphic from API** (`api-card-3d`) — Scryfall (`cards.scryfall.io`) and Pokémon TCG (`images.pokemontcg.io`) load directly as WebGL textures (`Access-Control-Allow-Origin: *`). Hosts without WebGL CORS headers (such as `images.ygoprodeck.com`) automatically fall back to a synchronized 3D-perspective HTML card layer (`.cors-3d-card`) inside the mirrored `.projection-layer`.
4. **Clarity-enhanced unwarped camera scan** (`scan-enhanced-3d`) — 3rd–97th luma percentile stretch + 3×3 unsharp mask (`enhanceCanvasForProjection` in `cardScanner.ts`).
5. **Reconstructed procedural card** (`procedural-card-3d`) — high-DPI `630 × 880` card displaying title, type, full wrapped card description/effect text, and stats.

> **Exception — Standard 52-Card Playing Cards (`playing-cards`):** Uses a custom **Dark Field Instrument Vector Deck** (`#121211` matte carbon stock, Vermilion `#FF5422` Hearts/Diamonds, Warm Bone `#F5F2EA` + Brass `#E5A93B` Spades/Clubs, authentic 2–10 pip grids, Ace degree-tick reticle, J/Q/K geometric court medallions, and Joker `WILD` crest) to match the instrument UI directly.

### Industrial Dark Mode & 1v1 Rules Engine (`rulesEngine.ts`)
- **Anodized Carbon Dark Mode:** Warm matte carbon (`#111110` / `#1A1A18`), warm bone ink (`#F2EFE9`), and International Vermilion (`#FF5422`) across the Lobby, dialogs, and bridge schematic, with pure `#000000` scoped to `.arena` for Pepper's Ghost glass reflection.
- **Editable Card Descriptions:** Card effect text is pulled from APIs (`effect`, including Pokémon attacks/abilities and Scryfall `card_faces`) and editable in both `ActionDialog` (quick custom cards) and `LibraryDialog` (persisted in IndexedDB).
- **Stateful 1v1 Action & Trigger Tracking:** `rulesEngine.ts` tracks turn number, step (`DRAW` → `MAIN` → `BATTLE` → `END`), Attack/Defense 90° slab rotation, graveyards, action log, trigger prompts (`activePrompt`), winner detection (`detectWinner`), non-repeating shuffled 52-card draw shoe (`playing-cards`), damage dealt, biggest hit, and per-player cards played across Yu-Gi-Oh!, MTG, Pokémon, Playing Cards, and custom cards.

### Upright "Outside the Holder" Console & 2-Player Arena UX
- **Pre-Mount Setup (`01 SETUP`):** Pre-flight readiness strip (`LINK`, `OPTICS`, `VOICE`, `SFX`), inline **Pair Phones** button (works upright *before* mounting), and **Mount Mode** selector (`Bridge 45° · Flip Y` vs `Handheld · Flat`).
- **Full-Page Library (`02 LIBRARY`):** Reusable `LibraryWorkspace` rendered as a responsive dark 2-column grid outside the holder with larger thumbnails (`72 × 100`), collapsible **+ New Custom Card** drawer, categories, API refresh, NFC pair/remap/remove, and editable descriptions / 3D `.glb` / custom FX.
- **Match Stats & Ledger (`03 STATS`):** Local-first IndexedDB store (`tcgfield-stats-v1`, `matchStats.ts`) tracking total matches, win rate, avg turns, biggest hit, library & NFC counts, per-game breakdown bars, most-played cards leaderboard, expandable recent match rows (full ruling log snapshot), JSON export, and two-step confirm clear.
- **Exit & Rematch Dialog (`ExitMatchDialog.tsx`):** Always un-mirrored summary modal on `EXIT` or automatic win detection with manual winner override for concessions, **Save & View Stats**, **Save & Rematch** (keeps paired link live), **Save & Setup**, and **Discard & Setup**.
- **2-Player Arena Clarity:** Dual side-by-side card readouts (YOUR card + OPP card summary), `YOUR TURN` / `OPP TURN` highlight, mirrored `.ruling-banner` and `.victory-banner`, `UNDO` stack (12 snapshots, synced), `VIEW: MINE / OPP` 3D slab inspector, multi-attack move buttons (e.g., Pokémon), `DRAW` button for the 52-card shoe, and `ActionDialog` P1/P2 target seat selector.
- **ESP32-S3 Tier 3 Firmware Draft (`firmware/`):** PlatformIO project with `config.h`, `protocol.h`, `led_fx`, `inputs`, `nfc_dual` (`Wire` + `Wire1`), `main.cpp` (with USB Serial bench-test CLI), and safety notes (`330Ω` LED resistor, `450 mA` FastLED power cap). Untested draft awaiting hardware.
