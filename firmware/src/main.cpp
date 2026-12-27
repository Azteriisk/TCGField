/**
 * TCGField — ESP32-S3 Tier 3 Dual-Sided Duel Console Firmware (DRAFT — Untested)
 *
 * Connects to the same TCGField WebSocket room as Phone 1 and Phone 2 as Client #3
 * (`esp32-pad`), streaming NTAG215 NFC taps, EC11 encoder LP/slot adjustments,
 * and MX mechanical switch actions while mirroring live VFX onto split WS2812B strips.
 *
 * USB Serial Bench-Test CLI (115200 baud, works without NFC/WebSocket hardware):
 *   STATUS
 *   TEST_LED
 *   SIM_TAP p1 04:AA:BB:CC:DD
 *   SIM_ATK p1
 */

#include <Arduino.h>
#include <WiFi.h>
#include <WebSocketsClient.h>

#include "../include/config.h"
#include "../include/protocol.h"
#include "inputs.h"
#include "led_fx.h"
#include "nfc_dual.h"

static WebSocketsClient gWs;
static LedFxController gLeds;
static DuelInputs gInputs;
static DualNfcReaders gNfc;

static bool gWsConnected = false;
static uint32_t gLastHeartbeatMs = 0;
static uint32_t gLastWifiCheckMs = 0;
static String gSerialBuf;

static const char* playerName(uint8_t idx) {
  return idx == 1 ? "p2" : "p1";
}

static void sendRoomJson(const String& payload) {
  if (gWsConnected) {
    String copy = payload;
    gWs.sendTXT(copy);
  } else {
    Serial.printf("[WS-OFFLINE] %s\n", payload.c_str());
  }
}

static void onWsEvent(WStype_t type, uint8_t* payload, size_t length) {
  switch (type) {
    case WStype_CONNECTED:
      gWsConnected = true;
      gLeds.setConnected(true);
      Serial.println("[WS] Connected to TCGField room");
      gLeds.trigger("scan", "", 0x2FC27B, 450);
      break;

    case WStype_DISCONNECTED:
      gWsConnected = false;
      gLeds.setConnected(false);
      Serial.println("[WS] Disconnected — will auto-reconnect");
      break;

    case WStype_TEXT: {
      if (!payload || length == 0) break;
      String raw;
      raw.reserve(length + 1);
      for (size_t i = 0; i < length; i++) raw += static_cast<char>(payload[i]);
      ParsedRoomEvent ev = parseIncomingMessage(raw.c_str());
      if (ev.hasTurnUpdate) gLeds.setTurn(ev.turn);
      if (ev.hasLedTrigger) gLeds.trigger(ev.kind, ev.owner, ev.colorHex, ev.durationMs);
      break;
    }

    default:
      break;
  }
}

static void connectNetwork() {
  WiFi.mode(WIFI_STA);
  WiFi.begin(TCGFIELD_WIFI_SSID, TCGFIELD_WIFI_PASSWORD);
  Serial.printf("[WIFI] Connecting to %s...\n", TCGFIELD_WIFI_SSID);

  String wsPath = String(TCGFIELD_WS_PATH) + "?room=" + TCGFIELD_ROOM_CODE +
                  "&client=" + TCGFIELD_CLIENT_ID;
  gWs.begin(TCGFIELD_WS_HOST, TCGFIELD_WS_PORT, wsPath.c_str());
  gWs.onEvent(onWsEvent);
  gWs.setReconnectInterval(WS_RECONNECT_MS);
}

static void handleSerialCommand(String cmd) {
  cmd.trim();
  if (cmd.length() == 0) return;

  if (cmd.equalsIgnoreCase("STATUS")) {
    Serial.printf(
        "[STATUS] wifi=%s ws=%s nfcP1=%d nfcP2=%d room=%s\n",
        WiFi.isConnected() ? "UP" : "DOWN",
        gWsConnected ? "UP" : "DOWN",
        gNfc.p1Online(),
        gNfc.p2Online(),
        TCGFIELD_ROOM_CODE);
  } else if (cmd.equalsIgnoreCase("TEST_LED")) {
    Serial.println("[CLI] Running LED sweep...");
    gLeds.trigger("attack", "", 0xFF5422, 850);
  } else if (cmd.startsWith("SIM_TAP ")) {
    int sp = cmd.indexOf(' ', 8);
    if (sp > 8) {
      String owner = cmd.substring(8, sp);
      String uid = cmd.substring(sp + 1);
      uid.trim();
      uid.toUpperCase();
      sendRoomJson(encodeNfcTap(owner, uid));
      gLeds.trigger("summon", owner, 0xFF5422, 700);
    }
  } else if (cmd.startsWith("SIM_ATK ")) {
    String owner = cmd.substring(8);
    owner.trim();
    sendRoomJson(encodeButtonAction(owner, "attack"));
    gLeds.trigger("attack", owner, 0xFF5422, 700);
  } else {
    Serial.println("[CLI] Commands: STATUS | TEST_LED | SIM_TAP <p1|p2> <UID> | SIM_ATK <p1|p2>");
  }
}

void setup() {
  Serial.begin(115200);
  delay(200);
  Serial.println("\n=== TCGField ESP32-S3 Tier 3 Console (DRAFT) ===");

  gLeds.begin();
  gInputs.begin();
  gNfc.begin();
  connectNetwork();
}

void loop() {
  uint32_t nowMs = millis();

  if (nowMs - gLastWifiCheckMs > 10000) {
    gLastWifiCheckMs = nowMs;
    if (!WiFi.isConnected()) {
      WiFi.reconnect();
    }
  }

  gWs.loop();

  if (gWsConnected && (nowMs - gLastHeartbeatMs) >= WS_HEARTBEAT_MS) {
    gLastHeartbeatMs = nowMs;
    sendRoomJson(encodePing(nowMs));
  }

  InputEvent ie;
  if (gInputs.poll(nowMs, ie)) {
    const char* p = playerName(ie.playerIdx);
    if (ie.isEncoder) {
      sendRoomJson(encodeEncoderDelta(p, ie.delta));
    } else {
      sendRoomJson(encodeButtonAction(p, ie.action));
      if (strcmp(ie.action, "attack") == 0) gLeds.trigger("attack", p, 0xFF5422, 650);
      else if (strcmp(ie.action, "defend") == 0) gLeds.trigger("defend", p, 0xE5A93B, 600);
      else if (strcmp(ie.action, "scan") == 0) gLeds.trigger("scan", p, 0xFFFFFF, 380);
    }
  }

  NfcTapEvent tap;
  if (gNfc.poll(nowMs, tap)) {
    const char* p = playerName(tap.playerIdx);
    Serial.printf("[NFC] %s tapped %s\n", p, tap.uid.c_str());
    sendRoomJson(encodeNfcTap(p, tap.uid));
    gLeds.trigger("summon", p, 0xFF5422, 750);
  }

  while (Serial.available()) {
    char c = static_cast<char>(Serial.read());
    if (c == '\n' || c == '\r') {
      handleSerialCommand(gSerialBuf);
      gSerialBuf = "";
    } else {
      gSerialBuf += c;
    }
  }

  gLeds.update(nowMs);
}
