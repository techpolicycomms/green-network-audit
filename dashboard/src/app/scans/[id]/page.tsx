"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { ScanResult } from "@/lib/types";
import { BoltIcon, MoonIcon, CalendarIcon, DollarIcon, ArrowLeftIcon, LightBulbIcon, CpuIcon, SignalIcon } from "@/components/Icons";
import { PowerBar } from "@/components/PowerBar";
import { Tooltip } from "@/components/Tooltip";
import { RelativeTime } from "@/components/RelativeTime";

const DEVICE_ICONS: Record<string, string> = {
  router: "🌐", switch: "🔀", access_point: "📡", printer: "🖨️",
  nas: "💾", desktop: "🖥️", laptop: "💻", phone: "📱",
  iot: "🔌", hue_bridge: "💡", unknown: "❓",
};

const TYPE_COLORS: Record<string, string> = {
  router: "bg-blue-500/15 text-blue-400 border-blue-500/20",
  switch: "bg-indigo-500/15 text-indigo-400 border-indigo-500/20",
  access_point: "bg-violet-500/15 text-violet-400 border-violet-500/20",
  printer: "bg-amber-500/15 text-amber-400 border-amber-500/20",
  nas: "bg-orange-500/15 text-orange-400 border-orange-500/20",
  desktop: "bg-cyan-500/15 text-cyan-400 border-cyan-500/20",
  laptop: "bg-teal-500/15 text-teal-400 border-teal-500/20",
  phone: "bg-pink-500/15 text-pink-400 border-pink-500/20",
  iot: "bg-rose-500/15 text-rose-400 border-rose-500/20",
  hue_bridge: "bg-yellow-500/15 text-yellow-400 border-yellow-500/20",
  unknown: "bg-gray-500/15 text-gray-400 border-gray-500/20",
};

const BAR_COLORS: Record<string, string> = {
  router: "bg-blue-500",
  switch: "bg-indigo-500",
  access_point: "bg-violet-500",
  printer: "bg-amber-500",
  nas: "bg-orange-500",
  desktop: "bg-cyan-500",
  laptop: "bg-teal-500",
  phone: "bg-pink-500",
  iot: "bg-rose-500",
  hue_bridge: "bg-yellow-500",
  unknown: "bg-gray-500",
};

export default function ScanDetailPage() {
  const params = useParams();
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from("scan_results")
        .select("*")
        .eq("id", params.id)
        .single();
      if (data) setScan(data);
      setLoading(false);
    }
    load();
  }, [params.id]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-3">
        <div className="w-10 h-10 rounded-full border-2 border-gray-800 border-t-emerald-400 animate-spin" />
        <p className="text-sm text-gray-500">Loading scan details...</p>
      </div>
    );
  }

  if (!scan) {
    return (
      <div className="text-center py-20">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gray-900/60 border border-gray-800/60 mb-4">
          <SignalIcon className="w-8 h-8 text-gray-700" />
        </div>
        <h3 className="text-lg font-semibold text-gray-400 mb-2">Scan not found</h3>
        <p className="text-sm text-gray-600 mb-6">This scan may have been deleted or the ID is invalid.</p>
        <Link href="/scans" className="text-sm text-emerald-400 hover:text-emerald-300 transition-colors">
          &larr; Back to scan history
        </Link>
      </div>
    );
  }

  const devices = scan.devices || [];
  const hue = scan.hue_data;
  const power = scan.power_summary;

  const typeCounts: Record<string, number> = {};
  devices.forEach((d) => {
    typeCounts[d.device_type] = (typeCounts[d.device_type] || 0) + 1;
  });
  const maxTypeCount = Math.max(...Object.values(typeCounts), 1);

  return (
    <div className="space-y-8">
      {/* Back link */}
      <Link href="/scans" className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-gray-300 transition-colors">
        <ArrowLeftIcon className="w-4 h-4" />
        Back to scans
      </Link>

      {/* Hero header */}
      <div className="bg-gray-900/60 border border-gray-800/60 rounded-2xl p-6 backdrop-blur-sm">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-blue-500/10 border border-emerald-500/20 flex items-center justify-center">
              <CpuIcon className="w-7 h-7 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">{scan.agent_id}</h1>
              <div className="flex items-center gap-3 mt-1 text-sm text-gray-500">
                <span className="font-mono text-xs bg-gray-800/60 px-2 py-0.5 rounded">{scan.network_range}</span>
                <span>&middot;</span>
                <span>{scan.platform_info?.split("-").slice(0, 2).join(" ")}</span>
                <span>&middot;</span>
                <RelativeTime date={scan.scanned_at} />
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              {devices.length} devices
            </span>
          </div>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="stat-card bg-gray-900/60 border border-gray-800/60 rounded-2xl p-5 backdrop-blur-sm border-t-2 border-t-amber-500/40">
          <div className="flex items-center justify-between mb-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 flex items-center justify-center">
              <BoltIcon className="w-4.5 h-4.5 text-amber-400" />
            </div>
            <Tooltip text="Estimated power when all devices are active">
              <span className="text-gray-600 hover:text-gray-400 cursor-help">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z" />
                </svg>
              </span>
            </Tooltip>
          </div>
          <p className="text-xs uppercase tracking-wider text-gray-500 mb-1">Active Power</p>
          <p className="text-2xl font-bold tabular-nums">{power?.total_active_w?.toFixed(0) ?? 0}W</p>
        </div>

        <div className="stat-card bg-gray-900/60 border border-gray-800/60 rounded-2xl p-5 backdrop-blur-sm border-t-2 border-t-blue-500/40">
          <div className="flex items-center justify-between mb-3">
            <div className="w-9 h-9 rounded-xl bg-blue-500/10 flex items-center justify-center">
              <MoonIcon className="w-4.5 h-4.5 text-blue-400" />
            </div>
            <Tooltip text="Estimated power when devices are idle/standby">
              <span className="text-gray-600 hover:text-gray-400 cursor-help">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z" />
                </svg>
              </span>
            </Tooltip>
          </div>
          <p className="text-xs uppercase tracking-wider text-gray-500 mb-1">Idle Power</p>
          <p className="text-2xl font-bold tabular-nums">{power?.total_idle_w?.toFixed(0) ?? 0}W</p>
        </div>

        <div className="stat-card bg-gray-900/60 border border-gray-800/60 rounded-2xl p-5 backdrop-blur-sm border-t-2 border-t-violet-500/40">
          <div className="flex items-center justify-between mb-3">
            <div className="w-9 h-9 rounded-xl bg-violet-500/10 flex items-center justify-center">
              <CalendarIcon className="w-4.5 h-4.5 text-violet-400" />
            </div>
            <Tooltip text="Based on 24/7 uptime at current active power">
              <span className="text-gray-600 hover:text-gray-400 cursor-help">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z" />
                </svg>
              </span>
            </Tooltip>
          </div>
          <p className="text-xs uppercase tracking-wider text-gray-500 mb-1">Yearly Projection</p>
          <p className="text-2xl font-bold tabular-nums">{power?.yearly_kwh?.toFixed(0) ?? 0} kWh</p>
        </div>

        <div className="stat-card bg-gray-900/60 border border-gray-800/60 rounded-2xl p-5 backdrop-blur-sm border-t-2 border-t-emerald-500/40">
          <div className="flex items-center justify-between mb-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center">
              <DollarIcon className="w-4.5 h-4.5 text-emerald-400" />
            </div>
            <Tooltip text="Estimated at $0.12/kWh US average">
              <span className="text-gray-600 hover:text-gray-400 cursor-help">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z" />
                </svg>
              </span>
            </Tooltip>
          </div>
          <p className="text-xs uppercase tracking-wider text-gray-500 mb-1">Est. Cost/Year</p>
          <p className="text-2xl font-bold tabular-nums">${((power?.yearly_kwh ?? 0) * 0.12).toFixed(0)}</p>
        </div>
      </div>

      {/* Device Type Breakdown - Horizontal Bar Chart */}
      <div className="bg-gray-900/60 border border-gray-800/60 rounded-2xl p-6 backdrop-blur-sm">
        <h2 className="text-lg font-semibold mb-5">Device Types</h2>
        <div className="space-y-3">
          {Object.entries(typeCounts)
            .sort((a, b) => b[1] - a[1])
            .map(([type, count]) => {
              const pct = (count / maxTypeCount) * 100;
              return (
                <div key={type} className="flex items-center gap-3">
                  <span className="w-6 text-center text-sm">{DEVICE_ICONS[type] || "❓"}</span>
                  <span className="w-28 text-sm text-gray-400 capitalize">{type.replace("_", " ")}</span>
                  <div className="flex-1 h-7 bg-gray-800/40 rounded-lg overflow-hidden relative">
                    <div
                      className={`h-full ${BAR_COLORS[type] || BAR_COLORS.unknown} opacity-30 rounded-lg transition-all duration-700`}
                      style={{ width: `${pct}%` }}
                    />
                    <span className="absolute inset-y-0 left-3 flex items-center text-xs font-medium text-gray-300">
                      {count} device{count !== 1 ? "s" : ""}
                    </span>
                  </div>
                </div>
              );
            })}
        </div>
      </div>

      {/* Device Table */}
      <div>
        <div className="flex items-center gap-3 mb-4">
          <h2 className="text-lg font-semibold">Devices</h2>
          <span className="text-xs font-medium text-gray-500 bg-gray-800/60 px-2.5 py-1 rounded-full">{devices.length}</span>
        </div>
        <div className="bg-gray-900/60 border border-gray-800/60 rounded-2xl overflow-hidden backdrop-blur-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-800/60 text-gray-500 text-xs uppercase tracking-wider">
                <th className="text-left px-5 py-3.5 font-medium">Device</th>
                <th className="text-left px-5 py-3.5 font-medium">IP</th>
                <th className="text-left px-5 py-3.5 font-medium">MAC</th>
                <th className="text-left px-5 py-3.5 font-medium">Vendor</th>
                <th className="text-left px-5 py-3.5 font-medium">Type</th>
                <th className="text-right px-5 py-3.5 font-medium">Active</th>
                <th className="text-left px-5 py-3.5 font-medium w-20">Power</th>
                <th className="text-right px-5 py-3.5 font-medium">Idle</th>
              </tr>
            </thead>
            <tbody>
              {devices.map((d, i) => (
                <tr
                  key={i}
                  className={`border-b border-gray-800/30 table-row-hover animate-slide-in ${
                    i % 2 === 0 ? "" : "bg-gray-900/30"
                  }`}
                  style={{ animationDelay: `${i * 20}ms` }}
                >
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="text-base">{DEVICE_ICONS[d.device_type] || "❓"}</span>
                      <span className="font-medium text-gray-200">{d.hostname}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs text-gray-400">{d.ip}</td>
                  <td className="px-5 py-3.5 font-mono text-xs text-gray-600">{d.mac}</td>
                  <td className="px-5 py-3.5 text-gray-400 text-xs">{d.vendor}</td>
                  <td className="px-5 py-3.5">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs border ${TYPE_COLORS[d.device_type] || TYPE_COLORS.unknown}`}>
                      {d.device_type.replace("_", " ")}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right tabular-nums font-medium">{d.estimated_power_w}W</td>
                  <td className="px-5 py-3.5">
                    <PowerBar watts={d.estimated_power_w} maxWatts={200} />
                  </td>
                  <td className="px-5 py-3.5 text-right text-gray-500 tabular-nums">{d.estimated_idle_w}W</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Hue Section */}
      {hue && hue.bulbs && hue.bulbs.length > 0 && (
        <div>
          {/* Hue header card */}
          <div className="bg-gradient-to-r from-yellow-500/10 via-amber-500/5 to-transparent border border-yellow-500/15 rounded-2xl p-5 mb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-yellow-500/15 flex items-center justify-center">
                  <LightBulbIcon className="w-5 h-5 text-yellow-400" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">Philips Hue</h2>
                  <p className="text-xs text-gray-500">{hue.bulbs.length} bulb{hue.bulbs.length !== 1 ? "s" : ""} connected</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-yellow-400">{hue.total_power_w}W</p>
                <p className="text-xs text-gray-500">total draw</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {hue.bulbs.map((bulb) => (
              <div
                key={bulb.id}
                className={`relative bg-gray-900/60 border rounded-2xl p-4 backdrop-blur-sm transition-all duration-300 ${
                  bulb.on
                    ? "border-yellow-500/30 shadow-lg shadow-yellow-500/5"
                    : "border-gray-800/60"
                }`}
              >
                {bulb.on && (
                  <div className="absolute inset-0 rounded-2xl bg-radial-[at_50%_0%] from-yellow-500/8 to-transparent pointer-events-none" />
                )}
                <div className="relative">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2.5">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                        bulb.on ? "bg-yellow-500/15" : "bg-gray-800/60"
                      }`}>
                        <LightBulbIcon className={`w-4 h-4 ${bulb.on ? "text-yellow-400" : "text-gray-600"}`} />
                      </div>
                      <span className="font-medium text-sm">{bulb.name}</span>
                    </div>
                    <span
                      className={`text-xs px-2.5 py-1 rounded-full font-medium ${
                        bulb.on
                          ? "bg-yellow-500/15 text-yellow-400 border border-yellow-500/20"
                          : "bg-gray-800/60 text-gray-500 border border-gray-700/30"
                      }`}
                    >
                      {bulb.on ? `${bulb.brightness_pct}%` : "OFF"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs text-gray-500 mb-2">
                    <span>{bulb.model}</span>
                    <span className={`font-medium ${bulb.on ? "text-yellow-400/80" : "text-gray-500"}`}>
                      {bulb.estimated_power_w}W
                    </span>
                  </div>

                  {bulb.on && (
                    <div className="h-1.5 bg-gray-800/60 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-yellow-500/50 to-yellow-400/70 transition-all duration-500"
                        style={{ width: `${bulb.brightness_pct}%` }}
                      />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
