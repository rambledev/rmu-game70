"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toast";
import type { ActionResult } from "@/lib/action-result";

/** Runs a bound server action (optionally after a confirm step) and refreshes the page. */
export function ActionButton({ action, children, className = "btn", confirm }: { action: () => Promise<ActionResult>; children: ReactNode; className?: string; confirm?: string }) {
  const router = useRouter();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  const go = () =>
    start(async () => {
      setAsking(false);
      const res = await action();
      if (process.env.NODE_ENV === "development") {
        console.group("[DEV] MatchResult action");
        console.log("Response:", res);
        console.groupEnd();
      }
      // A redirecting action (create) never returns here.
      if (res) toast.show(res.message, res.ok ? "success" : "error");
      router.refresh();
    });
  if (asking) {
    return (
      <span className="row" style={{ gap: 6 }}>
        <span className="small">{confirm}</span>
        <button type="button" className="btn btn-sm btn-primary" onClick={go} disabled={pending}>ยืนยัน</button>
        <button type="button" className="btn btn-sm" onClick={() => setAsking(false)}>ยกเลิก</button>
      </span>
    );
  }
  return (
    <button type="button" className={className} onClick={() => (confirm ? setAsking(true) : go())} disabled={pending}>
      {pending ? "กำลังดำเนินการ..." : children}
    </button>
  );
}
