"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

/** Endless scrolling row: the list is rendered twice and the track slides by one copy's width. */
export function Marquee({ label, direction, paused, className = "", items }: {
  label: string;
  direction: "left" | "right";
  paused: boolean;
  className?: string;
  items: { key: string; node: ReactNode }[];
}) {
  const box = useRef<HTMLDivElement>(null);
  const group = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const el = box.current;
    const g = group.current;
    if (!el || !g) return;
    const measure = () => {
      const w = g.getBoundingClientRect().width;
      el.style.setProperty("--marquee-distance", `${w}px`);
      el.style.setProperty("--marquee-duration", `${Math.max(20, w / 40)}s`);
      el.dataset.ready = w > 0 ? "true" : "false";
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(g);
    return () => ro.disconnect();
  }, []);
  const list = (copy: boolean) => (
    <ul className={`marquee-group ${copy ? "marquee-group-copy" : "marquee-group-original"}`} role="list" aria-label={copy ? undefined : label} aria-hidden={copy || undefined} ref={copy ? undefined : group}>
      {items.map((it) => (
        <li key={it.key} className="marquee-item" inert={copy || undefined}>{it.node}</li>
      ))}
    </ul>
  );
  return (
    <div ref={box} className={`auto-marquee ${className}`} data-direction={direction} data-ready="false" data-paused={paused ? "true" : "false"} style={{ "--marquee-distance": "0px", "--marquee-duration": "0s" } as CSSProperties}>
      <div className="marquee-track">
        {list(false)}
        {list(true)}
      </div>
    </div>
  );
}
