"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import type { ScanResult } from "@/lib/types";
import { FilterIcon, XMarkIcon, ClockIcon, ChevronRightIcon } from "@/components/Icons";
import { PowerBar } from "@/components/PowerBar";
import { RelativeTime } from "@/components/RelativeTime";

export default function ScansPage() {
  const [scans, setScans] = useState<ScanResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [agentFilter, setAgentFilter] = useState("");

  useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from("scan_results")
        .select("*")
        .order("scanned_at", { ascending: false })
        .limit(100);
      if (data) setScans(data);
      setLoading(false);
    }
    load();
  }, []);

  const agents = [...new Set(scans.map((s) => s.agent_id))];
  const filtered = agentFilter ? scans.filter((s) => s.agent_id === agentFilter) : scans;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-3">
        <div className="w-10 h-10 rounded-full border-2 border-gray-800 border-t-emerald-400 animate-spin" />
        <p className="text-sm text-gray-500">Loading scan history...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">Scan History</h1>
            <span className="text-xs font-medium text-gray-500 bg-gray-800/60 px-2.5 py-1 rounded-full">
              {filtered.length} scan{filtered.length !== 1 ? "s" : ""}
            </span>
          </div>
          <p className="text-gray-500 text-sm mt-1">
            Browse all network scans across your agents. Click any row to see the full breakdown.
          </p>
        </div>

        {/* Filter bar */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 bg-gray-900/60 border border-gray-800/60 rounded-xl px-3 py-1.5 backdrop-blur-sm">
            <FilterIcon className="w-4 h-4 text-gray-500" />
            <select
              value={agentFilter}
              onChange={(e) => setAgentFilter(e.target.value)}
              className="bg-transparent border-none text-sm text-gray-300 focus:outline-none cursor-pointer pr-6 py-1"
            >
              <option value="">All agents</option>
              {agents.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
          {agentFilter && (
            <button
              onClick={() => setAgentFilter("")}
              className="flex items-center gap-1 bg-gray-800/60 text-gray-400 hover:text-gray-200 text-xs px-2.5 py-2 rounded-lg transition-colors"
            >
              <XMarkIcon className="w-3.5 h-3.5" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="text-center py-20">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gray-900/60 border border-gray-800/60 mb-4">
            <ClockIcon className="w-8 h-8 text-gray-700" />
          </div>
          <h3 className="text-lg font-semibold text-gray-400 mb-1">
            {agentFilter ? `No scans from "${agentFilter}"` : "No scans yet"}
          </h3>
          <p className="text-sm text-gray-600">
            {agentFilter
              ? "Try clearing the filter or run a scan on this agent."
              : "Run the agent to start collecting scan data."}
          </p>
        </div>
      ) : (
        <div className="bg-gray-900/60 border border-gray-800/60 rounded-2xl overflow-hidden backdrop-blur-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-800/60 text-gray-500 text-xs uppercase tracking-wider">
                <th className="text-left px-5 py-3.5 font-medium">Agent</th>
                <th className="text-left px-5 py-3.5 font-medium">Network</th>
                <th className="text-left px-5 py-3.5 font-medium">Platform</th>
                <th className="text-right px-5 py-3.5 font-medium">Devices</th>
                <th className="text-right px-5 py-3.5 font-medium">Power</th>
                <th className="text-left px-5 py-3.5 font-medium w-24">Usage</th>
                <th className="text-right px-5 py-3.5 font-medium">kWh/yr</th>
                <th className="text-right px-5 py-3.5 font-medium">Scanned</th>
                <th className="w-8" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((scan, idx) => (
                <tr
                  key={scan.id}
                  className={`border-b border-gray-800/30 table-row-hover animate-slide-in ${
                    idx % 2 === 0 ? "" : "bg-gray-900/30"
                  }`}
                  style={{ animationDelay: `${idx * 20}ms` }}
                >
                  <td className="px-5 py-3.5">
                    <Link href={`/scans/${scan.id}`} className="text-emerald-400 hover:text-emerald-300 font-medium transition-colors">
                      {scan.agent_id}
                    </Link>
                  </td>
                  <td className="px-5 py-3.5 text-gray-400 font-mono text-xs">{scan.network_range}</td>
                  <td className="px-5 py-3.5 text-gray-500 text-xs">{scan.platform_info?.split("-").slice(0, 2).join(" ")}</td>
                  <td className="px-5 py-3.5 text-right tabular-nums">{scan.devices?.length ?? 0}</td>
                  <td className="px-5 py-3.5 text-right tabular-nums font-medium">{scan.power_summary?.total_active_w?.toFixed(0) ?? 0}W</td>
                  <td className="px-5 py-3.5">
                    <PowerBar watts={scan.power_summary?.total_active_w ?? 0} maxWatts={300} />
                  </td>
                  <td className="px-5 py-3.5 text-right text-gray-400 tabular-nums">{scan.power_summary?.yearly_kwh?.toFixed(0) ?? 0}</td>
                  <td className="px-5 py-3.5 text-right">
                    <RelativeTime date={scan.scanned_at} className="text-gray-500 text-xs" />
                  </td>
                  <td className="pr-3">
                    <Link href={`/scans/${scan.id}`}>
                      <ChevronRightIcon className="w-4 h-4 text-gray-700 hover:text-emerald-400 transition-colors" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
