"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

const POLL_MS = 3000;

/**
 * Keeps a server-rendered page live: polls a tiny version marker and refreshes
 * the page only when results changed.
 * shortcut: polling (≈3 s delay) instead of push; switch to SSE/WebSocket if thousands watch at once.
 */
export function LiveRefresher() {
  const router = useRouter();
  const last = useRef<string | null>(null);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    let stop = false;
    const tick = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/live/version", { cache: "no-store" });
        const { version } = (await res.json()) as { version: string | null };
        if (stop) return;
        setOnline(res.ok);
        if (version && last.current && version !== last.current) {
          if (process.env.NODE_ENV === "development") console.log("[LiveRefresher][tick] results changed, refreshing", { version });
          router.refresh();
        }
        if (version) last.current = version;
      } catch (error) {
        if (process.env.NODE_ENV === "development") console.warn("[LiveRefresher][tick] poll failed", { error });
        if (!stop) setOnline(false);
      }
    };
    void tick();
    const id = window.setInterval(tick, POLL_MS);
    return () => {
      stop = true;
      window.clearInterval(id);
    };
  }, [router]);

  return (
    <span className="row small" style={{ gap: 6, color: online ? "var(--c-success)" : "var(--c-muted)" }} aria-live="polite">
      <span style={{ width: 8, height: 8, borderRadius: 99, background: online ? "var(--c-danger)" : "var(--c-muted)", animation: online ? "live-pulse 1.4s infinite" : undefined }} />
      {online ? "LIVE · อัปเดตอัตโนมัติ" : "กำลังเชื่อมต่อใหม่..."}
    </span>
  );
}
