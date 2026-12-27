#pragma once

#include <Arduino.h>

struct NfcTapEvent {
  uint8_t playerIdx = 0; // 0 = p1, 1 = p2
  String uid;            // Uppercase colon-delimited hex (e.g. "04:AA:BB:CC:DD:EE:FF")
};

class DualNfcReaders {
 public:
  void begin();
  bool poll(uint32_t nowMs, NfcTapEvent& out);
  bool p1Online() const { return p1Ready_; }
  bool p2Online() const { return p2Ready_; }

 private:
  static String formatUid(const uint8_t* uid, uint8_t len);
  bool pollOne(uint8_t idx, uint32_t nowMs, NfcTapEvent& out);

  bool p1Ready_ = false;
  bool p2Ready_ = false;
  String lastUid_[2];
  uint32_t lastTapMs_[2] = { 0, 0 };
};
