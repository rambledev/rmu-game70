"use client";

import { MonitorPlay, Save, X } from "lucide-react";
import { ActionForm, type FormAction } from "@/components/forms/ActionForm";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { streamPlatform } from "@/lib/stream";

/** Inline "paste link → save" form for one fixture / ranking round. */
export function StreamLinkForm({ action, url, label }: { action: FormAction; url: string | null; label: string }) {
  const p = url ? streamPlatform(url) : null;
  return (
    <ActionForm action={action} className="row" id={`stream-${label}`}>
      <span title={p?.label ?? "ยังไม่มีลิงก์"} style={{ color: p?.color ?? "var(--c-muted)", display: "inline-flex" }} aria-hidden="true">
        <MonitorPlay size={18} />
      </span>
      <input
        name="streamUrl"
        type="url"
        inputMode="url"
        className="input"
        style={{ minWidth: 220, flex: 1 }}
        defaultValue={url ?? ""}
        key={url ?? ""}
        placeholder="https://www.youtube.com/live/…"
        maxLength={500}
        aria-label={`ลิงก์ถ่ายทอดสด ${label}`}
      />
      <SubmitButton className="btn btn-sm btn-primary" pendingText="...">
        <Save size={14} /> บันทึก
      </SubmitButton>
      {url && (
        <button type="submit" name="clear" value="1" className="btn btn-sm btn-ghost" aria-label={`ลบลิงก์ถ่ายทอดสด ${label}`} title="ลบลิงก์">
          <X size={14} />
        </button>
      )}
    </ActionForm>
  );
}
