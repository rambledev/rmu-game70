"use client";

import { useEffect, useState } from "react";
import { matchMinute, type MatchRules } from "@/lib/competition/match-rules";

/** Running match minute (e.g. 37', 45+2'); falls back to the period name or "LIVE". */
export function LiveClock({ period, startedAt, rules }: { period: string | null; startedAt: string | null; rules: MatchRules }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!startedAt) return;
    const id = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, [startedAt]);
  const m = matchMinute(period, startedAt, rules, now);
  if (m) return <>{m.label}</>;
  if (period === "พักครึ่ง") return <>HT</>;
  return <>{period ? period.replace("ดวลจุดโทษ", "PEN").replace("ต่อเวลาพิเศษ", "ET") : "LIVE"}</>;
}
