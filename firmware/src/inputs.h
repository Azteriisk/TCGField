#pragma once

#include <Arduino.h>

struct InputEvent {
  uint8_t playerIdx = 0;    // 0 = p1, 1 = p2
  bool isEncoder = false;
  int8_t delta = 0;         // +1 / -1 for encoder detent
  const char* action = "";  // "attack"|"activate"|"next_step"|"end_turn"|"scan"|"defend"
};

class DuelInputs {
 public:
  void begin();
  // Returns true and fills `out` when a debounced event is ready.
  bool poll(uint32_t nowMs, InputEvent& out);

 private:
  struct ButtonState {
    uint8_t pin;
    uint8_t playerIdx;
    const char* shortAction;
    const char* longAction;
    bool stablePressed = false;
    bool lastRaw = false;
    bool longFired = false;
    uint32_t lastEdgeMs = 0;
    uint32_t pressedAtMs = 0;
  };

  struct EncoderState {
    uint8_t pinClk;
    uint8_t pinDt;
    uint8_t playerIdx;
    uint8_t prevState = 0;
    int8_t accum = 0;
  };

  ButtonState buttons_[6];
  EncoderState encoders_[2];
};
