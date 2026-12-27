#include "nfc_dual.h"

#include <Wire.h>
#include <Adafruit_PN532.h>
#include "../include/config.h"

// Note: Using IRQ/RESET = -1 puts Adafruit_PN532 into pure I2C mode.
// Confirm the physical PN532 V3 DIP switches are set to I2C (1=ON, 2=OFF).
static Adafruit_PN532 gNfcP1(-1, -1, &Wire);
#if ENABLE_SECOND_PN532
static Adafruit_PN532 gNfcP2(-1, -1, &Wire1);
#endif

String DualNfcReaders::formatUid(const uint8_t* uid, uint8_t len) {
  String out;
  for (uint8_t i = 0; i < len; i++) {
    if (i > 0) out += ':';
    if (uid[i] < 0x10) out += '0';
    out += String(uid[i], HEX);
  }
  out.toUpperCase();
  return out;
}

void DualNfcReaders::begin() {
  Wire.begin(PIN_NFC_P1_SDA, PIN_NFC_P1_SCL);
  gNfcP1.begin();
  uint32_t v1 = gNfcP1.getFirmwareVersion();
  if (v1) {
    gNfcP1.SAMConfig();
    p1Ready_ = true;
    Serial.printf("[NFC] P1 PN532 ready (fw 0x%08lX)\n", static_cast<unsigned long>(v1));
  } else {
    Serial.println("[NFC] P1 PN532 not detected on Wire");
  }

#if ENABLE_SECOND_PN532
  Wire1.begin(PIN_NFC_P2_SDA, PIN_NFC_P2_SCL);
  gNfcP2.begin();
  uint32_t v2 = gNfcP2.getFirmwareVersion();
  if (v2) {
    gNfcP2.SAMConfig();
    p2Ready_ = true;
    Serial.printf("[NFC] P2 PN532 ready (fw 0x%08lX)\n", static_cast<unsigned long>(v2));
  } else {
    Serial.println("[NFC] P2 PN532 not detected on Wire1");
  }
#endif
}

bool DualNfcReaders::pollOne(uint8_t idx, uint32_t nowMs, NfcTapEvent& out) {
  bool ready = (idx == 0) ? p1Ready_ : p2Ready_;
  if (!ready) return false;

  uint8_t uidBuf[7] = { 0 };
  uint8_t uidLen = 0;
  bool hit = false;

  if (idx == 0) {
    hit = gNfcP1.readPassiveTargetID(PN532_MIFARE_ISO14443A, uidBuf, &uidLen, NFC_I2C_TIMEOUT_MS);
  }
#if ENABLE_SECOND_PN532
  else {
    hit = gNfcP2.readPassiveTargetID(PN532_MIFARE_ISO14443A, uidBuf, &uidLen, NFC_I2C_TIMEOUT_MS);
  }
#endif

  if (!hit || uidLen == 0) return false;
  String formatted = formatUid(uidBuf, uidLen);

  if (formatted == lastUid_[idx] && (nowMs - lastTapMs_[idx]) < NFC_REPEAT_COOLDOWN_MS) {
    return false;
  }

  lastUid_[idx] = formatted;
  lastTapMs_[idx] = nowMs;
  out.playerIdx = idx;
  out.uid = formatted;
  return true;
}

bool DualNfcReaders::poll(uint32_t nowMs, NfcTapEvent& out) {
  static uint8_t nextIdx = 0;
  uint8_t first = nextIdx;
  nextIdx = (nextIdx + 1) & 1;

  if (pollOne(first, nowMs, out)) return true;
  if (pollOne(nextIdx, nowMs, out)) return true;
  return false;
}
