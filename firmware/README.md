# TCGField Firmware (Phase 5 — Planned)

This directory will house the **ESP32-S3** firmware for the optional **Tier 3 Duel Console**, joining the same TCGField room as Client #3 (`esp32-pad`) over WebSocket.

## Planned Hardware & Pin Budget (13–15 GPIOs)

| Component | Bus / Pins | Notes |
| :--- | :--- | :--- |
| **PN532 V3 NFC Reader (P1)** | I2C `Wire` (`SDA`/`SCL`, 2 GPIOs) | Set onboard DIP switch to **I2C** mode |
| **Optional 2nd PN532 V3 (P2)** | I2C `Wire1` (`SDA`/`SCL`, 2 GPIOs) | Dual hardware I2C on ESP32-S3 (zero mux chips) |
| **2× WS2812B LED Strips (~8 LEDs ea)** | 1 GPIO (daisy-chained) | **`330Ω` series resistor** on `DIN`; cap brightness ~40–50% |
| **2× EC11 Rotary Encoders (P1 & P2)** | 6 GPIOs (`CLK`/`DT`/`SW` × 2) | Spin to adjust LP/slot; press to confirm |
| **4× MX Mechanical Switches (2 ea)** | 4 GPIOs (`INPUT_PULLUP`) | Action/Attack & Phase/Scan triggers |

See [`docs/ARCHITECTURE.md`](../docs/ARCHITECTURE.md) and [`docs/BOM.md`](../docs/BOM.md) for the exact message protocol and parts list.
