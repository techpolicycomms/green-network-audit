#!/usr/bin/env python3
"""
Green Network Audit Agent
Runs the scanner locally and syncs with Supabase.
Modes:
  - One-shot: python agent.py scan          (scan once, push, exit)
  - Lite:     python agent.py scan --lite   (no nmap needed)
  - Daemon:   python agent.py watch         (poll for remote requests)
  - Local:    python agent.py local         (scan once, save locally only)
"""
import sys
import time
import traceback

from config import AGENT_ID, POLL_INTERVAL
from scanner import (
    detect_network_range,
    estimate_hue_power,
    print_power_summary,
    save_results,
    NETWORK_RANGE,
)
from supabase_sync import (
    fetch_pending_requests,
    mark_request_running,
    mark_request_done,
    mark_request_failed,
    push_scan_result,
)

LITE_MODE = "--lite" in sys.argv


def run_scan(request_id=None):
    network = NETWORK_RANGE or detect_network_range()
    print(f"[agent] Scanning {network} ...")

    if LITE_MODE:
        from lite_scanner import scan_network_lite
        devices = scan_network_lite(network)
    else:
        from scanner import scan_network
        devices = scan_network(network)

    hue_bridges = [d for d in devices if d["device_type"] == "hue_bridge"]
    hue_data = None
    if hue_bridges:
        hue_data = estimate_hue_power(hue_bridges[0]["ip"])

    summary = print_power_summary(devices, hue_data)
    save_results(devices, hue_data, summary)
    push_scan_result(devices, hue_data, summary, network, request_id)

    return devices, hue_data, summary


def cmd_scan():
    """One-shot: scan, push to cloud, exit."""
    mode = "lite (no nmap)" if LITE_MODE else "full (nmap)"
    print(f"[agent] Mode: one-shot scan [{mode}] (agent_id={AGENT_ID})")
    run_scan()
    print("[agent] Done.")


def cmd_watch():
    """Daemon: poll Supabase for scan requests."""
    mode = "lite" if LITE_MODE else "full"
    print(f"[agent] Mode: watching for requests [{mode}] (agent_id={AGENT_ID})")
    print(f"[agent] Polling every {POLL_INTERVAL}s. Press Ctrl+C to stop.\n")

    while True:
        try:
            requests = fetch_pending_requests()
            if requests:
                req = requests[0]
                print(f"\n[agent] Picked up request {req['id']}")
                mark_request_running(req["id"])
                try:
                    run_scan(request_id=req["id"])
                    mark_request_done(req["id"])
                except Exception:
                    traceback.print_exc()
                    mark_request_failed(req["id"])
            else:
                print(f"[agent] No pending requests. Sleeping {POLL_INTERVAL}s...")
        except KeyboardInterrupt:
            print("\n[agent] Stopped.")
            break
        except Exception:
            traceback.print_exc()
            print(f"[agent] Error polling. Retrying in {POLL_INTERVAL}s...")

        time.sleep(POLL_INTERVAL)


def cmd_local():
    """Local-only: scan and save to disk, no cloud sync."""
    from scanner import main as scanner_main
    print("[agent] Mode: local only")
    scanner_main()


def main():
    usage = "Usage: python agent.py [scan|watch|local] [--lite]"
    if len(sys.argv) < 2:
        print(usage)
        print("  scan         - Scan once and push results to Supabase")
        print("  scan --lite  - Same but using ARP+ping (no nmap needed)")
        print("  watch        - Poll Supabase for scan requests (daemon mode)")
        print("  watch --lite - Same but using ARP+ping for scans")
        print("  local        - Scan once, save locally only (no cloud)")
        sys.exit(1)

    cmd = sys.argv[1].lower()
    if cmd == "scan":
        cmd_scan()
    elif cmd == "watch":
        cmd_watch()
    elif cmd == "local":
        cmd_local()
    else:
        print(f"Unknown command: {cmd}")
        print(usage)
        sys.exit(1)


if __name__ == "__main__":
    main()
