"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import type { ActionResult } from "@/lib/action-result";
import type { NoteView } from "@/services/short-note.service";
import { createNoteAction, deleteNoteAction, listNotesAction, updateNoteAction } from "./actions";
import styles from "./ShortNote.module.css";

const POS_KEY = "tg-shortnote-pos";
const BTN = 56;
const PANEL_W = 340;
const PANEL_H = 440;
const SAVE_DELAY = 800;

type Pos = { x: number; y: number };
type SaveState = "idle" | "saving" | "saved" | "error";

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, Math.max(min, max)));
const clampPos = (p: Pos): Pos => ({ x: clamp(p.x, 8, window.innerWidth - BTN - 8), y: clamp(p.y, 8, window.innerHeight - BTN - 8) });
const titleOf = (n: NoteView) => n.content.trim().split("\n")[0].slice(0, 40) || "โน้ตว่าง";

function devLog(label: string, data: unknown) {
  if (process.env.NODE_ENV === "development") {
    console.group(`[DEV] ShortNote ${label}`);
    console.log("Response:", data);
    console.groupEnd();
  }
}

export function ShortNote() {
  const toast = useToast();
  const [pos, setPos] = useState<Pos | null>(null);
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState<NoteView[] | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const drag = useRef<{ dx: number; dy: number; sx: number; sy: number; moved: boolean } | null>(null);
  const justDragged = useRef(false);
  const pending = useRef<{ id: string; content: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Restore the saved icon position (client only, so SSR markup stays stable).
  useEffect(() => {
    let saved: Pos | null = null;
    try {
      saved = JSON.parse(localStorage.getItem(POS_KEY) ?? "null");
    } catch {}
    const place = (p: Pos | null) => setPos(clampPos(p ?? { x: window.innerWidth - BTN - 24, y: window.innerHeight - BTN - 24 }));
    place(saved);
    const onResize = () => setPos((p) => (p ? clampPos(p) : p));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const report = useCallback(
    <T,>(label: string, res: ActionResult<T>): T | undefined => {
      devLog(label, res);
      if (!res.ok) {
        toast.show(res.message, "error");
        return undefined;
      }
      return res.data;
    },
    [toast],
  );

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const job = pending.current;
    if (!job) return;
    pending.current = null;
    console.log("[ShortNote][flush] START", { id: job.id, length: job.content.length });
    setSaveState("saving");
    const res = await updateNoteAction(job.id, job.content);
    devLog("update", res);
    if (res.ok && res.data) {
      const saved = res.data;
      setNotes((list) => [saved, ...(list ?? []).filter((n) => n.id !== saved.id)]);
      setSaveState("saved");
    } else {
      // Keep the unsaved text queued so the next edit or close retries it.
      pending.current ??= job;
      setSaveState("error");
      toast.show(res.message, "error");
    }
    console.log("[ShortNote][flush] END", { ok: res.ok });
  }, [toast]);

  // Save on tab close/navigation as a last resort.
  useEffect(() => {
    const onHide = () => void flush();
    window.addEventListener("pagehide", onHide);
    return () => window.removeEventListener("pagehide", onHide);
  }, [flush]);

  const select = useCallback(
    async (note: NoteView | undefined) => {
      await flush();
      setActiveId(note?.id ?? null);
      setDraft(note?.content ?? "");
      setSaveState("idle");
    },
    [flush],
  );

  async function openPanel() {
    console.log("[ShortNote][openPanel] START");
    setOpen(true);
    const list = report("list", await listNotesAction());
    if (list) {
      setNotes(list);
      if (!activeId || !list.some((n) => n.id === activeId)) await select(list[0]);
    }
    console.log("[ShortNote][openPanel] END", { count: list?.length });
  }

  async function closePanel() {
    await flush();
    setOpen(false);
  }

  async function addNote() {
    await flush();
    const note = report("create", await createNoteAction());
    if (note) {
      setNotes((list) => [note, ...(list ?? [])]);
      await select(note);
    }
  }

  async function removeNote() {
    if (!activeId || !window.confirm("ลบโน้ตนี้ใช่หรือไม่?")) return;
    if (pending.current?.id === activeId) pending.current = null;
    if (timer.current) clearTimeout(timer.current);
    const res = await deleteNoteAction(activeId);
    report("delete", res);
    if (!res.ok) return;
    const rest = (notes ?? []).filter((n) => n.id !== activeId);
    setNotes(rest);
    await select(rest[0]);
    toast.show(res.message, "success");
  }

  function onType(value: string) {
    if (!activeId) return;
    setDraft(value);
    setSaveState("saving");
    pending.current = { id: activeId, content: value };
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), SAVE_DELAY);
  }

  // Pointer drag: a move beyond 4px is a drag, otherwise the click toggles the note.
  function onPointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    if (!pos) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y, sx: e.clientX, sy: e.clientY, moved: false };
  }
  function onPointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 4) return;
    d.moved = true;
    setPos(clampPos({ x: e.clientX - d.dx, y: e.clientY - d.dy }));
  }
  function onPointerUp() {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    justDragged.current = true;
    setPos((p) => {
      if (p) {
        try {
          localStorage.setItem(POS_KEY, JSON.stringify(p));
        } catch {}
      }
      return p;
    });
  }
  function onClick() {
    if (justDragged.current) {
      justDragged.current = false;
      return;
    }
    void (open ? closePanel() : openPanel());
  }
  // Keyboard users can move the icon with Alt + arrow keys.
  function onKeyDown(e: React.KeyboardEvent) {
    if (!e.altKey || !pos) return;
    const step = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = clampPos({ x: pos.x + step[0], y: pos.y + step[1] });
    setPos(next);
    try {
      localStorage.setItem(POS_KEY, JSON.stringify(next));
    } catch {}
  }

  if (!pos) return null;

  // Open the paper on the side of the icon that has room, kept inside the viewport.
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const panelLeft = clamp(pos.x + BTN / 2 > vw / 2 ? pos.x + BTN - PANEL_W : pos.x, 8, vw - PANEL_W - 8);
  const panelTop = clamp(pos.y + BTN / 2 > vh / 2 ? pos.y - PANEL_H - 12 : pos.y + BTN + 12, 8, vh - PANEL_H - 8);
  const active = notes?.find((n) => n.id === activeId);

  return (
    <>
      <button
        type="button"
        className={`${styles.fab} ${open ? styles.fabOpen : ""}`}
        style={{ left: pos.x, top: pos.y }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClick={onClick}
        onKeyDown={onKeyDown}
        aria-label={open ? "ปิดโน้ตไอเดีย" : "เปิดโน้ตไอเดีย (ลากเพื่อย้ายตำแหน่ง, Alt + ลูกศรเพื่อย้ายด้วยคีย์บอร์ด)"}
        aria-expanded={open}
        title="โน้ตไอเดีย — ลากเพื่อย้าย"
      >
        <Pencil size={24} />
      </button>

      {open && (
        <section
          className={styles.paper}
          style={{ left: panelLeft, top: panelTop }}
          role="dialog"
          aria-label="โน้ตไอเดีย"
          onKeyDown={(e) => e.key === "Escape" && void closePanel()}
        >
          <header className={styles.head}>
            <strong>โน้ตไอเดีย</strong>
            <span className={styles.status} aria-live="polite">
              {saveState === "saving" ? "กำลังบันทึก…" : saveState === "saved" ? "บันทึกแล้ว" : saveState === "error" ? "ยังไม่ได้บันทึก" : ""}
            </span>
            <button type="button" className={styles.iconBtn} onClick={addNote} title="เขียนโน้ตใหม่" aria-label="เขียนโน้ตใหม่">
              <Plus size={18} />
            </button>
            {active && (
              <button type="button" className={styles.iconBtn} onClick={removeNote} title="ลบโน้ตนี้" aria-label="ลบโน้ตนี้">
                <Trash2 size={17} />
              </button>
            )}
            <button type="button" className={styles.iconBtn} onClick={closePanel} title="ปิด" aria-label="ปิดโน้ต">
              <X size={18} />
            </button>
          </header>

          {notes === null ? (
            <p className={styles.empty}>กำลังโหลด…</p>
          ) : active ? (
            <textarea
              className={styles.lines}
              value={draft}
              onChange={(e) => onType(e.target.value)}
              onBlur={() => void flush()}
              maxLength={5000}
              placeholder="จดไอเดียไว้ตรงนี้…"
              aria-label="ข้อความโน้ต"
              autoFocus
            />
          ) : (
            <div className={styles.empty}>
              <p>ยังไม่มีโน้ต</p>
              <button type="button" className="btn btn-primary" onClick={addNote}>
                <Plus size={16} /> เขียนโน้ตใหม่
              </button>
            </div>
          )}

          {notes && notes.length > 1 && (
            <nav className={styles.tabs} aria-label="รายการโน้ต">
              {notes.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  className={`${styles.tab} ${n.id === activeId ? styles.tabActive : ""}`}
                  onClick={() => void select(n)}
                  aria-current={n.id === activeId}
                  title={titleOf(n)}
                >
                  {n.id === activeId ? titleOf({ ...n, content: draft }) : titleOf(n)}
                </button>
              ))}
            </nav>
          )}
        </section>
      )}
    </>
  );
}
