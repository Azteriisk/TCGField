# TCGField Firmware — ESP32-S3 Tier 3 Duel Console (DRAFT)

> **Status: Draft / Untested on Hardware.** This PlatformIO project is complete in source and aligned with the PWA's `SyncMessage` protocol (`app/src/types.ts`), ready to compile and flash once Tier 3 electronics arrive.

Joins the same TCGField WebSocket room as Phone 1 and Phone 2 as Client #3 (`esp32-pad`), streaming **dual-sided PN532 NFC taps**, **EC11 rotary encoder LP/slot adjustments**, and **MX mechanical switch actions** while driving split **P1 / P2 WS2812B LED diffuser strips**.

## Pinout (`firmware/include/config.h`)

| Subsystem | ESP32-S3 GPIO | Notes |
| :--- | :--- | :--- |
| **PN532 V3 NFC (P1)** | `SDA=8`, `SCL=9` (`Wire`) | Set onboard DIP switch to **I2C** |
| **PN532 V3 NFC (P2, optional)** | `SDA=10`, `SCL=11` (`Wire1`) | Toggle via `ENABLE_SECOND_PN532` (dual hardware I2C, zero mux) |
| **WS2812B LED Strips (16 total)** | `DIN=12` (8× P1 + 8× P2 daisy-chained) | **`330Ω` series resistor** on `DIN`; capped at `115/255` & **`450 mA`** |
| **EC11 Encoder (P1)** | `CLK=4`, `DT=5`, `SW=6` | Turn = carousel / scroll / edit, Short press = `flip` (180° dossier), Long = `cycle_scope` (`FIELD`/`MY GY`/`OPP GY`/`ATK`) |
| **EC11 Encoder (P2)** | `CLK=15`, `DT=16`, `SW=17` | Turn = carousel / scroll / edit, Short press = `flip` (180° dossier), Long = `cycle_scope` (`FIELD`/`MY GY`/`OPP GY`/`ATK`) |
| **MX Switches (P1)** | `ACTION=7`, `PHASE=13` | `INPUT_PULLUP` (Action: short = `attack`/confirm/revive, long = `defend`; Phase: short = `next_step`/pass, long = `end_turn`) |
| **MX Switches (P2)** | `ACTION=18`, `PHASE=21` | `INPUT_PULLUP` (Action: short = `attack`/confirm/revive, long = `defend`; Phase: short = `next_step`/pass, long = `end_turn`) |

## 3 Easy Ways to Set Up or Update Wi-Fi (No Re-Flashing!)

1. **Phone-Only Captive Portal & Live Web Page (Easiest for End Users)**
   - On first boot (or if saved Wi-Fi isn't found after `15 s`), the ESP32-S3 starts an open Wi-Fi network named **`TCGField-Setup`**. Join it on your phone and visit **`http://192.168.4.1/`** to scan nearby 2.4 GHz networks, enter Wi-Fi credentials, and set your relay IP + Room Code.
   - Anytime after connecting, revisit **`http://<ESP32_IP>/`** from your phone or PC to update credentials, or hold the onboard **`BOOT`** button (`GPIO 0`) for **3 seconds** to reopen `TCGField-Setup` (LED pulses cyan).
2. **1-Click Browser USB Setup (Chrome / Edge)**
   - Open `https://tcgfield.azterisk.net` → **PAIR** → **WebSocket / ESP32** → **`Configure ESP32-S3 Wi-Fi & Room (USB)`** to save credentials, open the Setup AP, or reset Wi-Fi directly over USB using Web Serial.
3. **Interactive CLI Script**
   ```bash
   python firmware/setup_console.py            # guided setup (auto-detects COM port & LAN IP)
   python firmware/setup_console.py --status   # inspect live Wi-Fi / IP / relay / portal URL
   python firmware/setup_console.py --portal   # open TCGField-Setup AP
   python firmware/setup_console.py --reset-wifi
   python firmware/setup_console.py --flash    # compile, flash, then configure
   ```

## Build & Flash (PlatformIO)

1. Flash directly as-is — no hardcoded credentials needed! (Optional: create a gitignored `firmware/include/secrets.h` to override defaults.)
2. Compile and upload from `firmware/`:
   ```bash
   pio run -t upload
   pio device monitor -b 115200
   ```
3. Start the zero-dependency LAN WebSocket relay on your PC:
   ```bash
   node firmware/relay.mjs
   ```
   It prints your PC's LAN URL (e.g. `ws://192.168.x.x:8787/ws`) to enter into both the TCGField web app (**WS / ESP32** pairing mode) and the ESP32 (`SET_WS`).

## USB Serial Bench-Test CLI (Works With Bare ESP32 — No Parts Wired)

- `HELP` — List all bench-test commands
- `STATUS` — Print Wi-Fi state/IP, WebSocket target/state, portal mode/URL, and PN532 P1/P2 detection
- `SET_WIFI <ssid>|<password>` — Save Wi-Fi credentials to NVS and reconnect (password not echoed)
- `SET_WS <host> <port> <room>` — Save WebSocket relay target & room code to NVS and reconnect
- `WIFI_PORTAL` — Open the `TCGField-Setup` Wi-Fi configuration AP (`http://192.168.4.1/`)
- `RESET_WIFI` — Clear saved Wi-Fi credentials from NVS and reopen `TCGField-Setup`
- `TEST_LED` — Fire an `850 ms` vermilion attack sweep across both diffuser strips
- `SIM_TAP <p1|p2> <UID>` — Emit a simulated `NFC_TAP` message (e.g. `SIM_TAP p1 04:AA:BB:CC:DD`)
- `SIM_DIAL <p1|p2> <delta>` — Rotate virtual EC11 encoder (e.g. `SIM_DIAL p1 1` / `SIM_DIAL p1 -1`)
- `SIM_ATK <p1|p2>` — Press Action button (select / confirm / clash / revive)
- `SIM_DEF <p1|p2>` — Long-press Action button (`defend` / flip face-up)
- `SIM_FLIP <p1|p2>` — Press EC11 dial (`flip` 180° card dossier)
- `SIM_SCOPE <p1|p2>` — Long-press EC11 dial (`cycle_scope`: FIELD / MY GY / OPP GY / ATK)
- `SIM_PHASE <p1|p2>` — Press Phase button (`next_step` / menu Back)
- `SIM_END <p1|p2>` — Long-press Phase button (`end_turn`)
- `SIM_SCAN <p1|p2>` — Trigger Glass Scan (`scan`)
- `SIM_COIN <p1|p2>` — Trigger synced 3D coin flip (`coin`)

## Wiring Safety Checklist (Before First Power-On)

- Confirm both PN532 V3 DIP switches are set to **I2C** (`1=ON`, `2=OFF`).
- Confirm the **`330Ω` resistor** is wired in series between `GPIO 12` and the first LED's `DIN`.
- Keep `LED_MAX_MILLIAMPS` at `450` when powered from the UGREEN `X767` shared `20W` secondary USB-A rail.
- Verify no solder bridges between `5V`/`3V3` and `GND` with a multimeter before plugging in USB-C.

See [`docs/ARCHITECTURE.md`](../docs/ARCHITECTURE.md) and [`docs/BOM.md`](../docs/BOM.md) for full system specs.
