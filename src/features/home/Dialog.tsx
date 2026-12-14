"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { DemoBadge } from "./DemoBadge";
import { useLocale } from "./i18n";

/** Modal dialog with the original site's look (Esc / backdrop closes, focus moves in and back). */
export function Dialog({ open, onClose, title, children, className = "", badge = true }: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  className?: string;
  badge?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { locale, t } = useLocale();
  const titleId = useId();
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const back = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      back?.focus();
    };
  }, [open]);
  if (!open) return null;
  return createPortal(
    <>
      <div className="site-dialog-overlay fixed inset-0 z-50 bg-black/50" onClick={onClose} aria-hidden="true" />
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} lang={locale}
        className={`site-dialog-content bg-background fixed top-[50%] left-[50%] z-50 grid w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] gap-4 rounded-lg border p-6 shadow-lg outline-none sm:max-w-lg max-h-[88dvh] overflow-y-auto ${className}`}>
        <div className="flex flex-col gap-2 text-center sm:text-left pr-8">
          <h2 id={titleId} className="text-lg leading-none font-semibold">{title}</h2>
          {badge && <DemoBadge />}
        </div>
        {children}
        <button type="button" onClick={onClose} className="absolute top-4 right-4 rounded-xs opacity-70 transition-opacity hover:opacity-100 focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-hidden [&_svg]:size-4">
          <X aria-hidden="true" />
          <span className="sr-only">{t("ปิด", "Close")}</span>
        </button>
      </div>
    </>,
    document.body,
  );
}

/** Cross-section filter: sport / venue buttons elsewhere on the page drive the schedule list. */
export type ScheduleFilter = { sportId?: string; venue?: string };
export const SCHEDULE_FILTER_EVENT = "home:schedule-filter";
export function showInSchedule(filter: ScheduleFilter) {
  window.dispatchEvent(new CustomEvent<ScheduleFilter>(SCHEDULE_FILTER_EVENT, { detail: filter }));
  document.getElementById("schedule")?.scrollIntoView({ behavior: "smooth", block: "start" });
}
