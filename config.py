import os
import platform

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

SUPABASE_URL = os.environ.get("SUPABASE_URL", "")
SUPABASE_KEY = os.environ.get("SUPABASE_KEY", "")
AGENT_ID = os.environ.get("AGENT_ID", platform.node() or "default-agent")
POLL_INTERVAL = int(os.environ.get("POLL_INTERVAL", "30"))
