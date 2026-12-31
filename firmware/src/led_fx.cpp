#include "led_fx.h"

#include <FastLED.h>
#include "../include/config.h"

static CRGB gLeds[LED_TOTAL_COUNT];
static CRGB gOnboardLed[1];

void LedFxController::begin() {
  FastLED.addLeds<WS2812B, PIN_WS2812_DATA, GRB>(gLeds, LED_TOTAL_COUNT);
  FastLED.addLeds<WS2812B, 48, GRB>(gOnboardLed, 1);
  FastLED.setBrightness(LED_BRIGHTNESS_CAP);
  FastLED.setMaxPowerInVoltsAndMilliamps(5, LED_MAX_MILLIAMPS);
  FastLED.clear(true);
}

void LedFxController::setConnected(bool connected) {
  connected_ = connected;
}

void LedFxController::setTurn(const String& player) {
  activeTurnIdx_ = (player == "p2") ? 1 : 0;
}

void LedFxController::trigger(
    const String& kind,
    const String& owner,
    uint32_t colorHex,
    uint16_t durationMs) {
  effectActive_ = true;
  effectKind_ = kind;
  effectColor_ = colorHex;
  effectDurationMs_ = durationMs > 0 ? durationMs : 650;
  effectStartMs_ = millis();
  if (owner == "p1") effectPlayer_ = 0;
  else if (owner == "p2") effectPlayer_ = 1;
  else effectPlayer_ = -1;
}

void LedFxController::fillPlayer(uint8_t playerIdx, uint32_t colorHex, uint8_t scale) {
  uint8_t start = playerIdx * LEDS_PER_PLAYER;
  CRGB c = CRGB(colorHex).nscale8(scale);
  for (uint8_t i = 0; i < LEDS_PER_PLAYER; i++) {
    gLeds[start + i] = c;
  }
}

void LedFxController::update(uint32_t nowMs) {
  // Subtle ambient turn glow when connected, slow amber breathe when offline
  if (!connected_) {
    uint8_t breathe = beatsin8(18, 12, 60);
    fillPlayer(0, 0xE5A93B, breathe);
    fillPlayer(1, 0xE5A93B, breathe);
  } else {
    uint8_t p1Level = (activeTurnIdx_ == 0) ? 72 : 18;
    uint8_t p2Level = (activeTurnIdx_ == 1) ? 72 : 18;
    fillPlayer(0, activeTurnIdx_ == 0 ? 0xFF5422 : 0xF2EFE9, p1Level);
    fillPlayer(1, activeTurnIdx_ == 1 ? 0xFF5422 : 0xF2EFE9, p2Level);
  }

  if (effectActive_) {
    uint32_t elapsed = nowMs - effectStartMs_;
    if (elapsed >= effectDurationMs_) {
      effectActive_ = false;
    } else {
      float k = static_cast<float>(elapsed) / static_cast<float>(effectDurationMs_);
      uint8_t intensity = static_cast<uint8_t>(255.0f * (1.0f - k * k));

      for (uint8_t p = 0; p < 2; p++) {
        if (effectPlayer_ != -1 && effectPlayer_ != p) continue;
        uint8_t base = p * LEDS_PER_PLAYER;

        if (effectKind_ == "attack") {
          // Fast directional sweep across the player's bar
          int head = static_cast<int>(k * (LEDS_PER_PLAYER + 2)) - 1;
          for (uint8_t i = 0; i < LEDS_PER_PLAYER; i++) {
            int dist = abs(static_cast<int>(i) - head);
            if (dist <= 2) {
              uint8_t s = static_cast<uint8_t>(intensity / (dist + 1));
              gLeds[base + i] = CRGB(effectColor_).nscale8(s);
            }
          }
        } else if (effectKind_ == "scan") {
          // Crisp white illumination pulse for glass-tap feedback
          fillPlayer(p, 0xFFFFFF, intensity);
        } else if (effectKind_ == "defend") {
          // Double amber pulse
          uint8_t wave = static_cast<uint8_t>(abs(sinf(k * PI * 2.0f)) * 220.0f);
          fillPlayer(p, 0xE5A93B, wave);
        } else {
          // Summon / activate / counter bloom
          fillPlayer(p, effectColor_, intensity);
        }
      }
    }
  }

  gOnboardLed[0] = gLeds[0];
  FastLED.show();
}
