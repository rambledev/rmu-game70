"use client";

import { useEffect } from "react";
import { RefreshCw, TriangleAlert } from "lucide-react";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Technical details stay in the console; the user sees a friendly message.
    console.error("[ErrorBoundary][render] ERROR", { message: error.message, digest: error.digest });
  }, [error]);

  return (
    <div style={{ minHeight: "60vh", display: "grid", placeItems: "center", padding: 24 }}>
      <div className="card card-pad stack" style={{ maxWidth: 460, textAlign: "center", alignItems: "center" }}>
        <TriangleAlert size={40} color="var(--c-warning)" aria-hidden="true" />
        <h2>ระบบไม่สามารถแสดงข้อมูลได้ในขณะนี้</h2>
        <p className="muted">กรุณาลองใหม่อีกครั้ง หากยังพบปัญหา กรุณาติดต่อผู้ดูแลระบบ{error.digest ? ` (รหัสอ้างอิง ${error.digest})` : ""}</p>
        <button type="button" className="btn btn-primary" onClick={reset}>
          <RefreshCw size={16} /> ลองใหม่อีกครั้ง
        </button>
      </div>
    </div>
  );
}
