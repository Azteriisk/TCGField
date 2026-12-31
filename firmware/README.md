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

## Build & Flash (PlatformIO)

1. Edit `TCGFIELD_WIFI_SSID`, `TCGFIELD_WIFI_PASSWORD`, `TCGFIELD_WS_HOST`, and `TCGFIELD_ROOM_CODE` in [`include/config.h`](include/config.h).
2. Compile and upload from `firmware/`:
   ```bash
   pio run -t upload
   pio device monitor -b 115200
   ```

## USB Serial Bench-Test CLI (No NFC/WS Required)

- `STATUS` — Print Wi-Fi, WebSocket, and PN532 P1/P2 detection state
- `TEST_LED` — Fire an `850 ms` vermilion attack sweep across both diffuser strips
- `SIM_TAP p1 04:AA:BB:CC:DD` — Emit a simulated `NFC_TAP` message for Player 1
- `SIM_ATK p1` — Emit a simulated `CONSOLE_INPUT` (`attack`) message for Player 1

## Wiring Safety Checklist (Before First Power-On)

- Confirm both PN532 V3 DIP switches are set to **I2C** (`1=ON`, `2=OFF`).
- Confirm the **`330Ω` resistor** is wired in series between `GPIO 12` and the first LED's `DIN`.
- Keep `LED_MAX_MILLIAMPS` at `450` when powered from the UGREEN `X767` shared `20W` secondary USB-A rail.
- Verify no solder bridges between `5V`/`3V3` and `GND` with a multimeter before plugging in USB-C.

See [`docs/ARCHITECTURE.md`](../docs/ARCHITECTURE.md) and [`docs/BOM.md`](../docs/BOM.md) for full system specs.
