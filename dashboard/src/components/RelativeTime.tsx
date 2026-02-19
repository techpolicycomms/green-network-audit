"use client";

import { useEffect, useState } from "react";

function formatRelative(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diffSec = Math.floor((now - then) / 1000);

  if (diffSec < 60) return "just now";
  if (diffSec < 3600) {
    const m = Math.floor(diffSec / 60);
    return `${m}m ago`;
  }
  if (diffSec < 86400) {
    const h = Math.floor(diffSec / 3600);
    return `${h}h ago`;
  }
  const d = Math.floor(diffSec / 86400);
  if (d === 1) return "yesterday";
  if (d < 7) return `${d}d ago`;

  return new Date(dateStr).toLocaleDateString();
}

interface RelativeTimeProps {
  date: string;
  className?: string;
}

export function RelativeTime({ date, className = "" }: RelativeTimeProps) {
  const [text, setText] = useState(() => formatRelative(date));

  useEffect(() => {
    setText(formatRelative(date));
    const interval = setInterval(() => setText(formatRelative(date)), 30000);
    return () => clearInterval(interval);
  }, [date]);

  return (
    <time dateTime={date} title={new Date(date).toLocaleString()} className={className}>
      {text}
    </time>
  );
}
