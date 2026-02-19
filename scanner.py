import nmap
import json
import sys
import platform
import socket
import struct
import subprocess
import urllib.request
import urllib.error
import ssl
from pathlib import Path
from datetime import datetime

# ── CONFIG ──────────────────────────────────────────
NETWORK_RANGE = None  # Auto-detect if None, or set e.g. "192.168.1.0/24"
OUTPUT_DIR = Path(__file__).parent / "results"

KNOWN_POWER_DB = {
    "router":       {"active_w": 10, "idle_w": 8},
    "switch":       {"active_w": 5,  "idle_w": 4},
    "access_point": {"active_w": 8,  "idle_w": 6},
    "printer":      {"active_w": 30, "idle_w": 3},
    "nas":          {"active_w": 40, "idle_w": 15},
    "desktop":      {"active_w": 150,"idle_w": 60},
    "laptop":       {"active_w": 50, "idle_w": 10},
    "phone":        {"active_w": 5,  "idle_w": 1},
    "iot":          {"active_w": 3,  "idle_w": 1},
    "hue_bridge":   {"active_w": 3,  "idle_w": 2},
    "unknown":      {"active_w": 10, "idle_w": 5},
}

HUE_BULB_POWER = {
    "default":      {"max_w": 9,  "standby_w": 0.4},
    "LCA001":       {"max_w": 9,  "standby_w": 0.4},  # A19 color
    "LCA003":       {"max_w": 9,  "standby_w": 0.4},  # A19 color v2
    "LWB014":       {"max_w": 9,  "standby_w": 0.4},  # A19 white
    "LST002":       {"max_w": 20, "standby_w": 0.5},  # Light strip
    "LCT024":       {"max_w": 5,  "standby_w": 0.4},  # E12 candle
    "LWB010":       {"max_w": 5.5,"standby_w": 0.4},  # E12 white
    "LCF002":       {"max_w": 8,  "standby_w": 0.4},  # BR30 flood
}
# ────────────────────────────────────────────────────


def detect_network_range():
    """Auto-detect the local subnet (works on macOS, Linux, Windows)."""
    os_name = platform.system()
    try:
        if os_name == "Darwin":
            out = subprocess.check_output(
                ["ifconfig"], text=True, stderr=subprocess.DEVNULL
            )
            for line in out.splitlines():
                line = line.strip()
                if line.startswith("inet ") and "127.0.0.1" not in line:
                    parts = line.split()
                    ip = parts[1]
                    mask_hex = parts[parts.index("netmask") + 1]
                    mask_int = int(mask_hex, 16)
                    cidr = bin(mask_int).count("1")
                    ip_int = struct.unpack("!I", socket.inet_aton(ip))[0]
                    network = socket.inet_ntoa(
                        struct.pack("!I", ip_int & mask_int)
                    )
                    return f"{network}/{cidr}"

        elif os_name == "Linux":
            out = subprocess.check_output(
                ["ip", "-o", "-4", "addr", "show"], text=True,
                stderr=subprocess.DEVNULL,
            )
            for line in out.splitlines():
                if "127.0.0.1" not in line:
                    cidr_block = line.split()[3]  # e.g. 192.168.1.5/24
                    ip, cidr = cidr_block.split("/")
                    cidr = int(cidr)
                    mask_int = (0xFFFFFFFF << (32 - cidr)) & 0xFFFFFFFF
                    ip_int = struct.unpack("!I", socket.inet_aton(ip))[0]
                    network = socket.inet_ntoa(
                        struct.pack("!I", ip_int & mask_int)
                    )
                    return f"{network}/{cidr}"

        elif os_name == "Windows":
            out = subprocess.check_output(
                ["ipconfig"], text=True, stderr=subprocess.DEVNULL
            )
            ip_addr, mask = None, None
            for line in out.splitlines():
                line = line.strip()
                if "IPv4 Address" in line:
                    ip_addr = line.split(":")[-1].strip()
                elif "Subnet Mask" in line:
                    mask = line.split(":")[-1].strip()
                if ip_addr and mask:
                    cidr = bin(
                        struct.unpack("!I", socket.inet_aton(mask))[0]
                    ).count("1")
                    ip_int = struct.unpack("!I", socket.inet_aton(ip_addr))[0]
                    mask_int = struct.unpack("!I", socket.inet_aton(mask))[0]
                    network = socket.inet_ntoa(
                        struct.pack("!I", ip_int & mask_int)
                    )
                    return f"{network}/{cidr}"
    except Exception as e:
        print(f"  [!] Auto-detect failed: {e}")

    return "192.168.1.0/24"


def classify_device(vendor, hostname, open_ports=None):
    """Heuristic device-type classification based on vendor/hostname/ports."""
    v = (vendor or "").lower()
    h = (hostname or "").lower()
    ports = set(open_ports or [])

    if "philips" in v and ("hue" in h or 8080 in ports):
        return "hue_bridge"
    if any(k in v for k in ("cisco", "netgear", "tp-link", "ubiquiti", "asus", "linksys")):
        if 80 in ports or 443 in ports:
            return "router"
        return "access_point"
    if any(k in v for k in ("hp", "canon", "epson", "brother", "xerox")):
        return "printer"
    if any(k in v for k in ("synology", "qnap", "western digital")):
        return "nas"
    if any(k in v for k in ("apple", "dell", "lenovo", "microsoft")):
        return "laptop"
    if any(k in v for k in ("samsung", "xiaomi", "oneplus", "google")):
        return "phone"
    if any(k in v for k in ("espressif", "tuya", "shelly", "sonoff", "ring", "nest")):
        return "iot"

    return "unknown"


def scan_network(network_range):
    print(f"\n[*] Scanning {network_range} ...")
    print("    This may take 30-60 seconds...\n")

    nm = nmap.PortScanner()
    nm.scan(hosts=network_range, arguments="-sn")

    devices = []
    for host in nm.all_hosts():
        mac = nm[host]["addresses"].get("mac", "N/A")
        vendor = nm[host]["vendor"].get(mac, "Unknown")
        hostname = nm[host].hostname() or "Unknown"

        device_type = classify_device(vendor, hostname)
        power = KNOWN_POWER_DB.get(device_type, KNOWN_POWER_DB["unknown"])

        device = {
            "ip": host,
            "hostname": hostname,
            "status": nm[host].state(),
            "mac": mac,
            "vendor": vendor,
            "device_type": device_type,
            "estimated_power_w": power["active_w"],
            "estimated_idle_w": power["idle_w"],
            "scanned_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        }
        devices.append(device)
        print(
            f"  [+] {device['ip']:15s} | {device['hostname']:20s} "
            f"| {device['vendor']:25s} | type={device_type:12s} "
            f"| ~{power['active_w']}W active / ~{power['idle_w']}W idle"
        )

    print(f"\n[*] Total devices found: {len(devices)}")
    return devices


def estimate_hue_power(bridge_ip):
    """Query the Hue Bridge local API to estimate bulb power consumption."""
    print(f"\n[*] Querying Hue Bridge at {bridge_ip} ...")

    config_url = f"http://{bridge_ip}/api/config"
    ctx = ssl._create_unverified_context()
    try:
        resp = urllib.request.urlopen(config_url, timeout=5, context=ctx)
        config = json.loads(resp.read())
        bridge_name = config.get("name", "Hue Bridge")
        print(f"    Bridge: {bridge_name}")
    except Exception:
        pass

    api_key_file = Path(__file__).parent / ".hue_api_key"
    api_key = None
    if api_key_file.exists():
        api_key = api_key_file.read_text().strip()

    if not api_key:
        print("\n    -------------------------------------------------------")
        print("    To read bulb data, we need a one-time API key.")
        print("    1. Press the physical button on your Hue Bridge NOW")
        print("    2. Then press Enter here within 30 seconds")
        print("    -------------------------------------------------------")
        input("    Press Enter after pushing the bridge button... ")

        try:
            payload = json.dumps({"devicetype": "green-audit#scanner"}).encode()
            req = urllib.request.Request(
                f"http://{bridge_ip}/api",
                data=payload,
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            resp = urllib.request.urlopen(req, timeout=10)
            result = json.loads(resp.read())
            if isinstance(result, list) and "success" in result[0]:
                api_key = result[0]["success"]["username"]
                api_key_file.write_text(api_key)
                print(f"    API key saved to {api_key_file}")
            else:
                error_msg = result[0].get("error", {}).get("description", "Unknown error")
                print(f"    [!] Registration failed: {error_msg}")
                print("    [!] Skipping Hue bulb estimation.")
                return None
        except Exception as e:
            print(f"    [!] Could not register: {e}")
            return None

    try:
        resp = urllib.request.urlopen(
            f"http://{bridge_ip}/api/{api_key}/lights", timeout=10
        )
        lights = json.loads(resp.read())
    except Exception as e:
        print(f"    [!] Could not fetch lights: {e}")
        return None

    bulbs = []
    total_power = 0.0

    for lid, info in lights.items():
        name = info.get("name", f"Light {lid}")
        model = info.get("modelid", "default")
        state = info.get("state", {})
        is_on = state.get("on", False)
        brightness = state.get("bri", 0)

        specs = HUE_BULB_POWER.get(model, HUE_BULB_POWER["default"])

        if is_on:
            pct = brightness / 254.0
            power = specs["standby_w"] + pct * (specs["max_w"] - specs["standby_w"])
        else:
            power = specs["standby_w"]

        total_power += power
        bulbs.append({
            "id": lid,
            "name": name,
            "model": model,
            "on": is_on,
            "brightness_pct": round((brightness / 254.0) * 100, 1) if is_on else 0,
            "estimated_power_w": round(power, 2),
        })
        status = f"ON @ {bulbs[-1]['brightness_pct']}%" if is_on else "OFF (standby)"
        print(f"    [{lid:>2s}] {name:25s} | {model:10s} | {status:18s} | ~{power:.1f}W")

    print(f"\n    Hue total: ~{total_power:.1f}W across {len(bulbs)} bulbs")
    daily_kwh = (total_power * 24) / 1000
    yearly_kwh = daily_kwh * 365
    print(f"    Projected (if unchanged): ~{daily_kwh:.2f} kWh/day, ~{yearly_kwh:.1f} kWh/year")

    return {"bulbs": bulbs, "total_power_w": round(total_power, 2)}


def print_power_summary(devices, hue_data):
    """Print a combined power summary."""
    print("\n" + "=" * 65)
    print("  POWER CONSUMPTION SUMMARY")
    print("=" * 65)

    total_active = sum(d["estimated_power_w"] for d in devices)
    total_idle = sum(d["estimated_idle_w"] for d in devices)

    print(f"\n  Network devices ({len(devices)}):")
    print(f"    Active estimate : ~{total_active}W")
    print(f"    Idle estimate   : ~{total_idle}W")

    if hue_data:
        hue_w = hue_data["total_power_w"]
        print(f"\n  Hue bulbs ({len(hue_data['bulbs'])}):")
        print(f"    Current draw    : ~{hue_w}W")
        total_active += hue_w

    print(f"\n  Combined total    : ~{total_active}W")
    yearly = (total_active * 24 * 365) / 1000
    cost_estimate = yearly * 0.12  # avg $0.12/kWh
    print(f"  Projected yearly  : ~{yearly:.1f} kWh (~${cost_estimate:.0f}/yr @ $0.12/kWh)")
    print("=" * 65)

    return {"total_active_w": total_active, "total_idle_w": total_idle, "yearly_kwh": round(yearly, 1)}


def save_results(devices, hue_data, power_summary):
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    filename = OUTPUT_DIR / f"scan_{timestamp}.json"

    report = {
        "scan_info": {
            "timestamp": datetime.now().isoformat(),
            "platform": platform.platform(),
            "python": platform.python_version(),
        },
        "devices": devices,
        "hue": hue_data,
        "power_summary": power_summary,
    }

    with open(filename, "w") as f:
        json.dump(report, f, indent=2)
    print(f"\n[*] Full report saved to {filename}")


def main():
    network = NETWORK_RANGE or detect_network_range()
    print(f"[*] Platform : {platform.system()} ({platform.platform()})")
    print(f"[*] Network  : {network}")

    devices = scan_network(network)

    hue_bridges = [d for d in devices if d["device_type"] == "hue_bridge"]
    hue_data = None
    if hue_bridges:
        hue_data = estimate_hue_power(hue_bridges[0]["ip"])
    else:
        print("\n[*] No Hue Bridge detected on this network.")

    summary = print_power_summary(devices, hue_data)
    save_results(devices, hue_data, summary)


if __name__ == "__main__":
    main()
