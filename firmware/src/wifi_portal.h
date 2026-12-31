#pragma once

#include <Arduino.h>
#include <functional>

/**
 * On-device Wi-Fi Captive Portal & Live LAN Config Page for TCGField ESP32-S3.
 *
 * - Always serves http://<ESP32_IP>/ when connected to Wi-Fi so users can easily
 *   update Wi-Fi credentials, WebSocket relay host/port, or Room Code from any phone/PC.
 * - Starts an open SoftAP ("TCGField-Setup" at http://192.168.4.1/) with wildcard DNS
 *   captive-portal redirect whenever Wi-Fi isn't configured, fails to connect for 15s,
 *   or when the user holds the onboard BOOT button (GPIO 0) for 3 seconds.
 */
class WifiConfigPortal {
 public:
  using SaveCallback = std::function<void()>;
  using ResetCallback = std::function<void()>;
  using StatusProvider = std::function<String(bool& wifiUp, bool& wsUp, String& ip, String& ssid, String& wsHost, uint16_t& wsPort, String& room)>;

  void begin(StatusProvider statusProvider, SaveCallback onSave, ResetCallback onReset);
  void startApPortal();
  void stopApPortal();
  void loop();
  bool isApActive() const { return apActive_; }

 private:
  void registerRoutes();
  String buildHtmlPage();
  static String htmlEscape(const String& in);
  static String jsonEscape(const String& in);

  StatusProvider statusProvider_;
  SaveCallback onSave_;
  ResetCallback onReset_;
  bool serverStarted_ = false;
  bool apActive_ = false;
};
