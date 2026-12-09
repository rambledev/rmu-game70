"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Dices, PartyPopper } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import type { ActionResult } from "@/lib/action-result";
import type { DrawResult } from "@/services/admin/competition.service";
import styles from "./DrawWheel.module.css";

/** A wheel segment: a team (normal draw) or a position code (seed draw). */
export interface WheelItem {
  id: string;
  name: string;
}

interface Props {
  items: WheelItem[];
  /** What is being drawn now: the open position (normal) or the seeded team (seed draw); null = finished */
  current: { mode: "team" | "seed"; label: string } | null;
  drawNext: () => Promise<ActionResult<DrawResult>>;
}

const SIZE = 360;
const R = SIZE / 2 - 6;
const C = SIZE / 2;
const SPIN_MS = 3000;
const SPIN_TURNS = 5;
const COLORS = ["#c9f2e3", "#ffffff", "#9fe6cc", "#fde4e6"];

/** Point on the wheel at `deg` measured clockwise from 12 o'clock. */
function polar(deg: number, r: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [C + r * Math.cos(rad), C + r * Math.sin(rad)] as const;
}

function segmentPath(i: number, n: number) {
  if (n === 1) return `M ${C} ${C - R} A ${R} ${R} 0 1 1 ${C - 0.01} ${C - R} Z`;
  const a = 360 / n;
  const [x1, y1] = polar(i * a, R);
  const [x2, y2] = polar((i + 1) * a, R);
  return `M ${C} ${C} L ${x1} ${y1} A ${R} ${R} 0 ${a > 180 ? 1 : 0} 1 ${x2} ${y2} Z`;
}

/**
 * Spinning-wheel draw. The server picks the team (fair, audited); the wheel
 * only animates to land on it, then the drawn team disappears on refresh.
 */
export function DrawWheel({ items: teams, current: nextSlot, drawNext }: Props) {
  const router = useRouter();
  const toast = useToast();
  // While spinning, the wheel keeps the list it started with even if the page data changes underneath.
  const [frozen, setFrozen] = useState<{ teams: WheelItem[]; slot: Props["current"] } | null>(null);
  const shown = frozen?.teams ?? teams;
  const shownSlot = frozen ? frozen.slot : nextSlot;
  // Rotation belongs to one team list; a new list (after refresh) starts from 0 without a visible snap-back.
  const teamKey = shown.map((t) => t.id).join(",");
  const [spin_, setSpin] = useState({ key: teamKey, deg: 0, ms: SPIN_MS });
  const rotation = spin_.key === teamKey ? spin_.deg : 0;
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<DrawResult | null>(null);
  const pendingRef = useRef<DrawResult | null>(null);
  const timerRef = useRef<number | undefined>(undefined);
  const n = shown.length;
  const a = n > 0 ? 360 / n : 360;

  /** Ends a spin once (transitionend or the fallback timer, whichever comes first). */
  const finish = () => {
    const r = pendingRef.current;
    if (!r) return;
    pendingRef.current = null;
    window.clearTimeout(timerRef.current);
    setResult(r);
    setSpinning(false);
    setFrozen(null);
    router.refresh(); // only now: drawn team leaves the wheel and the board shows the result
  };

  const spin = async () => {
    if (spinning || n === 0) return;
    const snapshot = teams;
    setFrozen({ teams: snapshot, slot: nextSlot });
    setSpinning(true);
    setResult(null);
    const res = await drawNext();
    if (process.env.NODE_ENV === "development") {
      console.group("[DEV] drawNextAction");
      console.log("Response:", res);
      console.groupEnd();
    }
    if (!res.ok || !res.data) {
      setSpinning(false);
      setFrozen(null);
      toast.show(res.ok ? "กรุณาลองใหม่อีกครั้ง" : res.message, "error");
      router.refresh();
      return;
    }
    const index = snapshot.findIndex((t) => t.id === res.data!.targetId);
    if (index < 0) {
      // Wheel was out of date (e.g. another admin drew meanwhile): the draw is saved, just show it.
      setSpinning(false);
      setFrozen(null);
      setResult(res.data);
      router.refresh();
      return;
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ms = reduced ? 600 : SPIN_MS;
    // Land the chosen segment's centre (± a little jitter) under the pointer at 12 o'clock.
    const jitter = (Math.random() - 0.5) * a * 0.6;
    const target = -((index + 0.5) * a) + jitter;
    const delta = (((target - rotation) % 360) + 360) % 360;
    pendingRef.current = res.data;
    setSpin({ key: teamKey, deg: rotation + (reduced ? 1 : SPIN_TURNS) * 360 + delta, ms });
    timerRef.current = window.setTimeout(finish, ms + 400);
  };

  return (
    <div className={styles.wrap}>
      <div className={styles.stage}>
        <div className={styles.pointer} aria-hidden="true" />
        <svg
          // Remount without transition when the team list changes (rotation resets to 0).
          key={teamKey}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className={styles.wheel}
          style={{ transform: `rotate(${rotation}deg)`, transitionDuration: spinning ? `${spin_.ms}ms` : "0ms" }}
          onTransitionEnd={(e) => {
            if (e.target === e.currentTarget) finish();
          }}
          role="img"
          aria-label={`วงล้อจับสลาก มี ${n} ช่อง`}
        >
          {n === 0 ? (
            <circle cx={C} cy={C} r={R} fill="var(--c-neutral-bg)" />
          ) : (
            shown.map((t, i) => {
              const [tx, ty] = polar((i + 0.5) * a, R * 0.64);
              return (
                <g key={t.id}>
                  <path d={segmentPath(i, n)} fill={COLORS[i % COLORS.length]} stroke="#16a383" strokeWidth={1.5} />
                  <text
                    x={tx}
                    y={ty}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    transform={`rotate(${(i + 0.5) * a} ${tx} ${ty})`}
                    className={styles.label}
                    style={{ fontSize: n > 12 ? 11 : 14 }}
                  >
                    {t.name}
                  </text>
                </g>
              );
            })
          )}
          <circle cx={C} cy={C} r={26} fill="#fff" stroke="#c43541" strokeWidth={4} />
        </svg>
        <button type="button" className={styles.hub} onClick={spin} disabled={spinning || n === 0 || !shownSlot} aria-label="หมุนวงล้อ">
          <Dices size={22} />
        </button>
      </div>

      <div className={styles.side}>
        <div className={styles.next}>
          {shownSlot ? (
            <>
              <span className="small muted">{shownSlot.mode === "seed" ? "★ ทีมวางที่กำลังจับตำแหน่ง" : "ตำแหน่งที่กำลังจับ"}</span>
              <span className={styles.code}>{shownSlot.label}</span>
            </>
          ) : (
            <span className="badge badge-success">จับสลากครบทุกตำแหน่งแล้ว</span>
          )}
        </div>

        <button type="button" className="btn btn-primary" onClick={spin} disabled={spinning || n === 0 || !shownSlot} style={{ minHeight: 48, fontSize: "1.05rem" }}>
          <Dices size={18} /> {spinning ? "กำลังหมุน..." : "หมุนวงล้อ"}
        </button>

        <div aria-live="polite" className={styles.resultBox}>
          {result && (
            <div className={styles.result}>
              <PartyPopper size={22} color="var(--c-gold)" aria-hidden="true" />
              <div>
                <div className="small muted">{result.mode === "seed" ? "★ ทีมวางได้ตำแหน่ง" : "ผลการจับสลาก"}</div>
                <div className={styles.resultText}>
                  <span className={styles.code}>{result.slotCode}</span> {result.teamName}
                </div>
                <div className="small muted">{result.stageName}</div>
                {result.autoFilled && (
                  <div className={styles.autoFilled}>
                    <span className="small muted">{result.mode === "seed" ? "ทีมวางทีมสุดท้าย (เหลือตำแหน่งเดียว จัดให้อัตโนมัติ)" : "ตำแหน่งสุดท้าย (เหลือทีมเดียว จัดให้อัตโนมัติ)"}</span>
                    <div className={styles.resultText}>
                      <span className={styles.code}>{result.autoFilled.slotCode}</span> {result.autoFilled.teamName}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
        <p className="small muted">
          {shownSlot?.mode === "seed" ? `ตำแหน่งสำหรับทีมวางเหลือ ${n} ตำแหน่ง — ตำแหน่งที่ถูกจับแล้วจะถูกนำออกจากวงล้อ` : `เหลือทีมในวงล้อ ${n} ทีม — ทีมที่จับได้แล้วจะถูกนำออกจากวงล้อ`}
        </p>
      </div>
    </div>
  );
}
