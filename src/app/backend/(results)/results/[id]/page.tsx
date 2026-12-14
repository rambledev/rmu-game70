import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, Archive, ArrowLeft, CheckCircle2, ExternalLink, EyeOff, Globe, RefreshCw, RotateCcw, Save, Send, Star, Trash2, Undo2 } from "lucide-react";
import { requireResultStaff } from "@/lib/auth";
import { uuidSchema } from "@/lib/validations/common";
import { formatThaiDate, MATCH_RESULT_STATUS_BADGE, MATCH_RESULT_STATUS_LABEL } from "@/lib/labels";
import { PHOTO_VARIANTS, type GraphicSize, type PhotoVariant } from "@/lib/competition/result-snapshot";
import { canApproveResults, getMatchResult } from "@/services/match-result.service";
import {
  approveResultAction, archiveResultAction, deletePhotoAction, publishResultAction, refreshScoreAction, requestRevisionAction, restoreResultAction,
  saveGraphicAction, saveResultTextAction, setPrimaryPhotoAction, submitResultAction, unpublishResultAction, uploadResultPhotoAction,
} from "@/features/match-result/actions";
import { ActionButton } from "@/features/match-result/ActionButton";
import { PhotoUploader } from "@/features/match-result/PhotoUploader";
import { ResultGraphicStudio } from "@/features/match-result/ResultGraphicStudio";
import { ResultScore } from "@/features/match-result/ResultScore";
import { ActionForm } from "@/components/forms/ActionForm";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "Match Result" };

const media = (id: string) => `/api/results/media/${id}`;
const ACTION_LABEL: Record<string, string> = {
  MATCH_RESULT_CREATED: "สร้าง Match Result", MATCH_RESULT_TEXT_UPDATED: "แก้ไขข้อความ", MATCH_RESULT_PHOTO_ADDED: "เพิ่มภาพ", MATCH_RESULT_PHOTO_PRIMARY: "เปลี่ยนภาพหลัก",
  MATCH_RESULT_PHOTO_DELETED: "ลบภาพ", MATCH_RESULT_GRAPHIC_GENERATED: "สร้างภาพ Match Result", MATCH_RESULT_SCORE_REFRESHED: "ดึงคะแนนล่าสุด", MATCH_RESULT_SUBMITTED: "ส่งตรวจสอบ",
  MATCH_RESULT_APPROVED: "อนุมัติ", MATCH_RESULT_REVISION_REQUESTED: "ส่งกลับแก้ไข", MATCH_RESULT_PUBLISHED: "เผยแพร่", MATCH_RESULT_UNPUBLISHED: "ยกเลิกเผยแพร่",
  MATCH_RESULT_ARCHIVED: "เก็บเข้าคลัง", MATCH_RESULT_RESTORED: "นำกลับเป็นฉบับร่าง", MATCH_RESULT_SCORE_CHANGED: "ผลการแข่งขันอย่างเป็นทางการถูกแก้ไข",
};

export default async function MatchResultPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireResultStaff();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const r = await getMatchResult(id);
  if (!r) notFound();
  const s = r.snapshot;
  const editable = r.status === "DRAFT" || r.status === "REVISION_REQUIRED";
  const approver = canApproveResults(user);
  const photos = r.media.filter((m) => m.kind === "PHOTO");
  const primary = photos.find((p) => p.isPrimary) ?? null;
  const graphics = Object.fromEntries(r.media.filter((m) => m.kind === "GRAPHIC").map((g) => [g.variant, media(g.id)])) as Partial<Record<GraphicSize, string>>;
  const title = `${s.sport} · ${s.event}`;

  return (
    <>
      <PageHeader
        homeHref="/backend/results"
        title={`Match Result — ${title}`}
        description={[s.stage, s.round, s.matchNo ? `คู่ที่ ${s.matchNo}` : null].filter(Boolean).join(" · ")}
        breadcrumbs={[{ label: "Match Result", href: "/backend/results" }, { label: title }]}
        actions={<Link href="/backend/results" className="btn"><ArrowLeft size={16} /> กลับ</Link>}
      />

      <section className="card card-pad row-between" style={{ marginBottom: 16, gap: 12 }}>
        <div className="row" style={{ gap: 8 }}>
          <span className={`badge ${MATCH_RESULT_STATUS_BADGE[r.status]}`} style={{ fontSize: "0.95rem" }}>{MATCH_RESULT_STATUS_LABEL[r.status]}</span>
          <span className="small muted">สร้างโดย {r.createdBy?.displayName ?? "-"} · {formatThaiDate(r.createdAt, true)}</span>
          {r.approvedBy && <span className="small muted">· อนุมัติโดย {r.approvedBy.displayName} {formatThaiDate(r.approvedAt, true)}</span>}
          {r.publishedAt && <span className="small muted">· เผยแพร่ {formatThaiDate(r.publishedAt, true)}</span>}
        </div>
        <div className="row" style={{ gap: 8 }}>
          {editable && <ActionButton action={submitResultAction.bind(null, id)} className="btn btn-primary" confirm="ส่งให้ผู้ดูแลตรวจสอบ?"><Send size={16} /> ส่งตรวจสอบ</ActionButton>}
          {approver && r.status === "SUBMITTED" && <ActionButton action={approveResultAction.bind(null, id)} className="btn btn-success" confirm="อนุมัติ Match Result นี้?"><CheckCircle2 size={16} /> อนุมัติ</ActionButton>}
          {approver && r.status === "APPROVED" && <ActionButton action={publishResultAction.bind(null, id)} className="btn btn-success" confirm="เผยแพร่บนเว็บไซต์สาธารณะ?"><Globe size={16} /> เผยแพร่</ActionButton>}
          {approver && r.status === "PUBLISHED" && (
            <>
              <Link href={`/backend/live/results/${id}`} className="btn" target="_blank"><ExternalLink size={16} /> ดูหน้าสาธารณะ</Link>
              <ActionButton action={unpublishResultAction.bind(null, id)} className="btn" confirm="ยกเลิกการเผยแพร่?"><EyeOff size={16} /> ยกเลิกเผยแพร่</ActionButton>
            </>
          )}
          {approver && r.status !== "ARCHIVED" && <ActionButton action={archiveResultAction.bind(null, id)} className="btn btn-sm" confirm="เก็บเข้าคลัง (นำออกจากเว็บไซต์)?"><Archive size={14} /> เก็บเข้าคลัง</ActionButton>}
          {approver && r.status === "ARCHIVED" && <ActionButton action={restoreResultAction.bind(null, id)} className="btn btn-sm"><Undo2 size={14} /> นำกลับเป็นฉบับร่าง</ActionButton>}
        </div>
      </section>

      {r.scoreChanged && (
        <section className="card card-pad row-between" style={{ marginBottom: 16, background: "var(--c-danger-bg)", gap: 12 }}>
          <span className="row" style={{ gap: 8, color: "var(--c-danger)", fontWeight: 700 }}>
            <AlertTriangle size={18} /> ผลการแข่งขันอย่างเป็นทางการถูกแก้ไขหลังสร้าง Match Result — ต้องดึงคะแนนล่าสุดและสร้างภาพใหม่ก่อนเผยแพร่
          </span>
          {editable && (r.officialStatus === "FINISHED" ? <ActionButton action={refreshScoreAction.bind(null, id)} className="btn btn-sm btn-primary"><RefreshCw size={14} /> ดึงคะแนนล่าสุด</ActionButton> : <span className="small muted">รอเจ้าหน้าที่ยืนยันจบการแข่งขันอีกครั้ง</span>)}
        </section>
      )}
      {r.reviewNote && r.status === "REVISION_REQUIRED" && (
        <section className="card card-pad" style={{ marginBottom: 16, background: "var(--c-warning-bg, var(--c-gold-100))" }}>
          <strong>เหตุผลที่ส่งกลับแก้ไข:</strong> {r.reviewNote}
        </section>
      )}

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))", gap: 16, alignItems: "start" }}>
        <div className="stack" style={{ gap: 16 }}>
          <section className="card">
            <div className="card-header"><h2>ผลการแข่งขัน (จากระบบบันทึกคะแนน)</h2></div>
            <div className="card-body stack" style={{ gap: 8 }}>
              <ResultScore s={s} />
              <p className="small muted">คะแนนดึงจากผลที่ยืนยันจบการแข่งขันแล้ว แก้ไขในหน้านี้ไม่ได้ หากผลผิด ผู้ดูแลระบบต้องแก้ที่ระบบบันทึกผล (มี Audit Log) แล้วกด “ดึงคะแนนล่าสุด”</p>
            </div>
          </section>

          <section className="card">
            <div className="card-header"><h2>ข้อความประกอบ</h2></div>
            <div className="card-body">
              <ActionForm action={saveResultTextAction.bind(null, id)} className="stack">
                <label className="field"><span className="field-label">พาดหัว (แสดงบนภาพ ไม่เกิน 120 ตัวอักษร)</span><input name="headline" className="input" maxLength={120} defaultValue={r.headline ?? ""} disabled={!editable} /></label>
                <label className="field"><span className="field-label">คำบรรยาย (แสดงบนเว็บไซต์)</span><textarea name="caption" className="textarea" rows={3} maxLength={1000} defaultValue={r.caption ?? ""} disabled={!editable} /></label>
                {editable && <div className="form-actions"><SubmitButton><Save size={16} /> บันทึกข้อความ</SubmitButton></div>}
              </ActionForm>
            </div>
          </section>

          <section className="card">
            <div className="card-header"><h2>ภาพการแข่งขัน</h2><span className="small muted">{photos.length}/10 ภาพ</span></div>
            <div className="card-body stack" style={{ gap: 12 }}>
              {photos.length > 0 && (
                <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 10 }}>
                  {photos.map((p) => (
                    <figure key={p.id} className="stack" style={{ gap: 6, margin: 0, border: `2px solid ${p.isPrimary ? "var(--c-primary)" : "var(--c-border)"}`, borderRadius: 10, padding: 6 }}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- private media route */}
                      <img src={media(p.id)} alt={PHOTO_VARIANTS[p.variant as PhotoVariant] ?? "ภาพ"} style={{ width: "100%", aspectRatio: "4 / 3", objectFit: "cover", borderRadius: 6 }} />
                      <figcaption className="small">{p.isPrimary ? <strong>★ ภาพหลัก</strong> : PHOTO_VARIANTS[p.variant as PhotoVariant]}</figcaption>
                      {editable && (
                        <div className="row" style={{ gap: 4 }}>
                          {!p.isPrimary && <ActionButton action={setPrimaryPhotoAction.bind(null, id, p.id)} className="btn btn-sm"><Star size={12} /> ภาพหลัก</ActionButton>}
                          <ActionButton action={deletePhotoAction.bind(null, id, p.id)} className="btn btn-sm btn-danger" confirm="ลบภาพนี้?"><Trash2 size={12} /></ActionButton>
                        </div>
                      )}
                    </figure>
                  ))}
                </div>
              )}
              {editable ? <PhotoUploader action={uploadResultPhotoAction.bind(null, id)} /> : photos.length === 0 && <p className="small muted">ไม่มีภาพ (ใช้ภาพเริ่มต้น)</p>}
            </div>
          </section>

          {approver && ["SUBMITTED", "APPROVED", "PUBLISHED"].includes(r.status) && (
            <section className="card">
              <div className="card-header"><h2>ส่งกลับแก้ไข</h2></div>
              <div className="card-body">
                <ActionForm action={requestRevisionAction.bind(null, id)} className="stack">
                  <textarea name="note" className="textarea" rows={2} required minLength={3} maxLength={1000} placeholder="ระบุสิ่งที่ต้องแก้ไข" aria-label="เหตุผลที่ส่งกลับแก้ไข" />
                  <div className="form-actions"><SubmitButton className="btn btn-danger"><RotateCcw size={16} /> ส่งกลับแก้ไข</SubmitButton></div>
                </ActionForm>
              </div>
            </section>
          )}
        </div>

        <div className="stack" style={{ gap: 16 }}>
          <section className="card">
            <div className="card-header"><h2>Preview ภาพ Match Result</h2></div>
            <div className="card-body">
              <ResultGraphicStudio snapshot={s} headline={r.headline} photoUrl={primary ? media(primary.id) : null} saved={graphics} canGenerate={editable && !r.scoreChanged} save={saveGraphicAction.bind(null, id)} />
            </div>
          </section>

          <section className="card">
            <div className="card-header"><h2>ประวัติการดำเนินการ</h2></div>
            <ul className="card-body stack" style={{ gap: 8, listStyle: "none", margin: 0 }}>
              {r.history.map((h) => (
                <li key={h.id} className="small">
                  <strong>{ACTION_LABEL[h.action] ?? h.action}</strong> · {h.user?.displayName ?? "ระบบ"} · <span className="muted">{formatThaiDate(h.createdAt, true)}</span>
                  {h.action === "MATCH_RESULT_REVISION_REQUESTED" && <div className="muted">“{(h.details as { note?: string } | null)?.note}”</div>}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}
