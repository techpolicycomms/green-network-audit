# Green Network Audit

Scan your local network, identify devices, estimate power consumption, and view results from anywhere via a web dashboard.

## Architecture

```
┌──────────────────┐       ┌────────────────┐       ┌──────────────────┐
│  Local Agent     │ push  │   Supabase     │ read  │  Web Dashboard   │
│  (Python/Docker) │ ────> │   (Postgres)   │ <──── │  (Next.js)       │
│  Runs on any LAN │       │   Free tier    │       │  Vercel          │
│                  │ <──── │   Realtime     │ ────> │  Any browser     │
│                  │ poll  │                │       │                  │
└──────────────────┘       └────────────────┘       └──────────────────┘
```

## Quick Start

### 1. Set Up Supabase

Run `supabase_schema.sql` in your Supabase SQL Editor to create the required tables.

### 2. Run the Agent

```bash
cd green-network-audit

# Install dependencies
pip install -r requirements.txt

# Copy and fill in your credentials
cp .env.example .env
# Edit .env with your SUPABASE_URL and SUPABASE_KEY

# One-shot scan (push to cloud)
python agent.py scan

# Daemon mode (poll for remote scan requests)
python agent.py watch

# Local only (no cloud, save to disk)
python agent.py local
```

**Or with Docker:**

```bash
docker build -t green-audit .
docker run --network host -e SUPABASE_URL=... -e SUPABASE_KEY=... -e AGENT_ID=office green-audit watch
```

### 3. Deploy the Dashboard

```bash
cd dashboard
npm install

# Local dev
npm run dev

# Deploy to Vercel
npx vercel
```

## Prerequisites

- **Python 3.7+** and **Nmap** for the agent
- **Node.js 18+** for the dashboard

### Install Nmap

| Platform        | Command                                                       |
|-----------------|---------------------------------------------------------------|
| macOS           | `brew install nmap`                                           |
| Ubuntu / Debian | `sudo apt install nmap`                                       |
| Windows         | Download from [nmap.org/download](https://nmap.org/download)  |

## Agent Modes

| Command               | Description                                      |
|-----------------------|--------------------------------------------------|
| `python agent.py scan`  | Scan once, push results to Supabase, exit       |
| `python agent.py watch` | Poll Supabase for scan requests (daemon mode)   |
| `python agent.py local` | Scan once, save locally only (no cloud)         |

## Dashboard Features

- **Overview** — all agents, total power draw, yearly cost projection
- **Trigger Scan** — remotely trigger a scan on any agent
- **Scan History** — filterable list of all scans across agents
- **Scan Detail** — per-device breakdown, power estimates, Hue bulb states
- **Realtime** — live updates when new scan results arrive

## Configuration

Edit `.env` for the agent:

| Variable        | Description                                     |
|----------------|-------------------------------------------------|
| `SUPABASE_URL` | Your Supabase project URL                        |
| `SUPABASE_KEY` | Supabase anon or service role key                |
| `AGENT_ID`     | Unique name for this agent (e.g. `home`, `office`) |
| `POLL_INTERVAL`| Seconds between request polls (default: 30)      |
