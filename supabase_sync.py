import json
import platform
from datetime import datetime, timezone
from supabase import create_client
from config import SUPABASE_URL, SUPABASE_KEY, AGENT_ID


def get_client():
    if not SUPABASE_URL or not SUPABASE_KEY:
        raise RuntimeError(
            "SUPABASE_URL and SUPABASE_KEY must be set. "
            "Copy .env.example to .env and fill in your credentials."
        )
    return create_client(SUPABASE_URL, SUPABASE_KEY)


def fetch_pending_requests():
    client = get_client()
    result = (
        client.table("scan_requests")
        .select("*")
        .eq("agent_id", AGENT_ID)
        .eq("status", "pending")
        .order("requested_at")
        .limit(1)
        .execute()
    )
    return result.data


def mark_request_running(request_id):
    client = get_client()
    client.table("scan_requests").update({"status": "running"}).eq("id", request_id).execute()


def mark_request_done(request_id):
    client = get_client()
    client.table("scan_requests").update({
        "status": "done",
        "completed_at": datetime.now(timezone.utc).isoformat(),
    }).eq("id", request_id).execute()


def mark_request_failed(request_id):
    client = get_client()
    client.table("scan_requests").update({
        "status": "failed",
        "completed_at": datetime.now(timezone.utc).isoformat(),
    }).eq("id", request_id).execute()


def push_scan_result(devices, hue_data, power_summary, network_range, request_id=None):
    client = get_client()
    row = {
        "agent_id": AGENT_ID,
        "network_range": network_range,
        "devices": devices,
        "hue_data": hue_data,
        "power_summary": power_summary,
        "platform_info": platform.platform(),
        "scanned_at": datetime.now(timezone.utc).isoformat(),
    }
    if request_id:
        row["request_id"] = request_id
    client.table("scan_results").insert(row).execute()
    print(f"[cloud] Result pushed to Supabase (agent={AGENT_ID})")
