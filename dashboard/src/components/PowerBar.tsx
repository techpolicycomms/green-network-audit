interface PowerBarProps {
  watts: number;
  maxWatts?: number;
  size?: "sm" | "md";
  showLabel?: boolean;
}

export function PowerBar({ watts, maxWatts = 200, size = "sm", showLabel = false }: PowerBarProps) {
  const pct = Math.min((watts / maxWatts) * 100, 100);

  const color =
    pct < 30
      ? "from-emerald-500 to-emerald-400"
      : pct < 60
        ? "from-amber-500 to-yellow-400"
        : "from-red-500 to-orange-400";

  const height = size === "sm" ? "h-1.5" : "h-2.5";

  return (
    <div className="flex items-center gap-2">
      <div className={`flex-1 ${height} bg-gray-800 rounded-full overflow-hidden`}>
        <div
          className={`h-full rounded-full bg-gradient-to-r ${color} transition-all duration-500`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {showLabel && (
        <span className="text-xs text-gray-500 tabular-nums w-10 text-right">{watts}W</span>
      )}
    </div>
  );
}
