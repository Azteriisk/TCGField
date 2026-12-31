#!/usr/bin/env python3
"""
TCGField ESP32-S3 Interactive Wi-Fi & Relay Setup Tool

Cross-platform CLI for setting up or updating Wi-Fi credentials and WebSocket
relay settings on a TCGField Tier 3 ESP32-S3 Duel Console over USB Serial.
Credentials are stored directly in the ESP32's onboard NVS flash (never written
to any file in the repo).

Usage:
  python firmware/setup_console.py
  python firmware/setup_console.py --status
  python firmware/setup_console.py --portal
  python firmware/setup_console.py --reset-wifi
  python firmware/setup_console.py --flash --port COM3
"""

import argparse
import getpass
import re
import socket
import subprocess
import sys
import time
from pathlib import Path

try:
    import serial
    from serial.tools import list_ports
except ImportError:
    print("Missing dependency: pyserial\nInstall it with:\n  pip install pyserial")
    sys.exit(1)


def detect_lan_ip() -> str:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            return s.getsockname()[0]
    except OSError:
        return "192.168.1.50"


def score_port(port) -> int:
    desc = f"{port.description or ''} {port.manufacturer or ''} {port.hwid or ''}".lower()
    score = 0
    for kw, pts in [
        ("ch343", 50),
        ("ch340", 40),
        ("cp210", 45),
        ("espressif", 60),
        ("jtag", 35),
        ("usb-enhanced-serial", 45),
        ("usb serial", 25),
    ]:
        if kw in desc:
            score += pts
    if port.device.upper() == "COM1":
        score -= 50
    return score


def pick_port(explicit: str | None) -> str:
    if explicit:
        return explicit
    ports = sorted(list_ports.comports(), key=score_port, reverse=True)
    if not ports:
        print("No serial ports found. Plug in your ESP32-S3 (UART port) and try again.")
        sys.exit(1)
    if len(ports) == 1 or score_port(ports[0]) > 20:
        chosen = ports[0]
        print(f"Auto-detected ESP32 port: {chosen.device} ({chosen.description})")
        return chosen.device
    print("Available serial ports:")
    for i, p in enumerate(ports, 1):
        print(f"  {i}. {p.device} — {p.description}")
    while True:
        raw = input("Select port number: ").strip()
        if raw.isdigit() and 1 <= int(raw) <= len(ports):
            return ports[int(raw) - 1].device


def parse_status(line: str) -> dict[str, str]:
    out: dict[str, str] = {}
    for m in re.finditer(r"(\w+)=([^\s]+)", line):
        out[m.group(1)] = m.group(2)
    return out


def send_and_read(ser: serial.Serial, cmd: str, wait_s: float = 0.7) -> list[str]:
    ser.write((cmd + "\n").encode("utf-8"))
    time.sleep(wait_s)
    raw = ser.read(ser.in_waiting or 4096).decode("utf-8", "replace")
    return [ln.strip() for ln in raw.splitlines() if ln.strip()]


def read_status(ser: serial.Serial) -> tuple[str, dict[str, str]]:
    lines = send_and_read(ser, "STATUS", wait_s=0.6)
    for ln in reversed(lines):
        if ln.startswith("[STATUS]"):
            return ln, parse_status(ln)
    return (lines[-1] if lines else ""), {}


def maybe_flash(port: str) -> None:
    fw_dir = Path(__file__).resolve().parent
    cmd = ["pio", "run", "-d", str(fw_dir), "-t", "upload", "--upload-port", port]
    print(f"Running: {' '.join(cmd)}")
    try:
        subprocess.run(cmd, check=True)
    except FileNotFoundError:
        print("PlatformIO (`pio`) not found on PATH. Install with: pip install platformio")
        sys.exit(1)


def main() -> None:
    parser = argparse.ArgumentParser(description="TCGField ESP32-S3 Wi-Fi & Relay Setup")
    parser.add_argument("--port", help="Serial port (e.g. COM3 or /dev/ttyUSB0)")
    parser.add_argument("--baud", type=int, default=115200, help="Baud rate (default: 115200)")
    parser.add_argument("--status", action="store_true", help="Print current board STATUS and exit")
    parser.add_argument("--portal", action="store_true", help="Open TCGField-Setup Wi-Fi AP portal and exit")
    parser.add_argument("--reset-wifi", action="store_true", help="Clear saved Wi-Fi and open portal")
    parser.add_argument("--flash", action="store_true", help="Compile and flash firmware before setup")
    args = parser.parse_args()

    port = pick_port(args.port)
    if args.flash:
        maybe_flash(port)

    print(f"Opening {port} @ {args.baud} baud...")
    with serial.Serial(port, args.baud, timeout=0.5) as ser:
        time.sleep(1.5)
        ser.read(ser.in_waiting or 4096)

        if args.status:
            raw, _ = read_status(ser)
            print(raw or "No STATUS response received.")
            return

        if args.portal:
            for ln in send_and_read(ser, "WIFI_PORTAL", wait_s=0.8):
                print(ln)
            print("Connect your phone to Wi-Fi 'TCGField-Setup' and visit http://192.168.4.1/")
            return

        if args.reset_wifi:
            for ln in send_and_read(ser, "RESET_WIFI", wait_s=0.9):
                print(ln)
            return

        raw_status, cur = read_status(ser)
        if raw_status:
            print(f"Current: {raw_status}")
        cur_ssid = "" if cur.get("ssid") in (None, "YOUR_WIFI_SSID") else cur["ssid"]
        cur_room = cur.get("room") or "DUEL-4821"
        if "target=" in raw_status:
            m_room = re.search(r"room=([A-Za-z0-9_-]+)", raw_status)
            if m_room:
                cur_room = m_room.group(1)
            m_host = re.search(r"ws://([^:/]+):(\d+)", raw_status)
            cur_host = m_host.group(1) if m_host else detect_lan_ip()
            cur_port = m_host.group(2) if m_host else "8787"
        else:
            cur_host = detect_lan_ip()
            cur_port = "8787"

        lan_ip = detect_lan_ip()
        print("\n=== TCGField ESP32-S3 Wi-Fi & Relay Setup ===")
        print("(Leave Wi-Fi SSID blank to keep the currently saved network.)\n")

        ssid_prompt = f"2.4 GHz Wi-Fi SSID [{cur_ssid or 'none'}]: "
        ssid = input(ssid_prompt).strip()
        password = ""
        if ssid:
            password = getpass.getpass("Wi-Fi Password (hidden): ")
        else:
            ssid = ""

        ws_host = input(f"Relay Host IP [{lan_ip}]: ").strip() or lan_ip
        ws_port = input(f"Relay Port [{cur_port}]: ").strip() or cur_port
        room = (input(f"Room Code [{cur_room}]: ").strip() or cur_room).upper()

        if ssid:
            for ln in send_and_read(ser, f"SET_WIFI {ssid}|{password}", wait_s=0.8):
                print(ln)

        for ln in send_and_read(ser, f"SET_WS {ws_host} {ws_port} {room}", wait_s=0.8):
            print(ln)

        print("\nWaiting for Wi-Fi connection (up to 14s)...")
        final_line = ""
        final_info: dict[str, str] = {}
        for _ in range(7):
            time.sleep(2.0)
            final_line, final_info = read_status(ser)
            if final_info.get("wifi") == "UP":
                break

        print(final_line)
        if final_info.get("wifi") == "UP":
            ip = final_info.get("ip", "")
            print(f"\nConnected! Update Wi-Fi anytime from a browser at: http://{ip}/")
            print(f"Start your relay with: node firmware/relay.mjs")
            print(f"Pair TCGField web app to: ws://{ws_host}:{ws_port}/ws (Room: {room})")
        else:
            print("\nWi-Fi did not connect yet (ESP32-S3 supports 2.4 GHz only).")
            print("You can retry this script, or connect to the 'TCGField-Setup' AP at http://192.168.4.1/")


if __name__ == "__main__":
    main()
