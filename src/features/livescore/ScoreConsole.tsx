"use client";

import { useEffect, useRef, useState } from "react";
import { Clock, Flag, Minus, Play, Plus, RotateCcw, Timer, Trash2, UserX } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import type { ActionResult } from "@/lib/action-result";
import { formatScore, setText, walkoverScore, type ScoreDetail, type ScoreInput, type ScoringTypeKey } from "@/lib/competition/scoring";
import { matchDuration, matchMinute, PENALTIES, periodOptions, playingPeriods, setFinished, type MatchRules } from "@/lib/competition/match-rules";
import type { SavedScore } from "./actions";
import { EventIcon } from "./EventIcon";
import styles from "./ScoreConsole.module.css";

type Status = "SCHEDULED" | "LIVE" | "FINISHED";
type GameEvent = SavedScore["events"][number];
interface State {
  status: Status;
  home: number;
  away: number;
  sets: [number, number][];
  pens: [number, number] | null;
  period: string | null;
  walkover: "HOME" | "AWAY" | null;
  forfeits: number[];
}
interface Props {
  type: Exclude<ScoringTypeKey, "RANK_LOW" | "RANK_HIGH">;
  rules: MatchRules;
  initial: { status: Status; home: number | null; away: number | null; detail: ScoreDetail | null; periodStartedAt: string | null; events: GameEvent[] };
  homeName: string;
  awayName: string;
  knockout: boolean;
  /** Only admins may reopen a confirmed result (official correction, audited). */
  canReopen: boolean;
  save: (input: ScoreInput) => Promise<ActionResult<SavedScore>>;
  /** What one set is called in this sport (เซต/เกม/เฟรม). */
  setWord?: string;
}

const clamp = (v: number) => Math.max(0, Math.min(999, v));

/**
 * Scorer console. Every tap sends the full state (plus the goal/card it belongs
 * to) in one ordered request, so the public table always matches the scorer.
 */
export function ScoreConsole({ type, rules, initial, homeName, awayName, knockout, canReopen, save, setWord = "เซต" }: Props) {
  const toast = useToast();
  const start: State = {
    status: initial.status,
    home: initial.home ?? 0,
    away: initial.away ?? 0,
    sets: initial.detail?.sets?.length ? initial.detail.sets : [[0, 0]],
    pens: initial.detail?.pens ?? null,
    period: initial.detail?.period ?? null,
    walkover: initial.detail?.walkover ?? null,
    forfeits: initial.detail?.forfeits ?? [],
  };
  const [s, setS] = useState<State>(start);
  const [events, setEvents] = useState<GameEvent[]>(initial.events);
  const [startedAt, setStartedAt] = useState<string | null>(initial.periodStartedAt);
  const [player, setPlayer] = useState("");
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [confirmWalkover, setConfirmWalkover] = useState<"HOME" | "AWAY" | null>(null);
  const [pending, setPending] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const cur = useRef(start); // latest state (taps faster than renders)
  const saved = useRef(start); // last state the server accepted
  const goals = type === "GOALS";
  const timed = (type === "GOALS" || type === "POINTS") && rules.periods > 0;

  useEffect(() => {
    if (!timed || !startedAt) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [timed, startedAt]);

  const commit = async (fn: (x: State) => State, event?: ScoreInput["event"]) => {
    const next = fn(cur.current);
    cur.current = next;
    setS(next);
    setConfirmFinish(false);
    setConfirmWalkover(null);
    setPending((n) => n + 1);
    const input: ScoreInput = {
      home: next.home, away: next.away, status: next.status === "SCHEDULED" ? "LIVE" : next.status, period: next.period, pens: next.pens, walkover: next.walkover,
      ...(type === "SETS" ? { sets: next.sets, forfeits: next.forfeits } : {}), ...(event ? { event } : {}),
    };
    const res = await save(input);
    setPending((n) => n - 1);
    if (process.env.NODE_ENV === "development") {
      console.group("[DEV] saveMatchScoreAction");
      console.log("Input:", input);
      console.log("Response:", res);
      console.groupEnd();
    }
    if (res.ok) {
      saved.current = next;
      if (res.data) {
        setEvents(res.data.events);
        setStartedAt(res.data.periodStartedAt);
      }
      if (next.status !== "LIVE") toast.show(res.message, "success");
    } else {
      cur.current = saved.current;
      setS(saved.current);
      toast.show(res.message, "error");
    }
  };

  const who = () => {
    const p = player.trim() || null;
    setPlayer("");
    return p;
  };
  const sideKey = (side: "HOME" | "AWAY") => (side === "HOME" ? "home" : "away");
  const goal = (side: "HOME" | "AWAY", d: 1 | -1) =>
    commit((x) => ({ ...x, [sideKey(side)]: clamp(x[sideKey(side)] + d) }), d > 0 ? { add: { type: "GOAL", side, player: who() } } : { removeLastGoal: side });
  const card = (side: "HOME" | "AWAY", t: "YELLOW_CARD" | "RED_CARD") => commit((x) => x, { add: { type: t, side, player: who() } });
  const removeEvent = (e: GameEvent) => commit((x) => (e.type === "GOAL" ? { ...x, [sideKey(e.side)]: clamp(x[sideKey(e.side)] - 1) } : x), { removeId: e.id });
  const addSet = (i: 0 | 1, d: number) =>
    commit((x) => {
      const sets = x.sets.map((p) => [...p] as [number, number]);
      sets[sets.length - 1][i] = clamp(sets[sets.length - 1][i] + d);
      return { ...x, sets };
    });
  const addPen = (i: 0 | 1, d: number) =>
    commit((x) => {
      const pens = [...(x.pens ?? [0, 0])] as [number, number];
      pens[i] = clamp(pens[i] + d);
      return { ...x, pens };
    });

  const live = s.status === "LIVE";
  const lastSet = s.sets[s.sets.length - 1];
  const setsWon = (i: 0 | 1, all: boolean) => (all ? s.sets : s.sets.slice(0, -1)).filter((p) => p[i] > p[1 - i]).length;
  const wo = s.walkover ? walkoverScore(type, rules.setsToWin, rules.walkoverScore) : null;
  const shown = wo ? (s.walkover === "HOME" ? wo : [wo[1], wo[0]]) : type === "SETS" ? [setsWon(0, s.status === "FINISHED"), setsWon(1, s.status === "FINISHED")] : [s.home, s.away];
  const nameOf = (side: "HOME" | "AWAY") => (side === "HOME" ? homeName : awayName);
  // Late arrival: the set about to start (still 0-0) is awarded to the opponent.
  const freshSet = lastSet[0] === 0 && lastSet[1] === 0;
  const penaliseLate = (late: "HOME" | "AWAY") =>
    commit((x) => {
      const i = x.sets.length - 1;
      const sets = x.sets.map((p) => [...p] as [number, number]);
      sets[i] = late === "HOME" ? [0, 1] : [1, 0];
      return { ...x, sets: [...sets, [0, 0]], forfeits: [...x.forfeits, i] };
    });
  const lastForfeit = s.sets.length - 2;
  const canUndoForfeit = freshSet && s.forfeits.includes(lastForfeit);
  const undoForfeit = () => commit((x) => ({ ...x, sets: [...x.sets.slice(0, -2), [0, 0]], forfeits: x.forfeits.filter((i) => i !== x.sets.length - 2) }));
  const walkover = (winner: "HOME" | "AWAY") => commit((x) => ({ ...x, status: "FINISHED", walkover: winner, period: null, pens: null }));
  const tied = goals && s.home === s.away;
  const clock = timed ? matchMinute(s.period, startedAt, rules, now) : null;
  const setDone = type === "SETS" && setFinished(lastSet, s.sets.length - 1, rules);
  const wonIfDone = [s.sets.filter((p) => p[0] > p[1]).length, s.sets.filter((p) => p[1] > p[0]).length];
  const matchDecided = type === "SETS" && rules.setsToWin > 0 && setDone && Math.max(...wonIfDone) >= rules.setsToWin;

  const sideControls = (side: "HOME" | "AWAY") => {
    const k = sideKey(side);
    const i = side === "HOME" ? 0 : 1;
    if (type === "SETS") {
      return (
        <>
          <button type="button" className={`btn btn-primary ${styles.big}`} onClick={() => addSet(i, 1)} aria-label={`เพิ่มแต้ม ${side === "HOME" ? homeName : awayName}`}>
            <Plus size={22} /> 1
          </button>
          <button type="button" className="btn btn-sm" onClick={() => addSet(i, -1)} disabled={lastSet[i] === 0}>
            <Minus size={14} /> 1
          </button>
        </>
      );
    }
    if (goals) {
      return (
        <>
          <button type="button" className={`btn btn-primary ${styles.big}`} onClick={() => goal(side, 1)}>
            <Plus size={20} /> ประตู
          </button>
          <button type="button" className="btn btn-sm" onClick={() => goal(side, -1)} disabled={s[k] === 0}>
            <Minus size={14} /> ยกเลิกประตูล่าสุด
          </button>
          <div className="row" style={{ gap: 6, justifyContent: "center" }}>
            <button type="button" className="btn btn-sm" onClick={() => card(side, "YELLOW_CARD")}>
              <EventIcon type="YELLOW_CARD" /> ใบเหลือง
            </button>
            <button type="button" className="btn btn-sm" onClick={() => card(side, "RED_CARD")}>
              <EventIcon type="RED_CARD" /> ใบแดง
            </button>
          </div>
        </>
      );
    }
    const steps = type === "POINTS" ? [1, 2, 3] : [1]; // HALF_POINTS are doubled: +1 means +½
    return (
      <>
        <div className="row" style={{ gap: 6, justifyContent: "center" }}>
          {steps.map((st) => (
            <button key={st} type="button" className={`btn btn-primary ${styles.big}`} onClick={() => commit((x) => ({ ...x, [k]: clamp(x[k] + st) }))}>
              <Plus size={20} /> {type === "HALF_POINTS" ? "½" : st}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-sm" onClick={() => commit((x) => ({ ...x, [k]: clamp(x[k] - 1) }))} disabled={s[k] === 0}>
          <Minus size={14} /> {type === "HALF_POINTS" ? "½" : 1}
        </button>
      </>
    );
  };

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className={styles.board}>
        <div className={styles.team}>{homeName}</div>
        <div className={styles.score} aria-live="polite">
          <span className="mono">
            {formatScore(type, shown[0])} – {formatScore(type, shown[1])}
          </span>
          {s.walkover ? <span className="badge badge-gold">ชนะบาย (W.O.)</span> : type === "SETS" && <span className="small muted">{setWord}ที่ชนะ</span>}
        </div>
        <div className={styles.team}>{awayName}</div>
      </div>

      <div className="row" style={{ justifyContent: "center", gap: 8 }}>
        <span className={`badge ${live ? "badge-gold" : s.status === "FINISHED" ? "badge-success" : ""}`}>{live ? "● กำลังแข่ง" : s.status === "FINISHED" ? "จบการแข่งขันแล้ว" : "รอแข่ง"}</span>
        {live && s.period && <span className="badge">{s.period}</span>}
        {clock && (
          <span className="badge badge-danger mono">
            <Timer size={12} /> {clock.label}
          </span>
        )}
        {pending > 0 && <span className="small muted">กำลังบันทึก...</span>}
      </div>
      <p className="small muted" style={{ textAlign: "center", margin: 0 }}>
        กติกา:{" "}
        {timed
          ? `${rules.periods} ช่วง × ${rules.periodMinutes} นาที${rules.breakMinutes ? ` พัก ${rules.breakMinutes} นาที` : ""}`
          : type === "SETS" && rules.setsToWin
            ? `ชนะ ${rules.setsToWin} ใน ${2 * rules.setsToWin - 1}${rules.pointsPerSet ? ` · ${setWord}ละ ${rules.pointsPerSet} แต้ม${rules.decidingSetPoints !== rules.pointsPerSet ? ` (${setWord}ตัดสิน ${rules.decidingSetPoints})` : ""}` : ""}`
            : `ประมาณ ${matchDuration(type, rules)} นาที`}
      </p>

      {(s.status === "SCHEDULED" || live) && (
        <details className="card card-pad" style={{ background: "var(--c-surface-2)" }}>
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>
            <UserX size={15} /> ชนะบาย (W.O.) — คู่แข่งขันไม่มาแข่งขัน
          </summary>
          {confirmWalkover ? (
            <div className="row" style={{ gap: 8, justifyContent: "center", marginTop: 10 }}>
              <span>
                ยืนยัน <strong>{nameOf(confirmWalkover)}</strong> ชนะบาย ({nameOf(confirmWalkover === "HOME" ? "AWAY" : "HOME")} ไม่มาแข่งขัน)? ผลจะเป็นผลอย่างเป็นทางการทันที
              </span>
              <button type="button" className="btn btn-success" onClick={() => walkover(confirmWalkover)}>ยืนยัน</button>
              <button type="button" className="btn" onClick={() => setConfirmWalkover(null)}>ยกเลิก</button>
            </div>
          ) : (
            <div className="row" style={{ gap: 8, justifyContent: "center", marginTop: 10 }}>
              {(["HOME", "AWAY"] as const).map((side) => (
                <button key={side} type="button" className="btn" onClick={() => setConfirmWalkover(side)}>
                  {nameOf(side)} ชนะบาย
                </button>
              ))}
            </div>
          )}
          <p className="small muted" style={{ margin: "8px 0 0" }}>
            บันทึกผล {formatScore(type, walkoverScore(type, rules.setsToWin, rules.walkoverScore)[0])}–{formatScore(type, walkoverScore(type, rules.setsToWin, rules.walkoverScore)[1])} ให้ฝ่ายที่มาแข่งขัน
          </p>
        </details>
      )}

      {s.status === "SCHEDULED" && (
        <button type="button" className={`btn btn-success ${styles.big}`} onClick={() => commit((x) => ({ ...x, status: "LIVE", period: timed ? playingPeriods(rules)[0] : x.period }))}>
          <Play size={20} /> เริ่มการแข่งขัน
        </button>
      )}

      {live && (
        <>
          {type === "SETS" && (
            <div className="stack" style={{ gap: 8, alignItems: "center" }}>
              <div className="chip-list" style={{ justifyContent: "center" }}>
                {s.sets.map(([h, a], i) => (
                  <span key={i} className={`chip mono ${i === s.sets.length - 1 ? styles.current : ""}`}>
                    {setWord} {i + 1}: {setText(s, i, [h, a])}
                  </span>
                ))}
              </div>
              <strong>
                {setWord}ที่ {s.sets.length}: <span className="mono">{lastSet[0]} – {lastSet[1]}</span>
              </strong>
              {rules.lateMinutes > 0 && <div className="row" style={{ gap: 6, justifyContent: "center" }} role="group" aria-label={`ปรับแพ้ ${setWord} กรณีมาสาย`}>
                {(["HOME", "AWAY"] as const).map((side) => (
                  <button key={side} type="button" className="btn btn-sm" disabled={!freshSet || matchDecided} onClick={() => penaliseLate(side)} title={freshSet ? "" : `ใช้ได้ก่อนเริ่ม${setWord}ใหม่ (แต้ม 0-0)`}>
                    <Clock size={13} /> {nameOf(side)} มาสายเกิน {rules.lateMinutes} นาที → ปรับแพ้ 1 {setWord}
                  </button>
                ))}
                {canUndoForfeit && <button type="button" className="btn btn-sm btn-ghost" onClick={undoForfeit}>ยกเลิกการปรับแพ้ล่าสุด</button>}
              </div>}
            </div>
          )}

          {goals && (
            <label className="row" style={{ gap: 8, justifyContent: "center" }}>
              <span className="small muted">ชื่อผู้เล่น (ถ้ามี) สำหรับประตู/ใบเหลือง/ใบแดงถัดไป</span>
              <input className="input" style={{ maxWidth: 220 }} value={player} maxLength={100} onChange={(e) => setPlayer(e.target.value)} placeholder="เช่น #10 สมชาย" />
            </label>
          )}

          <div className={styles.controls}>
            <div className="stack" style={{ gap: 8, alignItems: "center" }}>{sideControls("HOME")}</div>
            <div className="stack" style={{ gap: 8, alignItems: "center" }}>{sideControls("AWAY")}</div>
          </div>

          {type === "HALF_POINTS" && (
            <div className="row" style={{ gap: 8, justifyContent: "center" }}>
              <button type="button" className="btn" onClick={() => commit((x) => ({ ...x, home: 2, away: 0 }))}>{homeName} ชนะ</button>
              <button type="button" className="btn" onClick={() => commit((x) => ({ ...x, home: 1, away: 1 }))}>เสมอ</button>
              <button type="button" className="btn" onClick={() => commit((x) => ({ ...x, home: 0, away: 2 }))}>{awayName} ชนะ</button>
            </div>
          )}

          {type === "SETS" &&
            (matchDecided ? (
              <span className="badge badge-success" style={{ alignSelf: "center" }}>ครบ {rules.setsToWin} {setWord}แล้ว — กด “จบการแข่งขัน” เพื่อยืนยันผล</span>
            ) : (
              <div className="row" style={{ gap: 8, justifyContent: "center" }}>
                <button type="button" className={`btn ${setDone ? "btn-primary" : ""}`} disabled={lastSet[0] === lastSet[1]} onClick={() => commit((x) => ({ ...x, sets: [...x.sets, [0, 0]] }))}>
                  จบ{setWord}ที่ {s.sets.length} → เริ่ม{setWord}ใหม่{setDone ? ` (ถึงแต้มจบ${setWord})` : ""}
                </button>
                {s.sets.length > 1 && lastSet[0] === 0 && lastSet[1] === 0 && (
                  <button type="button" className="btn btn-sm" onClick={() => commit((x) => ({ ...x, sets: x.sets.slice(0, -1) }))}>ยกเลิก{setWord}ล่าสุด</button>
                )}
              </div>
            ))}

          {timed && (
            <div className="chip-list" style={{ justifyContent: "center" }} role="group" aria-label="ช่วงการแข่งขัน">
              {periodOptions(type, rules).map((p) => (
                <button key={p} type="button" className={`btn btn-sm ${s.period === p ? "btn-primary" : ""}`} onClick={() => commit((x) => ({ ...x, period: p, pens: p === PENALTIES ? (x.pens ?? [0, 0]) : x.pens }))}>
                  {p}
                </button>
              ))}
            </div>
          )}

          {goals && (tied || s.pens) && (
            <div className="card card-pad stack" style={{ gap: 8, alignItems: "center", background: "var(--c-surface-2)" }}>
              {s.pens ? (
                <>
                  <strong>ดวลจุดโทษ <span className="mono">{s.pens[0]} – {s.pens[1]}</span></strong>
                  <div className="row" style={{ gap: 8 }}>
                    <button type="button" className="btn btn-sm" onClick={() => addPen(0, 1)}><Plus size={14} /> {homeName}</button>
                    <button type="button" className="btn btn-sm" onClick={() => addPen(0, -1)}><Minus size={14} /></button>
                    <button type="button" className="btn btn-sm" onClick={() => addPen(1, 1)}><Plus size={14} /> {awayName}</button>
                    <button type="button" className="btn btn-sm" onClick={() => addPen(1, -1)}><Minus size={14} /></button>
                  </div>
                  <button type="button" className="btn btn-sm" onClick={() => commit((x) => ({ ...x, pens: null }))}>ไม่ใช้ดวลจุดโทษ</button>
                </>
              ) : (
                knockout && <button type="button" className="btn btn-sm" onClick={() => commit((x) => ({ ...x, pens: [0, 0], period: PENALTIES }))}>บันทึกดวลจุดโทษ</button>
              )}
            </div>
          )}

          {confirmFinish ? (
            <div className="row" style={{ gap: 8, justifyContent: "center" }}>
              <span>ยืนยันจบการแข่งขันด้วยผลนี้? หลังยืนยันแล้วผลจะเป็นผลอย่างเป็นทางการ</span>
              <button
                type="button"
                className="btn btn-success"
                onClick={() =>
                  commit((x) => ({
                    ...x,
                    status: "FINISHED",
                    // an untouched 0-0 set in progress is not part of the result
                    sets: x.sets.length > 1 && x.sets[x.sets.length - 1].every((v) => v === 0) ? x.sets.slice(0, -1) : x.sets,
                  }))
                }
              >
                ยืนยัน
              </button>
              <button type="button" className="btn" onClick={() => setConfirmFinish(false)}>ยกเลิก</button>
            </div>
          ) : (
            <button type="button" className={`btn btn-danger ${styles.big}`} onClick={() => setConfirmFinish(true)}>
              <Flag size={18} /> จบการแข่งขัน
            </button>
          )}
        </>
      )}

      {goals && events.length > 0 && (
        <div className="card card-pad stack" style={{ gap: 6 }}>
          <strong>เหตุการณ์ในเกม</strong>
          {events.map((e) => (
            <div key={e.id} className="row-between" style={{ flexDirection: e.side === "AWAY" ? "row-reverse" : "row" }}>
              <span className="row" style={{ gap: 6, flexDirection: e.side === "AWAY" ? "row-reverse" : "row" }}>
                <span className="mono muted" style={{ minWidth: 36, textAlign: "center" }}>{e.minute !== null ? `${e.minute}'` : "-"}</span>
                <EventIcon type={e.type} />
                <span>{e.player ?? (e.side === "HOME" ? homeName : awayName)}</span>
              </span>
              {live && (
                <button type="button" className="btn btn-sm" onClick={() => removeEvent(e)} aria-label="ลบเหตุการณ์">
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {s.status === "FINISHED" && s.walkover && (
        <p style={{ textAlign: "center", margin: 0 }}>
          <strong>{nameOf(s.walkover)}</strong> ชนะบาย — {nameOf(s.walkover === "HOME" ? "AWAY" : "HOME")} ไม่มาแข่งขัน
        </p>
      )}
      {s.status === "FINISHED" && !canReopen && <p className="small muted" style={{ textAlign: "center" }}>ผลนี้ยืนยันแล้ว หากต้องแก้ไขผล กรุณาแจ้งผู้ดูแลระบบ</p>}
      {s.status === "FINISHED" && canReopen && (
        <button type="button" className="btn" onClick={() => commit((x) => ({ ...x, status: "LIVE", walkover: null }))}>
          <RotateCcw size={16} /> แก้ไขผลอย่างเป็นทางการ (ผู้ดูแลระบบ)
        </button>
      )}
    </div>
  );
}
