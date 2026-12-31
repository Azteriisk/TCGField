#pragma once

/**
 * TCGField — ESP32-S3 Tier 3 Duel Console Configuration (DRAFT — Untested)
 *
 * Power Safety:
 *   The UGREEN X767 65W hub shares 20W across USB-C2/3/4 + USB-A.
 *   Keep FastLED power limiting enabled and brightness capped so simultaneous
 *   Phone 2 charging and bright summon flashes stay safely inside the 5V rail.
 *   ALWAYS place a 330 ohm resistor in series on PIN_WS2812_DATA.
 */

// ---------------------------------------------------------------------------
// Network & Room Defaults (override via gitignored secrets.h OR USB Serial SET_WIFI/SET_WS)
// ---------------------------------------------------------------------------
#if __has_include("secrets.h")
#include "secrets.h"
#endif

#ifndef TCGFIELD_WIFI_SSID
#define TCGFIELD_WIFI_SSID      "YOUR_WIFI_SSID"
#endif
#ifndef TCGFIELD_WIFI_PASSWORD
#define TCGFIELD_WIFI_PASSWORD  "YOUR_WIFI_PASSWORD"
#endif
#ifndef TCGFIELD_WS_HOST
#define TCGFIELD_WS_HOST        "tcgfield-relay.azteriisk.workers.dev"
#endif
#ifndef TCGFIELD_WS_PORT
#define TCGFIELD_WS_PORT        443
#endif
#ifndef TCGFIELD_WS_PATH
#define TCGFIELD_WS_PATH        "/ws"
#endif
#ifndef TCGFIELD_ROOM_CODE
#define TCGFIELD_ROOM_CODE      "DUEL-4821"
#endif
#ifndef TCGFIELD_CLIENT_ID
#define TCGFIELD_CLIENT_ID      "esp32-pad"
#endif

// ---------------------------------------------------------------------------
// Dual Hardware I2C — PN532 V3 NFC Readers (DIP switches set to I2C mode!)
// ---------------------------------------------------------------------------
#define PIN_NFC_P1_SDA          8
#define PIN_NFC_P1_SCL          9

#define ENABLE_SECOND_PN532     1   // Set to 0 for single-reader P1 builds
#define PIN_NFC_P2_SDA          10
#define PIN_NFC_P2_SCL          11

#define NFC_I2C_TIMEOUT_MS      35  // Keep loop responsive for encoders/LEDs
#define NFC_REPEAT_COOLDOWN_MS  1500

// ---------------------------------------------------------------------------
// WS2812B LED Diffuser Strips (1 GPIO daisy-chained: 0..7 = P1, 8..15 = P2)
// ---------------------------------------------------------------------------
#define PIN_WS2812_DATA         12
#define LEDS_PER_PLAYER         8
#define LED_TOTAL_COUNT         (LEDS_PER_PLAYER * 2)
#define LED_BRIGHTNESS_CAP      115 // ~45% cap
#define LED_MAX_MILLIAMPS       450 // Hard FastLED current budget at 5V

// ---------------------------------------------------------------------------
// 2x EC11 Push-Button Rotary Encoders (Life / Slot Dials)
// ---------------------------------------------------------------------------
#define PIN_ENC_P1_CLK          4
#define PIN_ENC_P1_DT           5
#define PIN_ENC_P1_SW           6

#define PIN_ENC_P2_CLK          15
#define PIN_ENC_P2_DT           16
#define PIN_ENC_P2_SW           17

// ---------------------------------------------------------------------------
// 4x MX Mechanical Switches (2 per player, INPUT_PULLUP, active LOW)
//   Action key: short = attack, long = activate
//   Phase key:  short = next_step, long = scan
// ---------------------------------------------------------------------------
#define PIN_SW_P1_ACTION        7
#define PIN_SW_P1_PHASE         13

#define PIN_SW_P2_ACTION        18
#define PIN_SW_P2_PHASE         21

#define BTN_DEBOUNCE_MS         25
#define BTN_LONG_PRESS_MS       550
#define WS_RECONNECT_MS         3000
#define WS_HEARTBEAT_MS         15000
