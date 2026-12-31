#include "wifi_portal.h"

#include <DNSServer.h>
#include <Preferences.h>
#include <WebServer.h>
#include <WiFi.h>

#include "../include/config.h"

static WebServer gHttp(80);
static DNSServer gDns;
static const IPAddress AP_IP(192, 168, 4, 1);
static const IPAddress AP_NETMASK(255, 255, 255, 0);
static const char* AP_SSID = "TCGField-Setup";

String WifiConfigPortal::htmlEscape(const String& in) {
  String out;
  out.reserve(in.length() + 8);
  for (size_t i = 0; i < in.length(); i++) {
    char c = in[i];
    if (c == '&') out += "&amp;";
    else if (c == '<') out += "&lt;";
    else if (c == '>') out += "&gt;";
    else if (c == '"') out += "&quot;";
    else if (c == '\'') out += "&#39;";
    else out += c;
  }
  return out;
}

String WifiConfigPortal::jsonEscape(const String& in) {
  String out;
  out.reserve(in.length() + 4);
  for (size_t i = 0; i < in.length(); i++) {
    char c = in[i];
    if (c == '\\') out += "\\\\";
    else if (c == '"') out += "\\\"";
    else if (c == '\n') out += "\\n";
    else if (c == '\r') out += "\\r";
    else if (c == '\t') out += "\\t";
    else out += c;
  }
  return out;
}

String WifiConfigPortal::buildHtmlPage() {
  bool wifiUp = false;
  bool wsUp = false;
  String ip = "0.0.0.0";
  String ssid = "";
  String wsHost = TCGFIELD_WS_HOST;
  uint16_t wsPort = TCGFIELD_WS_PORT;
  String room = TCGFIELD_ROOM_CODE;

  if (statusProvider_) {
    statusProvider_(wifiUp, wsUp, ip, ssid, wsHost, wsPort, room);
  }
  if (ssid == "YOUR_WIFI_SSID") ssid = "";

  String html;
  html.reserve(4096);
  html += F("<!doctype html><html lang='en'><head><meta charset='utf-8'>");
  html += F("<meta name='viewport' content='width=device-width,initial-scale=1'>");
  html += F("<title>TCGField Console Wi-Fi Setup</title>");
  html += F("<style>"
            "body{margin:0;padding:20px;background:#0a0a0a;color:#f5f2ea;font-family:system-ui,-apple-system,sans-serif;}"
            ".card{max-width:460px;margin:0 auto;background:#141413;border:1px solid #2b2b28;border-radius:10px;padding:18px;}"
            "h1{margin:0 0 6px;font-size:20px;letter-spacing:.04em;color:#ff5422;}"
            ".sub{margin:0 0 14px;font-size:13px;color:#b8b2a6;}"
            ".pills{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px;font-size:12px;font-family:ui-monospace,monospace;}"
            ".pill{padding:4px 8px;border-radius:999px;background:#1e1e1b;border:1px solid #32322d;}"
            ".ok{color:#2fc27b;border-color:#2fc27b66;}.warn{color:#e5a93b;border-color:#e5a93b66;}"
            "label{display:block;font-size:12px;color:#c9c3b8;margin:10px 0 4px;font-weight:600;}"
            "input{width:100%;box-sizing:border-box;padding:10px;border-radius:6px;border:1px solid #383832;background:#0e0e0d;color:#f5f2ea;font-size:14px;}"
            "input:focus{outline:2px solid #38bdf8;border-color:#38bdf8;}"
            ".row{display:flex;gap:8px;margin-top:14px;flex-wrap:wrap;}"
            "button{cursor:pointer;border:1px solid #383832;background:#22221f;color:#f5f2ea;padding:10px 14px;border-radius:6px;font-weight:600;font-size:13px;}"
            ".primary{background:#ff5422;border-color:#ff5422;color:#0b0b0a;flex:1;}"
            ".danger{background:#2a1414;border-color:#ef444466;color:#f87171;}"
            ".nets{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;}"
            ".net{font-size:12px;padding:6px 9px;background:#191f26;border:1px solid #38bdf866;color:#e0f2fe;}"
            "hr{border:0;border-top:1px solid #2b2b28;margin:18px 0 12px;}"
            ".note{font-size:12px;color:#a8a296;margin-top:8px;line-height:1.45;}"
            "</style></head><body><main class='card'>");
  html += F("<h1>TCGField Console Setup</h1>");
  html += F("<p class='sub'>Configure 2.4 GHz Wi-Fi &amp; LAN WebSocket relay settings. Saved securely in onboard NVS flash.</p>");

  html += F("<div class='pills'>");
  html += wifiUp ? F("<span class='pill ok'>WIFI: UP (") : F("<span class='pill warn'>WIFI: DOWN (");
  html += htmlEscape(ip);
  html += F(")</span>");
  html += wsUp ? F("<span class='pill ok'>RELAY: UP</span>") : F("<span class='pill warn'>RELAY: DOWN</span>");
  html += F("<span class='pill'>ROOM: ");
  html += htmlEscape(room);
  html += F("</span>");
  if (apActive_) html += F("<span class='pill warn'>MODE: SETUP AP</span>");
  html += F("</div>");

  html += F("<button type='button' id='scanBtn'>Scan Nearby 2.4 GHz Networks</button>");
  html += F("<div id='nets' class='nets'></div>");

  html += F("<form method='POST' action='/save'>");
  html += F("<label for='ssid'>Wi-Fi Network Name (2.4 GHz SSID)</label>");
  html += F("<input id='ssid' name='ssid' autocomplete='off' required value='");
  html += htmlEscape(ssid);
  html += F("'>");

  html += F("<label for='pass'>Wi-Fi Password</label>");
  html += F("<input id='pass' name='pass' type='password' autocomplete='new-password' placeholder='Leave blank to keep saved password'>");

  html += F("<label for='wsHost'>WebSocket Relay Host IP</label>");
  html += F("<input id='wsHost' name='wsHost' autocomplete='off' required value='");
  html += htmlEscape(wsHost);
  html += F("'>");

  html += F("<label for='wsPort'>WebSocket Port (443 = Cloudflare wss://, 8787 = LAN)</label>");
  html += F("<input id='wsPort' name='wsPort' type='number' min='1' max='65535' required value='");
  html += String(wsPort);
  html += F("'>");

  html += F("<label for='room'>Room Code</label>");
  html += F("<input id='room' name='room' autocomplete='off' required value='");
  html += htmlEscape(room);
  html += F("'>");

  html += F("<div class='row'><button type='submit' class='primary'>Save &amp; Connect</button></div>");
  html += F("</form>");

  html += F("<hr><form method='POST' action='/reset' onsubmit=\"return confirm('Clear saved Wi-Fi credentials and reopen TCGField-Setup?');\">");
  html += F("<button type='submit' class='danger'>Reset Wi-Fi Credentials</button></form>");
  html += F("<p class='note'>Tip: Anytime the console is on your network, revisit this page at <code>http://");
  html += htmlEscape(ip);
  html += F("/</code>. Hold the ESP32 <strong>BOOT</strong> button for 3 seconds anytime to reopen <strong>TCGField-Setup</strong>.</p>");

  html += F("<script>"
            "document.getElementById('scanBtn').onclick=async function(){"
            "var b=this,d=document.getElementById('nets');b.textContent='Scanning...';b.disabled=true;d.innerHTML='';"
            "try{var r=await fetch('/scan');var a=await r.json();"
            "if(!a.length){d.textContent='No 2.4 GHz networks found.';}"
            "a.forEach(function(n){var btn=document.createElement('button');btn.type='button';btn.className='net';"
            "btn.textContent=n.ssid+' ('+n.rssi+' dBm)'+(n.open?' Open':'');"
            "btn.onclick=function(){document.getElementById('ssid').value=n.ssid;document.getElementById('pass').focus();};"
            "d.appendChild(btn);});"
            "}catch(e){d.textContent='Scan failed.';}"
            "b.textContent='Scan Nearby 2.4 GHz Networks';b.disabled=false;};"
            "</script></main></body></html>");
  return html;
}

void WifiConfigPortal::registerRoutes() {
  gHttp.on("/", HTTP_GET, [this]() {
    gHttp.send(200, "text/html; charset=utf-8", buildHtmlPage());
  });

  gHttp.on("/scan", HTTP_GET, []() {
    int n = WiFi.scanNetworks(false, false);
    String json = "[";
    bool first = true;
    for (int i = 0; i < n; i++) {
      String ssid = WiFi.SSID(i);
      if (ssid.length() == 0) continue;
      bool dup = false;
      for (int j = 0; j < i; j++) {
        if (WiFi.SSID(j) == ssid) {
          dup = true;
          break;
        }
      }
      if (dup) continue;
      if (!first) json += ',';
      first = false;
      json += "{\"ssid\":\"";
      json += jsonEscape(ssid);
      json += "\",\"rssi\":";
      json += String(WiFi.RSSI(i));
      json += ",\"open\":";
      json += (WiFi.encryptionType(i) == WIFI_AUTH_OPEN) ? "true" : "false";
      json += "}";
    }
    json += "]";
    WiFi.scanDelete();
    gHttp.send(200, "application/json", json);
  });

  gHttp.on("/save", HTTP_POST, [this]() {
    String ssid = gHttp.arg("ssid");
    String pass = gHttp.arg("pass");
    String wsHost = gHttp.arg("wsHost");
    int wsPort = gHttp.arg("wsPort").toInt();
    String room = gHttp.arg("room");

    ssid.trim();
    wsHost.trim();
    room.trim();
    room.toUpperCase();
    if (wsPort <= 0 || wsPort > 65535) wsPort = TCGFIELD_WS_PORT;
    if (ssid.length() == 0) {
      gHttp.send(400, "text/plain", "SSID is required.");
      return;
    }

    Preferences prefs;
    prefs.begin("tcgfield", false);
    String prevSsid = prefs.getString("ssid", "");
    String prevPass = prefs.getString("pass", "");
    prefs.putString("ssid", ssid);
    if (pass.length() > 0 || ssid != prevSsid) {
      prefs.putString("pass", pass);
    } else {
      prefs.putString("pass", prevPass);
    }
    if (wsHost.length() > 0) prefs.putString("wsHost", wsHost);
    prefs.putUShort("wsPort", static_cast<uint16_t>(wsPort));
    if (room.length() > 0) prefs.putString("room", room);
    prefs.end();

    String body = "<!doctype html><html><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'>"
                  "<title>Saved</title><style>body{background:#0a0a0a;color:#f5f2ea;font-family:system-ui,sans-serif;padding:24px;text-align:center;}"
                  "a{color:#38bdf8;}</style></head><body><h2>Settings Saved!</h2>"
                  "<p>Connecting to <strong>" + htmlEscape(ssid) + "</strong> and relay <code>" +
                  htmlEscape(wsHost) + ":" + String(wsPort) + "</code> (room <code>" + htmlEscape(room) +
                  "</code>).</p><p>Watch the onboard RGB LED turn emerald when connected.</p>"
                  "<p><a href='/'>Back to Setup Page</a></p></body></html>";
    gHttp.send(200, "text/html; charset=utf-8", body);
    delay(250);
    if (apActive_) stopApPortal();
    if (onSave_) onSave_();
  });

  gHttp.on("/reset", HTTP_POST, [this]() {
    Preferences prefs;
    prefs.begin("tcgfield", false);
    prefs.remove("ssid");
    prefs.remove("pass");
    prefs.end();

    String body = F("<!doctype html><html><head><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'>"
                    "<title>Wi-Fi Reset</title><style>body{background:#0a0a0a;color:#f5f2ea;font-family:system-ui,sans-serif;padding:24px;text-align:center;}</style></head>"
                    "<body><h2>Wi-Fi Credentials Cleared</h2><p>Connect your phone to Wi-Fi network <strong>TCGField-Setup</strong> and visit <code>http://192.168.4.1/</code>.</p></body></html>");
    gHttp.send(200, "text/html; charset=utf-8", body);
    delay(250);
    if (onReset_) onReset_();
    startApPortal();
  });

  // Captive-portal OS probes
  auto redirectHome = [this]() {
    if (apActive_) {
      gHttp.sendHeader("Location", "http://192.168.4.1/", true);
      gHttp.send(302, "text/plain", "");
    } else {
      gHttp.send(204);
    }
  };
  gHttp.on("/generate_204", HTTP_GET, redirectHome);
  gHttp.on("/hotspot-detect.html", HTTP_GET, redirectHome);
  gHttp.on("/connecttest.txt", HTTP_GET, redirectHome);
  gHttp.on("/ncsi.txt", HTTP_GET, redirectHome);
  gHttp.onNotFound([this]() {
    if (apActive_) {
      gHttp.sendHeader("Location", "http://192.168.4.1/", true);
      gHttp.send(302, "text/plain", "");
    } else {
      gHttp.send(404, "text/plain", "Not found");
    }
  });
}

void WifiConfigPortal::begin(StatusProvider statusProvider, SaveCallback onSave, ResetCallback onReset) {
  statusProvider_ = statusProvider;
  onSave_ = onSave;
  onReset_ = onReset;
  if (!serverStarted_) {
    registerRoutes();
    gHttp.begin();
    serverStarted_ = true;
    Serial.println("[PORTAL] HTTP config server listening on port 80");
  }
}

void WifiConfigPortal::startApPortal() {
  if (apActive_) return;
  WiFi.mode(WIFI_AP_STA);
  WiFi.softAPConfig(AP_IP, AP_IP, AP_NETMASK);
  WiFi.softAP(AP_SSID);
  gDns.start(53, "*", AP_IP);
  apActive_ = true;
  Serial.println("[PORTAL] SoftAP 'TCGField-Setup' active at http://192.168.4.1");
}

void WifiConfigPortal::stopApPortal() {
  if (!apActive_) return;
  gDns.stop();
  WiFi.softAPdisconnect(true);
  WiFi.mode(WIFI_STA);
  apActive_ = false;
  Serial.println("[PORTAL] SoftAP 'TCGField-Setup' stopped (STA mode)");
}

void WifiConfigPortal::loop() {
  if (apActive_) gDns.processNextRequest();
  if (serverStarted_) gHttp.handleClient();
}
