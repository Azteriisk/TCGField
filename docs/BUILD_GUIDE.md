# TCGField Build Guide

Thanks so much for checking out **TCGField**! The whole point of this project is to take tools and skills a lot of us already have (a 3D printer, a pair of phones, and maybe a soldering iron) and turn them into something genuinely fun you can actually put on a kitchen table with friends or family.

### Help Shape TCGField (Feedback, Contributions & Showcase)

This is an open, community-driven build, and we would love to hear from you:

- **Share feedback:** Did a screw pocket feel too tight? Found a better film or phone clamp tweak? Spot a way to make card scanning smoother? Open an issue or start a thread on [GitHub Issues](https://github.com/Azteriisk/TCGField/issues) or [Discussions](https://github.com/Azteriisk/TCGField/discussions).
- **Contribute:** Pull requests are always welcome. You can add new `games/<name>/game.json` game configs, custom Three.js summon/attack shaders, CAD remixes for tablets or compact beds, or firmware upgrades.
- **Send in your photos and videos:** Built a Duel Bridge? Designed custom multi-color keycaps? Made a homebrew card game with your kids using NTAG215 stickers? Submit clips or photos at `[Community Showcase / Media Submission Link]` (and let us know how to credit you!) so we can feature community builds in future videos and the project gallery.

> **Don't own a 3D printer (or want a pre-packed kit / finished unit)?**
> Register your interest at `[Kit / Pre-Built Interest Form Link]`. There is zero commitment or payment required. If enough folks want a pre-packed hardware/optics kit or a finished Duel Bridge, we will look into putting together a small batch run.

---

## Tier Overview

All parts and verified US links live in the [Bill of Materials (`BOM.md`)](BOM.md). Every tier is designed to build cleanly on top of the previous one:

| Tier | What You Get | Extra Cost | Soldering / Iron? |
| :--- | :--- | :--- | :--- |
| **Tier 1** | Core elevated Duel Bridge, 45° optics, universal phone cradles, voice-triggered glass-tap scanning | **$32.67** *(+$6.99 opt. rubber feet)* | **None** (2.5 mm Allen key only) |
| **Tier 2** | Drop-in 65W desktop GaN power hub with one detachable AC cord to charge both phones and feed Tier 3 | **+$43.48** *(~$76 total)* | **None** |
| **Tier 3** | Snap-in Duel Console cartridge (`1×` center PN532 NFC, WS2812B LED bar, `2×` EC11 rotary encoders, `4×` silent MX switches) | **+~$84–$88** *(+$8.99 opt. PBT caps)* | **Yes** (low-voltage 5V/3.3V) |

---

## Before You Start: 3D Printing (`cad/`)

Parametric Build123d source files live in `cad/` (export generated `.stl` / `.step` packs locally with `cad/duel_bridge.py`, or grab pre-exported zips from GitHub Releases when published). The **v3.4 dual-glass `/\` A-frame** is sized around **2× standard 8" × 10" Portrait glass (`202 × 252 × 1.9 mm`)** with an assembled footprint of **`262 × 444–480 × 394 mm`**, and every single printable part fits inside a **`255 × 255 × 255 mm`** bed (Bambu Lab A1 `256³`) with **zero print supports required**.

### Printable Parts List (v3.4 Dual-Glass `/\` A-Frame)
- **4× Side Cheeks** (`P1`/`P2` left & right w/ open-end `2.45 mm` 45° glass grooves, rounded architectural pockets, built-in 45° side-plate rails, lower glare baffle slots, and enclosed right-cheek USB-C chimneys on Tier 2/3)
- **2× Top Phone Decks** (`P1` & `P2` — **both phones sit screen-DOWN**; print **upright** for zero overhangs) + **2× trimmed slide-in Glare Visors** (`27_glare_visor`, `200 × 1.5 × 14 mm`) + **2× lower ceiling-glare baffles** (`28_lower_glare_baffle`, `200 × 1.5 × 50 mm`) + **drop-in phone light-seal bezels** (`31_phone_bezel_6p1in` for 6.1–6.3", optional `32_phone_bezel_6p7in` for 6.7–6.9")
- **2× Open Base Frames** (`P1` & `P2` — Tier 1 skeletonized open center; Tier 2/3 adds hub platform & `14 mm` enclosed P1↔P2 wire channel)
- **1× Center Blackout Divider** (`10_center_blackout_divider` — `1.5 mm` matte-black PLA sheet with a **`14 mm` proud pull-tab + `+Y` finger-hook top grab lip** so it lifts effortlessly and cannot go in upside down; print flat back-down)
- **4× Full-Length Rounded Gothic-Arch Sled Legs** (`P1`/`P2` left & right, `150 mm` clear under-arch, tool-free `Y = 0` leg dovetails for flat travel packing, pill sled slots & ballast pockets w/ 45° chamfers, tapered lift-off pegs, tabletop AC exit on left legs; print **upright on sled**)
- **Full-Width Power & Wiring Plenum + Lid** *(Tier 2 & 3 only)* (`15_power_plenum` / `16_power_plenum_lid`, `193.4 × 85 × 39 mm` — spans wall-to-wall beneath the solid blackout divider)
- **2× Plain Sliding-Dovetail Card-Rest Ledges** *(Tier 1 & 2)* (`23_tier1_card_ledge` — rounded front corners, zero controls/NFC)
- **2× Mirrored Sliding-Dovetail Duel Consoles + Faceplates + Matte White Diffusers** *(Tier 3 only)* (ESP32-S3 bay, raised **Dual-PN532 V3 NFC** pedestals, EC11 anti-rotation rails, WS2812B backing wall, debossed NFC ring)
- **Sculpted Face-Down MX Keycaps** *(Tier 3 only)* (`24_mx_keycap_action`, `25_mx_keycap_phase`, `26_mx_keycap_blank` — print face-down on textured PEI, or buy the optional PBT DSA pack)
- **Optional Flat Slide-In Side Plate** *(All Tiers, cheeks stay open by default)* (`29_side_faceplate_blank`, `217.8 × 195.4 × 3.3 mm` — tool-less blank canvas for painting, stickers/vinyl, or custom remixes)

*(Full print table and orientations live in [`cad/README.md`](../cad/README.md).)*

### Recommended Slicer Settings
- **Material:** Matte Black PLA for the main structure (kills stray reflections inside the optical hood). Matte White PLA for the LED diffuser. Optional accent colors for logos and keycap icons.
- **Layer height / walls / infill:** `0.20 mm` layer height, **3 walls**, **15–20% gyroid infill**.
- **Finish trick:** Print faceplates, front trim, and **MX keycaps face-down on a textured PEI sheet** for a crisp factory-matte surface with zero sanding or painting.
- **No heat-set inserts required:** All bolt joints use **captive M3 hex-nut pockets (`5.6 mm` across flats)** so you can assemble Tier 1 and Tier 2 with just the included 2.5 mm Allen key.

*(Tip: print a quick 10-minute tolerance test cap before printing all four keycaps so the MX cross-stem fits snugly without cracking.)*

---

## Tier 1: Core Duel Bridge (Zero Soldering / Zero Iron)

### Step 1: Prepare Both 1.9 mm Tempered Glass Panes
The recommended 8" × 10" replacement pack includes **two** `202 × 252 × 1.9 mm` tempered glass panes — the dual-glass `/\` A-frame uses **both**. **Never attempt to cut tempered glass** (it will shatter immediately).

1. Cut two `202 × 252 mm` rectangles from the **Rabbitgoo Silver static-cling film** roll (`B0CX56MV8Z`).
2. Peel off the clear protective backing liner (stick a piece of tape on both sides of a corner and pull apart).
3. Lightly mist the clean glass of **Pane #1** and **Pane #2** with water plus one drop of dish soap.
4. Lay the film onto the **top-side (player/phone-facing, first-surface) surface** of each glass pane — Blender Cycles optical raytracing proved first-surface film eliminates double-image ghosting (`~0.4%` vs `~14%` underside) and gives **12× cleaner** eye-tracking reflection. *(If you prioritize scratch-proof card tapping over ghost-free text, you may optionally apply it to the underside instead.)*
5. Squeegee water and air bubbles outward from the center with an old credit card, trim any overhanging edges flush with a blade, and let them dry completely.

### Step 2: Line the Phone Cradles & Hood
1. Cut strips of **Mesheshe black self-adhesive felt/velvet tape** (`B0D13TBZV1`) and press them along the inner grip walls of both phone cradles. This cushions friends' phones and prevents the face-down phones from slipping.
2. Drop your matching **light-seal bezel adapter** (`31_phone_bezel_6p1in` for iPhone 15/16 Pro / 6.1–6.3" phones, or `32_phone_bezel_6p7in` for Pro Max/Ultra) into each top tray to seal side ceiling-light leaks while keeping the phone back open to air.
3. Add strips along the bright inner corners of the optical hood if you want extra glare absorption in well-lit rooms.

### Step 3: Seat Both 45° Optic Panes, Divider & Glare Baffles
1. Slide **Pane #1** (`-Y`, Player 1) and **Pane #2** (`+Y`, Player 2) into the cheeks' `2.45 mm` 45° retention grooves in **Portrait orientation** (`202 mm` wide × `252 mm` slope), with the **silver film facing outward** toward each player/phone (or inward if using the optional scratch-safe underside mount).
2. Slide the **`10_center_blackout_divider`** down between the panes with its **`+Y` finger-hook grab lip at the top** (`14 mm` proud above the deck) — pull it out anytime for see-through mode.
3. Slide both **`27_glare_visor`** blades (`14 mm` drop) into the upper outer cheek slots beneath the top decks, and drop both **`28_lower_glare_baffle`** blades (`Z = 176..226 mm`) straight into the `|Y| = 182 mm` cheek slots to kill the bottom ceiling-light reflection.

### Step 4: Assemble the Frame (Captive M3 Hex Nuts)
1. Press **M3 hex nuts** from the Taiss kit (`B0CWXRG6VL`) into the hexagonal pockets on the frame, side pillars, phone cradles, and base bay.
2. Bolt the elevated hollow pillars, upper hood, lower deck, phone cradles, and **Tier 1 plain card-rest ledge** together using the black M3 socket-head screws and the included 2.5 mm Allen key.
3. *(Optional)* If you are playing on a bare hardwood or glass dining table rather than a playmat, stick four clear **silicone bumper feet** (`B08BR6CGWL`) underneath the pillar bases.

### Step 5: Pair Both Phones & Test Your First Summon
1. Load the **TCGField web app** (`app/`) on both phones and set both screens to **maximum brightness** (enable Screen Wake Lock when prompted so screens stay awake).
2. Place **Phone 1** (`-Y` front cradle, **screen facing DOWN**) and **Phone 2** (`+Y` back cradle, **screen facing DOWN**). Pair using **Direct P2P (QR Scan / copy-paste — no server required)**, **2-Tab Local Test**, or a **WebSocket relay** (needed only for the Tier 3 ESP32-S3 console).
3. Pick your game (`yugioh`, `mtg`, `pokemon`, `playing-cards` — War, Blackjack, Heads-Up Poker, Gin Rummy, Cribbage — or `custom-template`) and choose a mode/variant in the lobby if shown.
4. Check alignment from both seats: both players get identical eye-level reflections on their own 45° pane. Toggle **Parallax (Beta)** if you want experimental selfie-camera window head tracking.
5. Say a voice trigger like **"I play..."** or **"I activate..."** (or tap **Scan**), rest your card artwork facing yourself against the glass for ~1 second, and watch it summon — every scanned card is automatically saved into your **Card Library**!

---

## Tier 2: Drop-In 65W Desktop Power Hub (Zero Soldering / Zero Iron)

### Step 6: Seat the UGREEN `X767` Hub
1. Remove the snap cover on the ventilated base bay (`75 × 71 × 31 mm` internal pocket).
2. Drop the **UGREEN `X767` 65W 5-port GaN charging station** (`B0DNST68C1`) into the pocket with the **rear AC power inlet** lined up to the back cutout and the **5 USB ports** facing the internal cable channels.
3. Snap or bolt the base cover back in place (leave the vent slots clear).

### Step 7: Route Both Hidden Charging Cables
1. Plug both **2 ft 90° right-angle USB-C cables** (`B0DCG4X16N`) into **`USB-C1`** (dedicated 45W for Phone 1) and **`USB-C2`** (for Phone 2).
2. Lay each cable up its **right cheek's enclosed `9 × 28 mm` vertical chimney** and into the **sealed underside lay-in channel** on `06/07_top_deck`, popping the 90° L-shaped boot neatly into the `42 mm` `+X` phone cradle slot.
3. Drop the detachable AC cord straight down the hollow left leg and out the tabletop rear notch.

### Step 8: Power On & Check Stability
1. Plug the single detachable AC cord into the back of the bridge and into a wall outlet.
2. Confirm both phones show charging icons while running max OLED brightness during a quick 10–15 minute test duel (no screen dimming or thermal warnings).

*(Bonus: when it is time to build Tier 3, you can unplug Phone 1 briefly and power your **Pinecil V2** soldering iron straight off **`USB-C1`**!)*

---

## Tier 3: Embedded NFC + NeoPixel + Duel Console

Everything in Tier 3 lives inside **one self-contained snap-in cartridge** powered by a single `2 ft` USB-A to USB-C cable running down to the UGREEN hub's **`USB-A` port**. Unplugging that USB cable removes the whole module cleanly.

### Step 9: Mount the Controls, NFC Reader & LEDs
1. **MX switches & keycaps:** Snap **4× Outemu Pomelo Silent Tactile MX switches** (`B0GWR54CN8`) into the `14 × 14 mm` cutouts in the `1.5 mm` faceplate (2 on Player 1's side, 2 on Player 2's side). Press on your face-down 3D-printed MX keycaps (or optional blank PBT DSA caps).
2. **Rotary encoders:** Mount **2× EC11 push-button rotary encoders** (`B0C6Q67V97`, 1 per player) through the faceplate holes, tighten their panel nuts and washers, and press on the knob caps.
3. **PN532 NFC reader:** Before fastening the **HiLetgo PN532 V3** (`B01I1J17LC`) flat under the center scan zone, **flip its onboard DIP switches to `I2C` mode** (check the tiny silkscreen table printed on the board, typically `CH1 = ON`, `CH2 = OFF`).
4. **WS2812B LED bar:** Cut **~14–16 LEDs** from the **black-PCB WS2812B strip** (`B01CDTED80`). Stick them into the recessed channel facing the **Matte White PLA diffuser strip**, paying close attention to the data-direction arrow (`DIN` end closest to the ESP32).

### Step 10: Wire the Cartridge (13 GPIOs on One ESP32-S3)
Use **22 AWG silicone stranded wire** (`B089CQ2N69`) and slip heat-shrink tubing over exposed joints. Share a common `GND` bus between the ESP32, PN532, LED strip, encoders, and switches.

| Component | ESP32-S3 Connection | Notes |
| :--- | :--- | :--- |
| **PN532 NFC (P1 — or opt. 2nd on P2)** | `3.3V`, `GND`, `SDA`, `SCL` (2 GPIOs; +2 on `Wire1`) | Double-check onboard DIP switch is set to **I2C**. |
| **WS2812B LED Strip (~14–16 LEDs)** | `5V`, `GND`, `DIN` via **`330Ω` resistor** (1 GPIO) | Keep firmware brightness capped around **40–50%** (~350–500 mA) on USB 5V. |
| **EC11 Encoder — Player 1** | `CLK`, `DT`, `SW` (3 GPIOs) + `GND` | Spin to adjust LP / slot; press to confirm. |
| **EC11 Encoder — Player 2** | `CLK`, `DT`, `SW` (3 GPIOs) + `GND` | Same layout mirrored for Player 2. |
| **2× MX Switches — Player 1** | 1 pin each → GPIO (2 GPIOs, `INPUT_PULLUP`), other pin → `GND` | Silent Action / Attack and Phase / Cancel. |
| **2× MX Switches — Player 2** | 1 pin each → GPIO (2 GPIOs, `INPUT_PULLUP`), other pin → `GND` | Same layout mirrored for Player 2. |

*(Exact GPIO pin numbers will be documented in `firmware/` once the firmware is checked in.)*

### Step 11: Flash Firmware & Snap In the Cartridge
1. Connect the **ESP32-S3** to your computer over USB-C and flash the firmware from `firmware/`.
2. Enter your local Wi-Fi credentials and TCGField **Room Code** so it joins as Client #3 (`esp32-pad`).
3. Pop out the Tier 1 plain card-rest ledge from the Duel Bridge and slide the **Tier 3 Duel Console cartridge** into the exact same bay.
4. Route the **`2 ft` USB-A to USB-C cable** (`B0B8D4DS19`) from the ESP32-S3 down to the UGREEN hub's **`USB-A` port**.

### Step 12: Sleeve Cards & Bind NFC Tags (Zero Extra Writer Needed)
1. **Never stick NFC tags directly onto collectible cards.** Slip a blank **25 mm NTAG215 sticker** (`B0CHVWTRGC`) inside a clear **Ultra PRO penny sleeve** (`B0002TT3N4`) behind each real card, custom-printed card, or index-card monster your kids draw.
2. In the TCGField web app, open **Card Library**, pick any scanned or custom card, and click **Listen Tap** (or enter a UID) to pair a sleeved NTAG215 tag. You can **remap** a UID to another card or **unlink** it anytime right inside the library.
3. The PN532 reads the tag's permanent factory `UID` and maps `UID -> Card` immediately. Reassigning a tag to another card or game takes one second.
4. Test silent night-mode play: spin the EC11 dials to step Life Points, press the silent MX switches to trigger Attack/Phase changes, and watch the WS2812B diffuser pulse in sync with the floating hologram!

---

## Quick Troubleshooting

- **Hologram looks washed out:** Make sure both phones are at max OLED brightness, no overhead lamp shines straight onto the glass, and your background canvas is pure `#000000`.
- **Faint double edge on Player 1's view:** Indicates the Silver film is mounted on the **underside** (`~14%` soft ghost) rather than **top-side first-surface** (`~0.4%` ghost). If keeping film on the underside for scratch resistance, keep UI labels crisp and bold; avoid tiny hairline text.
- **PN532 isn't detected:** Verify the tiny onboard DIP switch is set to **I2C** and check `SDA`/`SCL` aren't swapped.
- **ESP32 resets during bright white summon flashes:** Lower WS2812B brightness cap in firmware (40–50% is still plenty bright behind a `1–1.5 mm` white diffuser) and make sure the `330Ω` resistor is in line on `DIN`.
- **Phone dims mid-duel:** Confirm you are using wired USB-C charging (never Qi wireless behind the phone) and verify Screen Wake Lock is active.

---

## Share What You Build

Thanks again for checking out TCGField! Whether you print the `$33` Tier 1 bridge or wire up the full Duel Console with a homemade card game, drop us a note, share your fixes or custom `game.json` packs, and send in photos or short duel clips so we can highlight your setup.

- **Feedback & Bugs:** [GitHub Issues](https://github.com/Azteriisk/TCGField/issues) · [Discussions](https://github.com/Azteriisk/TCGField/discussions)
- **Build Photos & Videos:** `[Community Showcase / Media Submission Link]`
- **Kit / Pre-Built Interest:** `[Kit / Pre-Built Interest Form Link]`
