#pragma once

#include <Arduino.h>
#include <ArduinoJson.h>

/**
 * TCGField SyncMessage JSON Protocol (mirrors app/src/types.ts)
 *
 * Outgoing (ESP32 -> Room):
 *   { "type": "NFC_TAP", "uid": "04:AA:BB:CC:DD:EE:FF", "owner": "p1" }
 *   { "type": "CONSOLE_INPUT", "player": "p1", "control": "encoder", "delta": 1 }
 *   { "type": "CONSOLE_INPUT", "player": "p1", "control": "button", "action": "attack" }
 *   { "type": "PING", "ts": 123456 }
 *
 * Incoming (Room -> ESP32):
 *   STATE_SYNC, SUMMON_CARD, TRIGGER_VFX, LED_PULSE
 */

struct ParsedRoomEvent {
  bool valid = false;
  bool hasLedTrigger = false;
  bool hasTurnUpdate = false;
  String kind;          // "summon" | "attack" | "defend" | "activate" | "counter" | "scan"
  String owner;         // "p1" | "p2" | "" (both)
  uint32_t colorHex = 0xFF5422;
  uint16_t durationMs = 650;
  String turn;          // "p1" | "p2"
};

inline uint32_t parseHexColor(const char* raw, uint32_t fallback = 0xFF5422) {
  if (!raw || raw[0] == '\0') return fallback;
  const char* s = (raw[0] == '#') ? raw + 1 : raw;
  char* endPtr = nullptr;
  unsigned long v = strtoul(s, &endPtr, 16);
  if (endPtr == s) return fallback;
  return static_cast<uint32_t>(v & 0xFFFFFF);
}

inline String encodeNfcTap(const String& owner, const String& uid) {
  JsonDocument doc;
  doc["type"] = "NFC_TAP";
  doc["uid"] = uid;
  doc["owner"] = owner;
  String out;
  serializeJson(doc, out);
  return out;
}

inline String encodeEncoderDelta(const String& player, int delta) {
  JsonDocument doc;
  doc["type"] = "CONSOLE_INPUT";
  doc["player"] = player;
  doc["control"] = "encoder";
  doc["delta"] = delta;
  String out;
  serializeJson(doc, out);
  return out;
}

inline String encodeButtonAction(const String& player, const char* action) {
  JsonDocument doc;
  doc["type"] = "CONSOLE_INPUT";
  doc["player"] = player;
  doc["control"] = "button";
  doc["action"] = action;
  String out;
  serializeJson(doc, out);
  return out;
}

inline String encodePing(uint32_t tsMs) {
  JsonDocument doc;
  doc["type"] = "PING";
  doc["ts"] = tsMs;
  String out;
  serializeJson(doc, out);
  return out;
}

inline ParsedRoomEvent parseIncomingMessage(const char* json) {
  ParsedRoomEvent ev;
  JsonDocument doc;
  if (deserializeJson(doc, json) != DeserializationError::Ok) return ev;

  const char* type = doc["type"] | "";
  ev.valid = true;

  if (strcmp(type, "STATE_SYNC") == 0) {
    const char* t = doc["state"]["turn"] | "";
    if (strlen(t) > 0) {
      ev.hasTurnUpdate = true;
      ev.turn = t;
    }
  } else if (strcmp(type, "SUMMON_CARD") == 0) {
    ev.hasLedTrigger = true;
    ev.kind = "summon";
    ev.owner = doc["player"] | "p1";
    ev.colorHex = parseHexColor(doc["card"]["accentColor"] | "#FF5422");
    ev.durationMs = 800;
  } else if (strcmp(type, "TRIGGER_VFX") == 0) {
    ev.hasLedTrigger = true;
    ev.kind = doc["event"]["kind"] | "activate";
    ev.owner = doc["event"]["from"] | "";
    ev.colorHex = parseHexColor(doc["event"]["color"] | "#FF5422");
    ev.durationMs = 700;
  } else if (strcmp(type, "LED_PULSE") == 0) {
    ev.hasLedTrigger = true;
    ev.kind = doc["pattern"] | "summon";
    ev.owner = doc["owner"] | "";
    ev.colorHex = parseHexColor(doc["color"] | "#FF5422");
    ev.durationMs = doc["durationMs"] | 650;
  }
  return ev;
}
