#include "inputs.h"

#include "../include/config.h"

// Full quadrature gray-code transition table (EC11 typically emits 4 edges/detent)
static const int8_t QUAD_TABLE[16] = {
  0, -1,  1,  0,
  1,  0,  0, -1,
 -1,  0,  0,  1,
  0,  1, -1,  0
};

void DuelInputs::begin() {
  buttons_[0] = { PIN_SW_P1_ACTION, 0, "attack",    "defend" };
  buttons_[1] = { PIN_SW_P1_PHASE,  0, "next_step", "end_turn" };
  buttons_[2] = { PIN_ENC_P1_SW,    0, "flip",      "cycle_scope" };
  buttons_[3] = { PIN_SW_P2_ACTION, 1, "attack",    "defend" };
  buttons_[4] = { PIN_SW_P2_PHASE,  1, "next_step", "end_turn" };
  buttons_[5] = { PIN_ENC_P2_SW,    1, "flip",      "cycle_scope" };

  for (auto& b : buttons_) {
    pinMode(b.pin, INPUT_PULLUP);
  }

  encoders_[0] = { PIN_ENC_P1_CLK, PIN_ENC_P1_DT, 0 };
  encoders_[1] = { PIN_ENC_P2_CLK, PIN_ENC_P2_DT, 1 };
  for (auto& e : encoders_) {
    pinMode(e.pinClk, INPUT_PULLUP);
    pinMode(e.pinDt, INPUT_PULLUP);
    e.prevState = (digitalRead(e.pinClk) << 1) | digitalRead(e.pinDt);
  }
}

bool DuelInputs::poll(uint32_t nowMs, InputEvent& out) {
  // 1. Poll rotary encoders
  for (auto& e : encoders_) {
    uint8_t cur = (digitalRead(e.pinClk) << 1) | digitalRead(e.pinDt);
    if (cur != e.prevState) {
      uint8_t idx = (e.prevState << 2) | cur;
      e.accum += QUAD_TABLE[idx];
      e.prevState = cur;
      if (e.accum >= 4 || e.accum <= -4) {
        out.playerIdx = e.playerIdx;
        out.isEncoder = true;
        out.delta = (e.accum > 0) ? 1 : -1;
        out.action = "";
        e.accum = 0;
        return true;
      }
    }
  }

  // 2. Poll debounced short/long presses on MX switches + encoder push switches
  for (auto& b : buttons_) {
    bool rawPressed = (digitalRead(b.pin) == LOW);
    if (rawPressed != b.lastRaw) {
      b.lastRaw = rawPressed;
      b.lastEdgeMs = nowMs;
    }

    if ((nowMs - b.lastEdgeMs) >= BTN_DEBOUNCE_MS) {
      if (rawPressed && !b.stablePressed) {
        b.stablePressed = true;
        b.pressedAtMs = nowMs;
        b.longFired = false;
      } else if (rawPressed && b.stablePressed && !b.longFired) {
        if ((nowMs - b.pressedAtMs) >= BTN_LONG_PRESS_MS) {
          b.longFired = true;
          out.playerIdx = b.playerIdx;
          out.isEncoder = false;
          out.delta = 0;
          out.action = b.longAction;
          return true;
        }
      } else if (!rawPressed && b.stablePressed) {
        b.stablePressed = false;
        if (!b.longFired) {
          out.playerIdx = b.playerIdx;
          out.isEncoder = false;
          out.delta = 0;
          out.action = b.shortAction;
          return true;
        }
      }
    }
  }
  return false;
}
