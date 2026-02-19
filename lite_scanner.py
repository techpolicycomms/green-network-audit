"""
Lite network scanner -- no nmap required.
Uses only built-in OS commands (arp, ping) for device discovery.
Works on macOS, Linux, and Windows without admin rights.
"""
import subprocess
import platform
import socket
import struct
import re
import json
import concurrent.futures
from pathlib import Path
from datetime import datetime

from scanner import (
    KNOWN_POWER_DB,
    HUE_BULB_POWER,
    OUTPUT_DIR,
    NETWORK_RANGE,
    detect_network_range,
    classify_device,
    estimate_hue_power,
    print_power_summary,
    save_results,
)

MAC_VENDOR_PREFIXES = {
    "00:17:88": "Philips Lighting BV",
    "ec:b5:fa": "Philips Lighting BV",
    "00:1e:06": "Cisco",
    "00:1a:2b": "Cisco",
    "b4:fb:e4": "Ubiquiti",
    "f0:9f:c2": "Ubiquiti",
    "c0:25:e9": "TP-Link",
    "50:c7:bf": "TP-Link",
    "a4:2b:b0": "TP-Link",
    "30:b5:c2": "TP-Link",
    "20:a6:cd": "Netgear",
    "e0:46:9a": "Netgear",
    "08:36:c9": "Netgear",
    "3c:37:86": "Netgear",
    "ac:de:48": "Apple",
    "a4:83:e7": "Apple",
    "f0:18:98": "Apple",
    "3c:06:30": "Apple",
    "14:98:77": "Apple",
    "dc:a6:32": "Raspberry Pi",
    "b8:27:eb": "Raspberry Pi",
    "00:1a:11": "Google",
    "f4:f5:d8": "Google",
    "30:fd:38": "Google",
    "54:60:09": "Google",
    "00:04:4b": "NVIDIA",
    "48:b0:2d": "NVIDIA",
    "70:b3:d5": "Dell",
    "f8:bc:12": "Dell",
    "00:50:56": "VMware",
    "3c:22:fb": "Lenovo",
    "98:fa:9b": "Lenovo",
    "00:15:5d": "Microsoft (Hyper-V)",
    "7c:b2:7d": "Intel",
    "a0:36:9f": "Intel",
    "f8:75:a4": "ASUS",
    "2c:56:dc": "ASUS",
    "40:b0:76": "ASUSTek",
    "00:1f:c6": "Samsung",
    "8c:77:12": "Samsung",
    "b0:72:bf": "Samsung",
    "30:07:4d": "Samsung",
    "4c:eb:42": "Samsung",
    "e4:5f:01": "Xiaomi",
    "64:ce:d1": "Xiaomi",
    "34:ce:00": "Xiaomi",
    "28:6c:07": "Xiaomi",
    "00:11:32": "Synology",
    "00:1b:63": "HP",
    "3c:d9:2b": "HP",
    "94:57:a5": "HP",
    "00:00:48": "Epson",
    "00:26:ab": "Epson",
    "00:1e:8f": "Canon",
    "00:1b:a9": "Brother",
    "30:05:5c": "Brother",
    "dc:4f:22": "Espressif (IoT)",
    "24:0a:c4": "Espressif (IoT)",
    "a4:cf:12": "Espressif (IoT)",
    "60:01:94": "Espressif (IoT)",
    "d8:f1:5b": "Espressif (IoT)",
}


def lookup_vendor(mac):
    if not mac or mac == "N/A":
        return "Unknown"
    prefix = mac[:8].lower()
    return MAC_VENDOR_PREFIXES.get(prefix, "Unknown")


def ping_host(ip):
    """Ping a single host. Returns True if alive."""
    os_name = platform.system()
    if os_name == "Windows":
        cmd = ["ping", "-n", "1", "-w", "500", ip]
    else:
        cmd = ["ping", "-c", "1", "-W", "1", ip]
    try:
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=3)
        return result.returncode == 0
    except (subprocess.TimeoutExpired, Exception):
        return False


def get_arp_table():
    """Parse the OS ARP table into a dict of {ip: mac}."""
    arp_map = {}
    os_name = platform.system()

    try:
        if os_name == "Windows":
            out = subprocess.check_output(["arp", "-a"], text=True, stderr=subprocess.DEVNULL)
            for line in out.splitlines():
                match = re.search(r"(\d+\.\d+\.\d+\.\d+)\s+([\da-f]{2}[:-][\da-f]{2}[:-][\da-f]{2}[:-][\da-f]{2}[:-][\da-f]{2}[:-][\da-f]{2})", line, re.IGNORECASE)
                if match:
                    ip, mac = match.group(1), match.group(2).replace("-", ":").lower()
                    if mac != "ff:ff:ff:ff:ff:ff":
                        arp_map[ip] = mac
        else:
            out = subprocess.check_output(["arp", "-a"], text=True, stderr=subprocess.DEVNULL)
            for line in out.splitlines():
                match = re.search(r"\((\d+\.\d+\.\d+\.\d+)\)\s+at\s+([\da-f]{2}:[\da-f]{2}:[\da-f]{2}:[\da-f]{2}:[\da-f]{2}:[\da-f]{2})", line, re.IGNORECASE)
                if match:
                    ip, mac = match.group(1), match.group(2).lower()
                    if mac != "ff:ff:ff:ff:ff:ff":
                        arp_map[ip] = mac
    except Exception as e:
        print(f"  [!] Could not read ARP table: {e}")

    return arp_map


def resolve_hostname(ip):
    try:
        return socket.gethostbyaddr(ip)[0]
    except (socket.herror, socket.gaierror, OSError):
        return "Unknown"


def get_subnet_ips(network_range):
    """Generate all IPs in a CIDR range (e.g. 192.168.1.0/24)."""
    parts = network_range.split("/")
    base_ip = parts[0]
    cidr = int(parts[1]) if len(parts) > 1 else 24

    ip_int = struct.unpack("!I", socket.inet_aton(base_ip))[0]
    mask = (0xFFFFFFFF << (32 - cidr)) & 0xFFFFFFFF
    network = ip_int & mask
    broadcast = network | (~mask & 0xFFFFFFFF)

    ips = []
    for addr in range(network + 1, broadcast):
        ips.append(socket.inet_ntoa(struct.pack("!I", addr)))
    return ips


def scan_network_lite(network_range):
    """Discover devices using ping sweep + ARP table lookup."""
    print(f"\n[*] Lite scan: {network_range}")
    print("    Using ping + ARP (no nmap required)")
    print("    This may take 15-30 seconds...\n")

    ips = get_subnet_ips(network_range)

    print(f"    Pinging {len(ips)} addresses...")
    alive_ips = set()
    with concurrent.futures.ThreadPoolExecutor(max_workers=50) as pool:
        futures = {pool.submit(ping_host, ip): ip for ip in ips}
        for future in concurrent.futures.as_completed(futures):
            ip = futures[future]
            if future.result():
                alive_ips.add(ip)

    arp_table = get_arp_table()
    for ip in arp_table:
        alive_ips.add(ip)

    devices = []
    for ip in sorted(alive_ips, key=lambda x: struct.unpack("!I", socket.inet_aton(x))[0]):
        mac = arp_table.get(ip, "N/A")
        vendor = lookup_vendor(mac)
        hostname = resolve_hostname(ip)

        device_type = classify_device(vendor, hostname)
        power = KNOWN_POWER_DB.get(device_type, KNOWN_POWER_DB["unknown"])

        device = {
            "ip": ip,
            "hostname": hostname,
            "status": "up",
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
            f"| {vendor:25s} | type={device_type:12s} "
            f"| ~{power['active_w']}W active / ~{power['idle_w']}W idle"
        )

    print(f"\n[*] Total devices found: {len(devices)}")
    return devices
