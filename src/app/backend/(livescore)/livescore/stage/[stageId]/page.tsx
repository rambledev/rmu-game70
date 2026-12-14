import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Save } from "lucide-react";
import { requireScorer } from "@/lib/auth";
import { uuidSchema } from "@/lib/validations/common";
import { SCORING_TYPE_LABEL } from "@/lib/competition/scoring";
import { MATCH_STATUS_LABEL } from "@/lib/labels";
import { getStageForScoring } from "@/services/livescore.service";
import { saveRankingAction } from "@/features/livescore/actions";
import { ActionForm } from "@/components/forms/ActionForm";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "บันทึกผลจัดอันดับ" };

export default async function ScoreRankingPage({ params }: { params: Promise<{ stageId: string }> }) {
  const user = await requireScorer();
  const { stageId } = await params;
  if (!uuidSchema.safeParse(stageId).success) notFound();
  const st = await getStageForScoring(user, stageId);
  if (!st) notFound();
  const ev = st.competition.sportEvent;
  const title = `${ev.sport.nameTh} · ${ev.nameTh}`;
  const low = ev.scoringType === "RANK_LOW";

  return (
    <>
      <PageHeader
        homeHref="/backend/livescore"
        title={`${st.name} — บันทึกผลจัดอันดับ`}
        description={`${title} · ${low ? "ค่าน้อยได้อันดับดีกว่า (เวลา/สโตรก)" : SCORING_TYPE_LABEL[ev.scoringType]}`}
        breadcrumbs={[{ label: "บันทึกผลการแข่งขัน", href: "/backend/livescore" }, { label: title, href: `/backend/livescore?event=${ev.id}` }, { label: st.name }]}
        actions={
          <Link href={`/backend/livescore?event=${ev.id}`} className="btn">
            <ArrowLeft size={16} /> กลับ
          </Link>
        }
      />
      {st.status === "FINISHED" && user.role !== "ADMIN" ? (
        <section className="card">
          <EmptyState title="รอบนี้ยืนยันจบแล้ว" description="ผลนี้เป็นผลอย่างเป็นทางการ หากต้องแก้ไข กรุณาแจ้งผู้ดูแลระบบ" />
        </section>
      ) : !st.competition.confirmedAt || st.participants.length === 0 ? (
        <section className="card">
          <EmptyState title="ยังบันทึกผลรอบนี้ไม่ได้" description={!st.competition.confirmedAt ? "โปรแกรมการแข่งขันนี้ยังไม่ได้บันทึก" : "ยังไม่มีผู้เข้าแข่งขันในรอบนี้"} />
        </section>
      ) : (
        <ActionForm action={saveRankingAction.bind(null, st.id)} className="card">
          <div className="card-body stack" style={{ gap: 12 }}>
            <p className="small muted">กรอกผลเป็นตัวเลข เช่น 72 หรือ 95.5 หรือเวลา นาที:วินาที เช่น 1:05.32 — ระบบจัดอันดับให้อัตโนมัติเมื่อบันทึก (เว้นว่าง = ยังไม่มีผล)</p>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th style={{ width: 70 }}>ลำดับ</th>
                    <th>ทีม</th>
                    <th style={{ width: 200 }}>ผล</th>
                    <th style={{ width: 90 }}>อันดับ</th>
                  </tr>
                </thead>
                <tbody>
                  {st.participants.map((p) => (
                    <tr key={p.id}>
                      <td className="mono">{p.code}</td>
                      <td>
                        <strong>{p.entry?.university.shortName}</strong> <span className="cell-sub">{p.entry?.university.nameTh}</span>
                      </td>
                      <td>
                        <input className="input mono" name={`score:${p.id}`} defaultValue={p.score ?? ""} inputMode="decimal" maxLength={20} aria-label={`ผลของ ${p.entry?.university.shortName}`} />
                      </td>
                      <td className="mono">{p.rank ?? "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="card-footer form-actions">
            <label className="row" style={{ gap: 8 }}>
              <span className="small muted">สถานะ</span>
              <select name="status" className="select" style={{ width: "auto" }} defaultValue={st.status === "SCHEDULED" ? "LIVE" : st.status}>
                {(["SCHEDULED", "LIVE", "FINISHED"] as const).map((s) => (
                  <option key={s} value={s}>
                    {MATCH_STATUS_LABEL[s]}
                  </option>
                ))}
              </select>
            </label>
            <SubmitButton>
              <Save size={16} /> บันทึกผล
            </SubmitButton>
          </div>
        </ActionForm>
      )}
    </>
  );
}
