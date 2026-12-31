/**
 * TCGField — ESP32-S3 Tier 3 Dual-Sided Duel Console Firmware (DRAFT — Untested)
 *
 * Connects to the same TCGField WebSocket room as Phone 1 and Phone 2 as Client #3
 * (`esp32-pad`), streaming NTAG215 NFC taps, EC11 encoder LP/slot adjustments,
 * and MX mechanical switch actions while mirroring live VFX onto split WS2812B strips.
 *
 * USB Serial Bench-Test CLI (115200 baud, works without NFC/buttons/dials/LEDs):
 *   HELP
 *   STATUS
 *   SET_WIFI <ssid>|<password>
 *   SET_WS <host> <port> <room>
 *   WIFI_PORTAL
 *   RESET_WIFI
 *   TEST_LED
 *   SIM_TAP <p1|p2> <UID>
 *   SIM_DIAL <p1|p2> <delta>
 *   SIM_ATK <p1|p2>   | SIM_DEF <p1|p2>   | SIM_FLIP <p1|p2> | SIM_SCOPE <p1|p2>
 *   SIM_PHASE <p1|p2> | SIM_END <p1|p2>   | SIM_SCAN <p1|p2> | SIM_COIN <p1|p2>
 */

#include <Arduino.h>
#include <Preferences.h>
#include <WiFi.h>
#include <WebSocketsClient.h>

#include "../include/config.h"
#include "../include/protocol.h"
#include "inputs.h"
#include "led_fx.h"
#include "nfc_dual.h"
#include "wifi_portal.h"

static WebSocketsClient gWs;
static Preferences gPrefs;
static LedFxController gLeds;
static DuelInputs gInputs;
static DualNfcReaders gNfc;
static WifiConfigPortal gPortal;

static String gWifiSsid = TCGFIELD_WIFI_SSID;
static String gWifiPass = TCGFIELD_WIFI_PASSWORD;
static String gWsHost = TCGFIELD_WS_HOST;
static uint16_t gWsPort = TCGFIELD_WS_PORT;
static String gRoomCode = TCGFIELD_ROOM_CODE;

static bool gWsConnected = false;
static uint32_t gLastHeartbeatMs = 0;
static uint32_t gLastWifiCheckMs = 0;
static uint32_t gWifiConnectStartMs = 0;
static uint32_t gBootBtnDownMs = 0;
static bool gBootBtnHandled = false;
static uint32_t gLastApLedPulseMs = 0;
static bool gPortalAutoOpened = false;
static String gSerialBuf;

static const int PIN_BOOT_BTN = 0;

static const char* playerName(uint8_t idx) {
  return idx == 1 ? "p2" : "p1";
}

static void loadRuntimeConfig() {
  gPrefs.begin("tcgfield", true);
  gWifiSsid = gPrefs.getString("ssid", TCGFIELD_WIFI_SSID);
  gWifiPass = gPrefs.getString("pass", TCGFIELD_WIFI_PASSWORD);
  gWsHost = gPrefs.getString("wsHost", TCGFIELD_WS_HOST);
  gWsPort = gPrefs.getUShort("wsPort", TCGFIELD_WS_PORT);
  gRoomCode = gPrefs.getString("room", TCGFIELD_ROOM_CODE);
  gPrefs.end();
  gRoomCode.toUpperCase();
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
      Serial.printf("[WS] Connected to TCGField room %s\n", gRoomCode.c_str());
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

static void startWebSocket() {
  gWsConnected = false;
  gLeds.setConnected(false);
  String cleanHost = gWsHost;
  cleanHost.trim();
  bool isTls = (gWsPort == 443);
  if (cleanHost.startsWith("wss://") || cleanHost.startsWith("WSS://")) {
    isTls = true;
    cleanHost = cleanHost.substring(6);
  } else if (cleanHost.startsWith("ws://") || cleanHost.startsWith("WS://")) {
    cleanHost = cleanHost.substring(5);
  }
  int slashIdx = cleanHost.indexOf('/');
  if (slashIdx > 0) cleanHost = cleanHost.substring(0, slashIdx);

  String wsPath = String(TCGFIELD_WS_PATH) + "?room=" + gRoomCode +
                  "&client=" + TCGFIELD_CLIENT_ID;
  Serial.printf("[WS] Target %s://%s:%u%s\n", isTls ? "wss" : "ws", cleanHost.c_str(), gWsPort, wsPath.c_str());
  if (isTls) {
    // Empty fingerprint "" + empty subprotocol "" so Cloudflare Workers accepts the TLS WebSocket handshake
    gWs.beginSSL(cleanHost.c_str(), gWsPort, wsPath.c_str(), "", "");
  } else {
    gWs.begin(cleanHost.c_str(), gWsPort, wsPath.c_str(), "");
  }
  gWs.onEvent(onWsEvent);
  gWs.setReconnectInterval(WS_RECONNECT_MS);
}

static void connectNetwork() {
  if (!gPortal.isApActive()) {
    WiFi.mode(WIFI_STA);
  }
  gPortalAutoOpened = false;
  if (gWifiSsid.length() > 0 && gWifiSsid != "YOUR_WIFI_SSID") {
    WiFi.disconnect(false);
    WiFi.begin(gWifiSsid.c_str(), gWifiPass.c_str());
    gWifiConnectStartMs = millis();
    Serial.printf("[WIFI] Connecting to %s...\n", gWifiSsid.c_str());
  } else {
    gWifiConnectStartMs = 0;
    Serial.println("[WIFI] SSID not configured yet. Opening 'TCGField-Setup' portal (or use SET_WIFI).");
    gPortal.startApPortal();
  }
  startWebSocket();
}

static void printHelp() {
  Serial.println(
      "[CLI] Commands:\n"
      "  HELP\n"
      "  STATUS\n"
      "  SET_WIFI <ssid>|<password>\n"
      "  SET_WS <host> <port> <room>\n"
      "  WIFI_PORTAL\n"
      "  RESET_WIFI\n"
      "  TEST_LED\n"
      "  SIM_TAP <p1|p2> <UID>\n"
      "  SIM_DIAL <p1|p2> <delta>\n"
      "  SIM_ATK <p1|p2>   | SIM_DEF <p1|p2>   | SIM_FLIP <p1|p2> | SIM_SCOPE <p1|p2>\n"
      "  SIM_PHASE <p1|p2> | SIM_END <p1|p2>   | SIM_SCAN <p1|p2> | SIM_COIN <p1|p2>");
}

static String normalizeOwnerArg(String raw) {
  raw.trim();
  raw.toLowerCase();
  return raw == "p2" ? "p2" : "p1";
}

static void handleSimButton(const String& ownerArg, const char* action, const char* ledKind, uint32_t color) {
  String owner = normalizeOwnerArg(ownerArg);
  sendRoomJson(encodeButtonAction(owner, action));
  gLeds.trigger(ledKind, owner, color, 650);
  Serial.printf("[SIM] %s button -> %s\n", owner.c_str(), action);
}

static void handleSerialCommand(String cmd) {
  cmd.trim();
  if (cmd.length() == 0) return;

  if (cmd.equalsIgnoreCase("HELP")) {
    printHelp();
  } else if (cmd.equalsIgnoreCase("STATUS")) {
    String curIp = WiFi.isConnected() ? WiFi.localIP().toString() : (gPortal.isApActive() ? "192.168.4.1" : "0.0.0.0");
    bool isTls = (gWsPort == 443) || gWsHost.startsWith("wss://") || gWsHost.startsWith("WSS://");
    Serial.printf(
        "[STATUS] wifi=%s ip=%s ssid=%s ws=%s target=%s://%s:%u%s?room=%s portal=%s url=http://%s/ nfcP1=%d nfcP2=%d\n",
        WiFi.isConnected() ? "UP" : "DOWN",
        curIp.c_str(),
        gWifiSsid.c_str(),
        gWsConnected ? "UP" : "DOWN",
        isTls ? "wss" : "ws",
        gWsHost.c_str(),
        gWsPort,
        TCGFIELD_WS_PATH,
        gRoomCode.c_str(),
        gPortal.isApActive() ? "AP" : "LAN",
        curIp.c_str(),
        gNfc.p1Online(),
        gNfc.p2Online());
  } else if (cmd.equalsIgnoreCase("WIFI_PORTAL")) {
    gPortal.startApPortal();
    gLeds.trigger("activate", "", 0x38BDF8, 1200);
  } else if (cmd.equalsIgnoreCase("RESET_WIFI")) {
    gPrefs.begin("tcgfield", false);
    gPrefs.remove("ssid");
    gPrefs.remove("pass");
    gPrefs.end();
    gWifiSsid = "";
    gWifiPass = "";
    WiFi.disconnect(false);
    gPortal.startApPortal();
    gLeds.trigger("activate", "", 0x38BDF8, 1200);
    Serial.println("[CLI] Cleared saved Wi-Fi credentials. Connect to 'TCGField-Setup' at http://192.168.4.1/");
  } else if (cmd.startsWith("SET_WIFI ")) {
    String rest = cmd.substring(9);
    int sep = rest.indexOf('|');
    if (sep <= 0) {
      Serial.println("[CLI] Usage: SET_WIFI <ssid>|<password>");
      return;
    }
    String ssid = rest.substring(0, sep);
    String pass = rest.substring(sep + 1);
    ssid.trim();
    gPrefs.begin("tcgfield", false);
    gPrefs.putString("ssid", ssid);
    gPrefs.putString("pass", pass);
    gPrefs.end();
    gWifiSsid = ssid;
    gWifiPass = pass;
    Serial.printf("[CLI] Saved Wi-Fi SSID '%s' to NVS (password hidden). Reconnecting...\n", ssid.c_str());
    connectNetwork();
  } else if (cmd.startsWith("SET_WS ")) {
    String rest = cmd.substring(7);
    rest.trim();
    int sp1 = rest.indexOf(' ');
    int sp2 = sp1 > 0 ? rest.indexOf(' ', sp1 + 1) : -1;
    if (sp1 <= 0 || sp2 <= sp1) {
      Serial.println("[CLI] Usage: SET_WS <host> <port> <room>");
      return;
    }
    String host = rest.substring(0, sp1);
    int port = rest.substring(sp1 + 1, sp2).toInt();
    String room = rest.substring(sp2 + 1);
    host.trim();
    room.trim();
    room.toUpperCase();
    if (port <= 0 || port > 65535 || host.length() == 0 || room.length() == 0) {
      Serial.println("[CLI] Invalid host, port, or room code.");
      return;
    }
    gPrefs.begin("tcgfield", false);
    gPrefs.putString("wsHost", host);
    gPrefs.putUShort("wsPort", static_cast<uint16_t>(port));
    gPrefs.putString("room", room);
    gPrefs.end();
    gWsHost = host;
    gWsPort = static_cast<uint16_t>(port);
    gRoomCode = room;
    Serial.printf("[CLI] Saved WS target ws://%s:%u%s?room=%s to NVS. Reconnecting...\n",
                  gWsHost.c_str(), gWsPort, TCGFIELD_WS_PATH, gRoomCode.c_str());
    startWebSocket();
  } else if (cmd.equalsIgnoreCase("TEST_LED")) {
    Serial.println("[CLI] Running LED sweep...");
    gLeds.trigger("attack", "", 0xFF5422, 850);
  } else if (cmd.startsWith("SIM_TAP ")) {
    int sp = cmd.indexOf(' ', 8);
    if (sp > 8) {
      String owner = normalizeOwnerArg(cmd.substring(8, sp));
      String uid = cmd.substring(sp + 1);
      uid.trim();
      uid.toUpperCase();
      sendRoomJson(encodeNfcTap(owner, uid));
      gLeds.trigger("summon", owner, 0xFF5422, 700);
      Serial.printf("[SIM] %s tap -> %s\n", owner.c_str(), uid.c_str());
    } else {
      Serial.println("[CLI] Usage: SIM_TAP <p1|p2> <UID>");
    }
  } else if (cmd.startsWith("SIM_DIAL ")) {
    int sp = cmd.indexOf(' ', 9);
    if (sp > 9) {
      String owner = normalizeOwnerArg(cmd.substring(9, sp));
      int delta = cmd.substring(sp + 1).toInt();
      if (delta == 0) delta = 1;
      sendRoomJson(encodeEncoderDelta(owner, delta));
      Serial.printf("[SIM] %s encoder -> %d\n", owner.c_str(), delta);
    } else {
      Serial.println("[CLI] Usage: SIM_DIAL <p1|p2> <delta>");
    }
  } else if (cmd.startsWith("SIM_ATK ")) {
    handleSimButton(cmd.substring(8), "attack", "attack", 0xFF5422);
  } else if (cmd.startsWith("SIM_DEF ")) {
    handleSimButton(cmd.substring(8), "defend", "defend", 0xE5A93B);
  } else if (cmd.startsWith("SIM_FLIP ")) {
    handleSimButton(cmd.substring(9), "flip", "activate", 0x38BDF8);
  } else if (cmd.startsWith("SIM_SCOPE ")) {
    handleSimButton(cmd.substring(10), "cycle_scope", "activate", 0xA855F7);
  } else if (cmd.startsWith("SIM_PHASE ")) {
    handleSimButton(cmd.substring(10), "next_step", "scan", 0x38BDF8);
  } else if (cmd.startsWith("SIM_END ")) {
    handleSimButton(cmd.substring(8), "end_turn", "scan", 0xE5A93B);
  } else if (cmd.startsWith("SIM_SCAN ")) {
    handleSimButton(cmd.substring(9), "scan", "scan", 0x2FC27B);
  } else if (cmd.startsWith("SIM_COIN ")) {
    handleSimButton(cmd.substring(9), "coin", "activate", 0xE5A93B);
  } else {
    printHelp();
  }
}

void setup() {
  Serial.begin(115200);
  delay(200);
  Serial.println("\n=== TCGField ESP32-S3 Tier 3 Console ===");

  pinMode(PIN_BOOT_BTN, INPUT_PULLUP);
  loadRuntimeConfig();
  gLeds.begin();
  gInputs.begin();
  gNfc.begin();
  // Initialize lwIP / Wi-Fi stack before starting WebServer (prevents xQueueSemaphoreTake assert)
  WiFi.mode(WIFI_STA);
  gPortal.begin(
      [](bool& wifiUp, bool& wsUp, String& ip, String& ssid, String& wsHost, uint16_t& wsPort, String& room) {
        wifiUp = WiFi.isConnected();
        wsUp = gWsConnected;
        ip = wifiUp ? WiFi.localIP().toString() : (gPortal.isApActive() ? "192.168.4.1" : "0.0.0.0");
        ssid = gWifiSsid;
        wsHost = gWsHost;
        wsPort = gWsPort;
        room = gRoomCode;
        return String();
      },
      []() {
        loadRuntimeConfig();
        connectNetwork();
      },
      []() {
        gWifiSsid = "";
        gWifiPass = "";
        WiFi.disconnect(false);
      });
  connectNetwork();
  printHelp();
}

void loop() {
  uint32_t nowMs = millis();

  // Hold onboard BOOT button (GPIO 0) for 3s to open TCGField-Setup Wi-Fi portal
  if (digitalRead(PIN_BOOT_BTN) == LOW) {
    if (gBootBtnDownMs == 0) {
      gBootBtnDownMs = nowMs;
      gBootBtnHandled = false;
    } else if (!gBootBtnHandled && (nowMs - gBootBtnDownMs) >= 3000) {
      gBootBtnHandled = true;
      Serial.println("[BOOT] Held 3s — opening TCGField-Setup Wi-Fi portal");
      gPortal.startApPortal();
      gLeds.trigger("activate", "", 0x38BDF8, 1200);
    }
  } else {
    gBootBtnDownMs = 0;
    gBootBtnHandled = false;
  }

  // Auto-open SoftAP if saved Wi-Fi fails to connect after 15s (e.g. moved to a new house)
  if (!WiFi.isConnected() && !gPortal.isApActive() && !gPortalAutoOpened &&
      gWifiConnectStartMs > 0 && (nowMs - gWifiConnectStartMs) >= 15000) {
    gPortalAutoOpened = true;
    Serial.println("[WIFI] Could not connect after 15s — opening 'TCGField-Setup' portal");
    gPortal.startApPortal();
  }
  // Automatically close SoftAP once STA Wi-Fi connects successfully
  if (WiFi.isConnected() && gPortal.isApActive()) {
    Serial.printf("[WIFI] Connected (%s) — closing setup portal\n", WiFi.localIP().toString().c_str());
    gPortal.stopApPortal();
  }

  if (gPortal.isApActive() && (nowMs - gLastApLedPulseMs) >= 2200) {
    gLastApLedPulseMs = nowMs;
    gLeds.trigger("activate", "", 0x38BDF8, 700);
  }

  if (nowMs - gLastWifiCheckMs > 10000) {
    gLastWifiCheckMs = nowMs;
    if (gWifiSsid.length() > 0 && gWifiSsid != "YOUR_WIFI_SSID" && !WiFi.isConnected() && !gPortal.isApActive()) {
      WiFi.reconnect();
    }
  }

  gPortal.loop();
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
