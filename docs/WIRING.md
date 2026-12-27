# Tier 3 Wiring Guide — ESP32-S3 Dual-Sided Duel Console

> **Status: Draft awaiting physical hardware.** Every pin number and electrical constraint here matches [`firmware/include/config.h`](../firmware/include/config.h) pin-for-pin.

![TCGField Tier 3 ESP32-S3 Wiring Schematic](assets/tier3-wiring.svg)

## Power Budget (`UGREEN X767` 65W GaN Hub)
- **`USB-C1` (45W dedicated):** Player 1 Phone (`2 ft` 90° USB-C)
- **`USB-C2` (20W shared):** Player 2 Phone (`2 ft` 90° USB-C)
- **`USB-A` (5V, shares the 20W rail):** ESP32-S3 + 16× WS2812B LEDs + 1–2× PN532 V3 NFC readers
- **Current Safety:** Firmware caps FastLED at **`450 mA`** (`LED_BRIGHTNESS_CAP = 115`). Always put a **`330Ω` resistor** in series on `GPIO 12` before the first LED's `DIN`.

## Pin-by-Pin Table

| Component | Signal | ESP32-S3 GPIO | Power / Common | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **PN532 V3 (P1)** | `SDA` / `SCL` | `GPIO 8` / `GPIO 9` (`Wire`) | `3.3V` + `GND` | DIP switch: **I2C (`1=ON, 2=OFF`)** |
| **PN532 V3 (P2, opt.)** | `SDA` / `SCL` | `GPIO 10` / `GPIO 11` (`Wire1`) | `3.3V` + `GND` | Toggle `ENABLE_SECOND_PN532` in `config.h` |
| **WS2812B P1+P2 (16)** | `DIN` → `DOUT→DIN` | `GPIO 12` via **`330Ω`** | `5V` + `GND` | LEDs `0..7` = P1, `8..15` = P2 |
| **EC11 Dial (P1)** | `CLK` / `DT` / `SW` | `GPIO 4` / `5` / `6` | Common → `GND` | Short press = `defend`, long = `end_turn` |
| **EC11 Dial (P2)** | `CLK` / `DT` / `SW` | `GPIO 15` / `16` / `17` | Common → `GND` | Short press = `defend`, long = `end_turn` |
| **MX Switches (P1)** | `ACTION` / `PHASE` | `GPIO 7` / `GPIO 13` | Other pin → `GND` | `INPUT_PULLUP` (Action: `attack`/`activate`; Phase: `next_step`/`scan`) |
| **MX Switches (P2)** | `ACTION` / `PHASE` | `GPIO 18` / `GPIO 21` | Other pin → `GND` | `INPUT_PULLUP` (routed through `14 mm` base channel) |

## Pre-Power Smoke-Test Checklist
1. Set both PN532 V3 DIP switches to **I2C (`1=ON, 2=OFF`)**.
2. Continuity-check **`5V` ↔ `GND`** and **`3V3` ↔ `GND`** with a multimeter before plugging in USB-C (confirm no solder bridges).
3. Confirm the **`330Ω` resistor** is inline between `GPIO 12` and P1 LED strip `DIN`.
4. Flash via PlatformIO (`cd firmware && pio run -t upload`), open Serial Monitor at `115200` baud, and run:
   - `STATUS` → confirm `nfcP1=1` (and `nfcP2=1` if installed)
   - `TEST_LED` → confirm a smooth vermilion sweep across P1 then P2
   - `SIM_TAP p1 04:AA:BB:CC:DD` → confirm WebSocket message emits cleanly
