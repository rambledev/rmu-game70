import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, LockOpen, RotateCcw, Save, Shuffle, Star } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { uuidSchema } from "@/lib/validations/common";
import { getDrawState } from "@/services/admin/competition.service";
import { confirmCompetitionAction, saveSeedsAction, drawAllAction, drawNextAction, resetDrawAction, unconfirmCompetitionAction } from "@/features/competition/actions";
import { formatThaiDate } from "@/lib/labels";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { DrawWheel } from "@/features/competition/DrawWheel";
import { ActionForm } from "@/components/forms/ActionForm";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "จับสลาก" };

export default async function DrawPage({ params }: { params: Promise<{ eventId: string }> }) {
  await requireAdmin();
  const { eventId } = await params;
  if (!uuidSchema.safeParse(eventId).success) notFound();
  const state = await getDrawState(eventId);
  if (!state) notFound();

  const { event, stages, remaining, open, seedIds, nextSeed, openSeedPositions, maxSeeds, canEditSeeds } = state;
  const seedSet = new Set(seedIds);
  const title = `${event.sport.nameTh} · ${event.nameTh}`;
  // Same order as the server's draw: position 1 of each group, then position 2 …
  const nextSlot =
    stages
      .flatMap((s, si) => s.participants.filter((p) => !p.entryId).map((p) => ({ code: p.code, seed: p.seed, si })))
      .sort((x, y) => x.seed - y.seed || x.si - y.si)[0]?.code ?? null;
  const drawnTotal = stages.reduce((n, s) => n + s.participants.filter((p) => p.entryId).length, 0);
  const confirmedAt = event.competition?.confirmedAt ?? null;

  return (
    <>
      <PageHeader
        homeHref="/backend/admin"
        title={`จับสลาก — ${title}`}
        description="หมุนวงล้อทีละครั้ง ระบบสุ่มทีมให้ตำแหน่งที่กำลังจับ และบันทึกผลทันที"
        breadcrumbs={[{ label: "จัดตารางการแข่งขัน", href: "/backend/admin/competitions" }, { label: title, href: `/backend/admin/competitions/${eventId}` }, { label: "จับสลาก" }]}
        actions={
          <Link href={`/backend/admin/competitions/${eventId}`} className="btn">
            <ArrowLeft size={16} /> กลับไปที่ตาราง
          </Link>
        }
      />
      {stages.length === 0 ? (
        <section className="card">
          <EmptyState title="ยังไม่มีตำแหน่งให้จับสลาก" description="สร้างตารางการแข่งขันก่อน (ยกเว้นแบบทีมจัดกำหนดเอง ซึ่งไม่ต้องจับสลาก)" />
        </section>
      ) : (
        <div className="stack" style={{ gap: 20 }}>
          <section className="card card-pad row-between" style={{ background: confirmedAt ? "var(--c-success-bg)" : undefined }}>
            {confirmedAt ? (
              <>
                <span className="row" style={{ gap: 8, color: "var(--c-success)", fontWeight: 700 }}>
                  <CheckCircle2 size={20} /> บันทึกการจับสลากแล้ว เมื่อ {formatThaiDate(confirmedAt, true)} — แสดงในเมนู “ตารางแข่งขัน”
                </span>
                <ActionForm action={unconfirmCompetitionAction.bind(null, eventId)}>
                  <ConfirmButton className="btn btn-sm" tone="primary" title="ยกเลิกการบันทึก" message="โปรแกรมการแข่งขันนี้จะถูกนำออกจากเมนู “ตารางแข่งขัน” และกลับมาแก้ไข/จับสลากใหม่ได้ ต้องการดำเนินการใช่หรือไม่?" confirmText="ยกเลิกการบันทึก">
                    <LockOpen size={14} /> ยกเลิกการบันทึก
                  </ConfirmButton>
                </ActionForm>
              </>
            ) : (
              <>
                <span className="small muted">{open > 0 ? `จับสลากให้ครบทุกตำแหน่งก่อน (เหลือ ${open} ตำแหน่ง) จึงจะบันทึกได้` : "จับสลากครบแล้ว — กดบันทึกเพื่อยืนยันโปรแกรมการแข่งขัน"}</span>
                <ActionForm action={confirmCompetitionAction.bind(null, eventId)}>
                  <SubmitButton className="btn btn-success" pendingText="กำลังบันทึก..." disabled={open > 0}>
                    <Save size={16} /> บันทึกการจับสลาก
                  </SubmitButton>
                </ActionForm>
              </>
            )}
          </section>

          {maxSeeds > 0 && (
            <section className="card">
              <div className="card-header">
                <h2>
                  <Star size={18} /> ทีมวาง (แชมป์เก่า)
                </h2>
                <span className="small muted">เลือกได้ไม่เกิน {maxSeeds} ทีม</span>
              </div>
              <div className="card-body stack" style={{ gap: 12 }}>
                <p className="small muted">
                  ทีมวางจะถูกจับก่อน โดยวงล้อสุ่ม <strong>ตำแหน่ง</strong> ให้ทีมวางแต่ละทีม{" "}
                  {event.competition?.format === "GROUP_KNOCKOUT" ? "(ตำแหน่งที่ 1 ของแต่ละสาย จึงไม่อยู่สายเดียวกัน)" : "(ตำแหน่งวางในสายแพ้คัดออก จึงไม่พบกันเองก่อนรอบลึก)"} จากนั้นจึงสุ่มทีมที่เหลือลงตำแหน่งตามปกติ
                </p>
                {canEditSeeds ? (
                  <ActionForm action={saveSeedsAction.bind(null, eventId)} className="stack">
                    <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 8 }}>
                      {event.entries.map((e) => (
                        <label key={e.id} className="checkbox" style={{ padding: "8px 10px", borderRadius: 10, background: "var(--c-surface-2)" }}>
                          <input type="checkbox" name="seedIds" value={e.id} defaultChecked={seedSet.has(e.id)} />
                          <span>
                            <strong>{e.university.shortName}</strong> <span className="cell-sub">{e.university.nameTh}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                    <div className="form-actions">
                      <SubmitButton className="btn btn-sm btn-primary">
                        <Star size={14} /> บันทึกทีมวาง
                      </SubmitButton>
                    </div>
                  </ActionForm>
                ) : null}
                {canEditSeeds && seedIds.length > 0 && (
                  // Separate form: submitting no seedIds clears every seed.
                  <ActionForm action={saveSeedsAction.bind(null, eventId)} className="form-actions">
                    <ConfirmButton className="btn btn-sm btn-danger" title="รีเซ็ตทีมวาง" message={`ยกเลิกทีมวางทั้งหมด ${seedIds.length} ทีม ทุกทีมจะถูกสุ่มลงตำแหน่งตามปกติ ต้องการดำเนินการใช่หรือไม่?`} confirmText="รีเซ็ตทีมวาง">
                      <RotateCcw size={14} /> รีเซ็ตทีมวาง
                    </ConfirmButton>
                  </ActionForm>
                )}
                {canEditSeeds ? null : seedIds.length > 0 ? (
                  <div className="chip-list">
                    {seedIds.map((id) => {
                      const e = event.entries.find((x) => x.id === id);
                      return (
                        <span key={id} className="chip">
                          ★ {e?.university.shortName ?? "-"}
                        </span>
                      );
                    })}
                    <span className="small muted">(เปลี่ยนทีมวางได้เมื่อยังไม่เริ่มจับสลาก — ล้างผลจับสลากก่อน)</span>
                  </div>
                ) : (
                  <span className="small muted">ไม่มีทีมวาง</span>
                )}
              </div>
            </section>
          )}

          <section className="card card-pad">
            {/* Seed phase: the wheel holds free seed positions; afterwards it holds the remaining teams. */}
            <DrawWheel
              items={nextSeed ? openSeedPositions.map((code) => ({ id: code, name: code })) : remaining.map((e) => ({ id: e.id, name: e.university.shortName }))}
              current={open === 0 || confirmedAt ? null : nextSeed ? { mode: "seed", label: nextSeed.university.shortName } : nextSlot ? { mode: "team", label: nextSlot } : null}
              drawNext={drawNextAction.bind(null, eventId)}
            />
          </section>

          <section className="card">
            <div className="card-header">
              <h2>
                ผลการจับสลาก ({drawnTotal}/{drawnTotal + open})
              </h2>
              <div className="row" style={{ gap: 8 }}>
                {open > 0 && !confirmedAt && (
                  <ActionForm action={drawAllAction.bind(null, eventId)}>
                    <ConfirmButton className="btn btn-sm" tone="primary" title="สุ่มตำแหน่งที่เหลือทั้งหมด" message={`ระบบจะสุ่มทีมลงอีก ${open} ตำแหน่งทันที โดยไม่หมุนวงล้อ`} confirmText="สุ่มทั้งหมด">
                      <Shuffle size={14} /> สุ่มที่เหลือทั้งหมด
                    </ConfirmButton>
                  </ActionForm>
                )}
                {drawnTotal > 0 && !confirmedAt && (
                  <ActionForm action={resetDrawAction.bind(null, eventId)}>
                    <ConfirmButton className="btn btn-sm btn-danger" title="ล้างผลจับสลาก" message="ทุกตำแหน่งจะกลับเป็นว่าง และต้องจับสลากใหม่ทั้งหมด ต้องการดำเนินการใช่หรือไม่?" confirmText="ล้างผล">
                      <RotateCcw size={14} /> ล้างผลจับสลาก
                    </ConfirmButton>
                  </ActionForm>
                )}
              </div>
            </div>
            <div className="card-body">
              <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}>
                {stages.map((s) => (
                  <div key={s.id} style={{ border: "1px solid var(--c-border)", borderRadius: 12, overflow: "hidden" }}>
                    <div style={{ background: "var(--c-primary-50)", padding: "8px 12px", fontWeight: 700, color: "var(--c-primary-800)" }}>{s.name}</div>
                    <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                      {s.participants.map((p) => {
                        const isNext = open > 0 && !confirmedAt && (nextSeed ? openSeedPositions.includes(p.code) : p.code === nextSlot);
                        return (
                          <li
                            key={p.id}
                            className="row"
                            style={{
                              gap: 10,
                              padding: "8px 12px",
                              borderTop: "1px solid var(--c-border)",
                              background: isNext ? "var(--c-primary-100)" : undefined,
                              flexWrap: "nowrap",
                            }}
                          >
                            <span className="badge badge-primary mono" style={{ minWidth: 40, justifyContent: "center" }}>
                              {p.code}
                            </span>
                            {p.entry ? (
                              <span title={p.entry.university.nameTh}>
                                <strong>{p.entry.university.shortName}</strong>
                                {seedSet.has(p.entry.id) && (
                                  <span className="badge badge-gold" style={{ marginLeft: 6 }}>
                                    ★ ทีมวาง
                                  </span>
                                )}
                              </span>
                            ) : (
                              <span className="small muted">{isNext ? (nextSeed ? "ตำแหน่งทีมวาง" : "กำลังจับ...") : "รอจับสลาก"}</span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
