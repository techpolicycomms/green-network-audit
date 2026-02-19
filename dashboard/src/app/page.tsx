"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { ScanResult } from "@/lib/types";
import { BoltIcon, CalendarIcon, WifiIcon, ClockIcon, RadarIcon, ChevronRightIcon, AppleIcon, WindowsIcon, LinuxIcon } from "@/components/Icons";
import { PowerBar } from "@/components/PowerBar";
import { RelativeTime } from "@/components/RelativeTime";
import { Tooltip } from "@/components/Tooltip";

const DEVICE_ICONS: Record<string, string> = {
  router: "🌐", switch: "🔀", access_point: "📡", printer: "🖨️",
  nas: "💾", desktop: "🖥️", laptop: "💻", phone: "📱",
  iot: "🔌", hue_bridge: "💡", unknown: "❓",
};

function PlatformIcon({ platform }: { platform: string }) {
  const p = (platform || "").toLowerCase();
  if (p.includes("darwin") || p.includes("macos")) return <AppleIcon className="w-3.5 h-3.5" />;
  if (p.includes("windows")) return <WindowsIcon className="w-3.5 h-3.5" />;
  if (p.includes("linux")) return <LinuxIcon className="w-3.5 h-3.5" />;
  return <span className="text-xs">?</span>;
}

function isStale(dateStr: string) {
  return Date.now() - new Date(dateStr).getTime() > 24 * 60 * 60 * 1000;
}

interface StatCardProps {
  label: string;
  value: string;
  sub?: string;
  icon: React.ReactNode;
  iconBg: string;
  tooltip?: string;
}

function StatCard({ label, value, sub, icon, iconBg, tooltip }: StatCardProps) {
  const card = (
    <div className="stat-card bg-gray-900/80 border border-gray-800/60 rounded-2xl p-5 backdrop-blur-sm">
      <div className="flex items-start justify-between mb-3">
        <div className={`w-10 h-10 rounded-xl ${iconBg} flex items-center justify-center`}>
          {icon}
        </div>
        {tooltip && (
          <Tooltip text={tooltip}>
            <span className="text-gray-600 hover:text-gray-400 cursor-help transition-colors">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z" />
              </svg>
            </span>
          </Tooltip>
        )}
      </div>
      <p className="text-xs uppercase tracking-wider text-gray-500 mb-1">{label}</p>
      <p className="text-2xl font-bold text-gray-100">{value}</p>
      {sub && <p className="text-sm text-gray-500 mt-1">{sub}</p>}
    </div>
  );
  return card;
}

export default function OverviewPage() {
  const [scans, setScans] = useState<ScanResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [triggering, setTriggering] = useState(false);
  const [triggerAgent, setTriggerAgent] = useState("");
  const [triggerSuccess, setTriggerSuccess] = useState(false);

  const fetchScans = useCallback(async () => {
    const { data } = await supabase
      .from("scan_results")
      .select("*")
      .order("scanned_at", { ascending: false })
      .limit(50);
    if (data) setScans(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchScans();
    const channel = supabase
      .channel("scan_results_realtime")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "scan_results" }, () => fetchScans())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [fetchScans]);

  const agents = [...new Set(scans.map((s) => s.agent_id))];
  const latestByAgent = agents.map((a) => scans.find((s) => s.agent_id === a)!);
  const totalPower = latestByAgent.reduce((sum, s) => sum + (s?.power_summary?.total_active_w ?? 0), 0);
  const totalDevices = latestByAgent.reduce((sum, s) => sum + (s?.devices?.length ?? 0), 0);
  const yearlyKwh = (totalPower * 24 * 365) / 1000;

  async function triggerScan() {
    const agentId = triggerAgent.trim() || agents[0];
    if (!agentId) return;
    setTriggering(true);
    await supabase.from("scan_requests").insert({ agent_id: agentId, status: "pending" });
    setTriggering(false);
    setTriggerSuccess(true);
    setTimeout(() => setTriggerSuccess(false), 3000);
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-3">
        <div className="relative">
          <div className="w-10 h-10 rounded-full border-2 border-gray-800 border-t-emerald-400 animate-spin" />
        </div>
        <p className="text-sm text-gray-500">Loading scan data...</p>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* Header + Trigger */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-gray-500 text-sm mt-1">
            {agents.length} agent{agents.length !== 1 ? "s" : ""} reporting &middot; {scans.length} total scans
          </p>
        </div>

        {/* Trigger Scan Card */}
        <div className="flex items-center gap-3 bg-gray-900/60 border border-gray-800/60 rounded-2xl p-3 backdrop-blur-sm">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
            <div className={triggering ? "animate-radar" : ""}>
              <RadarIcon className="w-5 h-5 text-emerald-400" />
            </div>
          </div>
          <div className="flex flex-col mr-2">
            <span className="text-xs font-medium text-gray-300">Remote Scan</span>
            <span className="text-[10px] text-gray-600">Send scan request to agent</span>
          </div>
          <input
            type="text"
            placeholder={agents[0] || "agent-id"}
            value={triggerAgent}
            onChange={(e) => setTriggerAgent(e.target.value)}
            className="bg-gray-800/60 border border-gray-700/50 rounded-lg px-3 py-2 text-sm w-36 focus:outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/20 transition-all placeholder:text-gray-600"
          />
          <button
            onClick={triggerScan}
            disabled={triggering}
            className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-medium px-4 py-2 rounded-lg transition-all hover:shadow-lg hover:shadow-emerald-500/20 active:scale-95"
          >
            {triggering ? "Sending..." : triggerSuccess ? "Sent!" : "Scan"}
          </button>
        </div>
      </div>

      {/* Toast */}
      {triggerSuccess && (
        <div className="fixed top-20 right-6 z-50 animate-fade-up bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm px-4 py-3 rounded-xl backdrop-blur-sm flex items-center gap-2 shadow-xl">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
          </svg>
          Scan request sent to agent
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Power Draw"
          value={`${totalPower.toFixed(0)}W`}
          sub="across all agents"
          icon={<BoltIcon className="w-5 h-5 text-amber-400" />}
          iconBg="bg-amber-500/10"
          tooltip="Sum of estimated active power for all discovered devices"
        />
        <StatCard
          label="Yearly Projection"
          value={`${yearlyKwh.toFixed(0)} kWh`}
          sub={`~$${(yearlyKwh * 0.12).toFixed(0)}/yr`}
          icon={<CalendarIcon className="w-5 h-5 text-blue-400" />}
          iconBg="bg-blue-500/10"
          tooltip="Based on 24/7 uptime at $0.12/kWh average"
        />
        <StatCard
          label="Devices Online"
          value={String(totalDevices)}
          sub={`${agents.length} network(s)`}
          icon={<WifiIcon className="w-5 h-5 text-violet-400" />}
          iconBg="bg-violet-500/10"
          tooltip="Total devices discovered across all agents"
        />
        <StatCard
          label="Last Scan"
          value={scans[0] ? new Date(scans[0].scanned_at).toLocaleTimeString() : "N/A"}
          sub={scans[0]?.agent_id ?? ""}
          icon={<ClockIcon className="w-5 h-5 text-emerald-400" />}
          iconBg="bg-emerald-500/10"
          tooltip="Most recent scan across all agents"
        />
      </div>

      {/* Agents */}
      {latestByAgent.length > 0 && (
        <div>
          <div className="flex items-center gap-3 mb-4">
            <h2 className="text-lg font-semibold">Agents</h2>
            <span className="text-xs text-gray-500 bg-gray-800/60 px-2.5 py-1 rounded-full">{agents.length}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {latestByAgent.map((scan) => {
              const stale = isStale(scan.scanned_at);
              return (
                <Link
                  key={scan.agent_id}
                  href={`/scans/${scan.id}`}
                  className="group block bg-gray-900/60 border border-gray-800/60 rounded-2xl p-5 card-glow backdrop-blur-sm"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="relative">
                        <span className={`absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5 ${stale ? "" : ""}`}>
                          {!stale && <span className="pulse-dot absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />}
                          <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${stale ? "bg-amber-500" : "bg-emerald-500"}`} />
                        </span>
                        <div className="w-10 h-10 rounded-xl bg-gray-800/80 flex items-center justify-center text-gray-400">
                          <PlatformIcon platform={scan.platform_info || ""} />
                        </div>
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-100 group-hover:text-emerald-400 transition-colors">{scan.agent_id}</h3>
                        <p className="text-xs text-gray-600">{scan.network_range}</p>
                      </div>
                    </div>
                    <ChevronRightIcon className="w-4 h-4 text-gray-700 group-hover:text-emerald-400 transition-colors" />
                  </div>

                  <div className="grid grid-cols-3 gap-3 mb-4">
                    <div className="text-center">
                      <p className="text-lg font-bold">{scan.devices?.length ?? 0}</p>
                      <p className="text-[10px] text-gray-600 uppercase tracking-wider">Devices</p>
                    </div>
                    <div className="text-center border-x border-gray-800/60">
                      <p className="text-lg font-bold">{scan.power_summary?.total_active_w?.toFixed(0) ?? 0}W</p>
                      <p className="text-[10px] text-gray-600 uppercase tracking-wider">Power</p>
                    </div>
                    <div className="text-center">
                      <p className="text-lg font-bold">{scan.power_summary?.yearly_kwh?.toFixed(0) ?? 0}</p>
                      <p className="text-[10px] text-gray-600 uppercase tracking-wider">kWh/yr</p>
                    </div>
                  </div>

                  <PowerBar watts={scan.power_summary?.total_active_w ?? 0} maxWatts={300} size="md" />

                  <div className="flex items-center justify-between mt-4">
                    <div className="flex flex-wrap gap-1">
                      {scan.devices?.slice(0, 6).map((d, i) => (
                        <span key={i} title={`${d.hostname} (${d.device_type})`} className="text-sm opacity-70 hover:opacity-100 transition-opacity">
                          {DEVICE_ICONS[d.device_type] || "❓"}
                        </span>
                      ))}
                      {(scan.devices?.length ?? 0) > 6 && (
                        <span className="text-xs text-gray-600 self-center ml-1">+{scan.devices.length - 6}</span>
                      )}
                    </div>
                    <RelativeTime date={scan.scanned_at} className="text-xs text-gray-600" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent Scans Table */}
      {scans.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <h2 className="text-lg font-semibold">Recent Scans</h2>
              <span className="text-xs text-gray-500 bg-gray-800/60 px-2.5 py-1 rounded-full">{scans.length}</span>
            </div>
            <Link href="/scans" className="text-sm text-emerald-400 hover:text-emerald-300 flex items-center gap-1 transition-colors">
              View all <ChevronRightIcon className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="bg-gray-900/60 border border-gray-800/60 rounded-2xl overflow-hidden backdrop-blur-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-800/60 text-gray-500 text-xs uppercase tracking-wider">
                  <th className="text-left px-5 py-3.5 font-medium">Agent</th>
                  <th className="text-left px-5 py-3.5 font-medium">Network</th>
                  <th className="text-right px-5 py-3.5 font-medium">Devices</th>
                  <th className="text-right px-5 py-3.5 font-medium">Power</th>
                  <th className="text-left px-5 py-3.5 font-medium w-24">Usage</th>
                  <th className="text-right px-5 py-3.5 font-medium">Scanned</th>
                </tr>
              </thead>
              <tbody>
                {scans.slice(0, 10).map((scan, idx) => (
                  <tr
                    key={scan.id}
                    className="border-b border-gray-800/30 table-row-hover animate-slide-in"
                    style={{ animationDelay: `${idx * 30}ms` }}
                  >
                    <td className="px-5 py-3.5">
                      <Link href={`/scans/${scan.id}`} className="text-emerald-400 hover:text-emerald-300 font-medium transition-colors">
                        {scan.agent_id}
                      </Link>
                    </td>
                    <td className="px-5 py-3.5 text-gray-400 font-mono text-xs">{scan.network_range}</td>
                    <td className="px-5 py-3.5 text-right tabular-nums">{scan.devices?.length ?? 0}</td>
                    <td className="px-5 py-3.5 text-right tabular-nums font-medium">{scan.power_summary?.total_active_w?.toFixed(0) ?? 0}W</td>
                    <td className="px-5 py-3.5">
                      <PowerBar watts={scan.power_summary?.total_active_w ?? 0} maxWatts={300} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <RelativeTime date={scan.scanned_at} className="text-gray-500 text-xs" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Empty State */}
      {scans.length === 0 && (
        <div className="text-center py-20">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gray-900/60 border border-gray-800/60 mb-6">
            <svg className="w-10 h-10 text-gray-700" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.288 15.038a5.25 5.25 0 017.424 0M5.106 11.856c3.807-3.808 9.98-3.808 13.788 0M1.924 8.674c5.565-5.565 14.587-5.565 20.152 0M12.53 18.22l-.53.53-.53-.53a.75.75 0 011.06 0z" />
            </svg>
          </div>
          <h3 className="text-xl font-semibold text-gray-300 mb-2">No scans yet</h3>
          <p className="text-gray-500 mb-8 max-w-md mx-auto">
            Set up an agent on your local network to start monitoring power consumption.
          </p>
          <div className="inline-flex flex-col items-start gap-3 text-sm text-gray-400 bg-gray-900/40 border border-gray-800/40 rounded-2xl p-6">
            <div className="flex items-center gap-3">
              <span className="w-6 h-6 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center text-xs font-bold">1</span>
              <code className="text-gray-300 bg-gray-800/60 px-2 py-0.5 rounded">pip install -r requirements.txt</code>
            </div>
            <div className="flex items-center gap-3">
              <span className="w-6 h-6 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center text-xs font-bold">2</span>
              <span>Copy <code className="text-gray-300 bg-gray-800/60 px-2 py-0.5 rounded">.env.example</code> to <code className="text-gray-300 bg-gray-800/60 px-2 py-0.5 rounded">.env</code></span>
            </div>
            <div className="flex items-center gap-3">
              <span className="w-6 h-6 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center text-xs font-bold">3</span>
              <code className="text-gray-300 bg-gray-800/60 px-2 py-0.5 rounded">python agent.py scan</code>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
