#pragma once

#include <Arduino.h>

class LedFxController {
 public:
  void begin();
  void setConnected(bool connected);
  void setTurn(const String& player);
  void trigger(const String& kind, const String& owner, uint32_t colorHex, uint16_t durationMs);
  void update(uint32_t nowMs);

 private:
  void fillPlayer(uint8_t playerIdx, uint32_t colorHex, uint8_t scale);

  bool connected_ = false;
  uint8_t activeTurnIdx_ = 0; // 0 = p1, 1 = p2
  bool effectActive_ = false;
  String effectKind_;
  int8_t effectPlayer_ = -1;  // -1 = both, 0 = p1, 1 = p2
  uint32_t effectColor_ = 0xFF5422;
  uint32_t effectStartMs_ = 0;
  uint16_t effectDurationMs_ = 700;
};
