import type { Metadata } from "next";
import Link from "next/link";
import { FilePlus2, Pencil } from "lucide-react";
import { z } from "zod";
import { requireResultStaff } from "@/lib/auth";
import { formatThaiDate, MATCH_RESULT_STATUS_BADGE, MATCH_RESULT_STATUS_LABEL } from "@/lib/labels";
import { scoreText, type ResultSnapshot } from "@/lib/competition/result-snapshot";
import { prisma } from "@/lib/prisma";
import { getResultDashboard, type ResultFilter } from "@/services/match-result.service";
import { createMatchResultAction } from "@/features/match-result/actions";
import { ActionButton } from "@/features/match-result/ActionButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "Match Result" };

type SP = Promise<Record<string, string | string[] | undefined>>;
const TABS = ["PENDING", "DRAFT", "SUBMITTED", "REVISION_REQUIRED", "APPROVED", "PUBLISHED", "ARCHIVED"] as const;
const TAB_LABEL: Record<(typeof TABS)[number], string> = { ...MATCH_RESULT_STATUS_LABEL, PENDING: "จบแล้ว · ยังไม่มี Match Result" };

const filterSchema = z.object({
  tab: z.enum(TABS).catch("PENDING"),
  sportId: z.uuid().optional().catch(undefined),
  eventId: z.uuid().optional().catch(undefined),
  universityId: z.uuid().optional().catch(undefined),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  round: z.string().trim().max(60).optional().catch(undefined),
});

export default async function ResultDashboardPage({ searchParams }: { searchParams: SP }) {
  await requireResultStaff();
  const raw = await searchParams;
  const pick = (k: string) => (typeof raw[k] === "string" && raw[k] ? (raw[k] as string) : undefined);
  const f = filterSchema.parse({ tab: pick("tab"), sportId: pick("sportId"), eventId: pick("eventId"), universityId: pick("universityId"), date: pick("date"), round: pick("round") }) as ResultFilter;
  const [{ counts, pending, results }, sports, universities] = await Promise.all([
    getResultDashboard(f),
    prisma.sport.findMany({ where: { deletedAt: null }, orderBy: { sortOrder: "asc" }, select: { id: true, nameTh: true, events: { where: { deletedAt: null }, orderBy: { sortOrder: "asc" }, select: { id: true, nameTh: true } } } }),
    prisma.university.findMany({ where: { deletedAt: null }, orderBy: { code: "asc" }, select: { id: true, shortName: true, nameTh: true } }),
  ]);
  const qs = (tab: string) => {
    const p = new URLSearchParams(Object.entries({ ...f, tab }).filter(([, v]) => v) as [string, string][]);
    return `/backend/results?${p}`;
  };
  const events = sports.filter((s) => !f.sportId || s.id === f.sportId).flatMap((s) => s.events.map((e) => ({ id: e.id, label: `${s.nameTh} · ${e.nameTh}` })));

  return (
    <>
      <PageHeader homeHref="/backend/results" title="Match Result / ผลการแข่งขันหลังจบเกม" description="สร้างภาพผลการแข่งขันจากคะแนนที่ยืนยันจบแล้ว ส่งตรวจสอบ อนุมัติ และเผยแพร่" breadcrumbs={[{ label: "Match Result" }]} />

      <nav className="chip-list" aria-label="สถานะ" style={{ marginBottom: 12 }}>
        {TABS.map((t) => (
          <Link key={t} href={qs(t)} className={`btn btn-sm ${f.tab === t ? "btn-primary" : ""}`}>
            {TAB_LABEL[t]} <span className="badge">{counts[t] ?? 0}</span>
          </Link>
        ))}
      </nav>

      <form className="card card-pad form-grid" method="get" action="/backend/results" style={{ marginBottom: 16 }}>
        <input type="hidden" name="tab" value={f.tab} />
        <label className="field"><span className="field-label">ชนิดกีฬา</span>
          <select name="sportId" className="select" defaultValue={f.sportId ?? ""}><option value="">ทั้งหมด</option>{sports.map((s) => <option key={s.id} value={s.id}>{s.nameTh}</option>)}</select>
        </label>
        <label className="field"><span className="field-label">รายการแข่งขันย่อย</span>
          <select name="eventId" className="select" defaultValue={f.eventId ?? ""}><option value="">ทั้งหมด</option>{events.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}</select>
        </label>
        <label className="field"><span className="field-label">มหาวิทยาลัย</span>
          <select name="universityId" className="select" defaultValue={f.universityId ?? ""}><option value="">ทั้งหมด</option>{universities.map((u) => <option key={u.id} value={u.id}>{u.shortName} · {u.nameTh}</option>)}</select>
        </label>
        <label className="field"><span className="field-label">วันที่แข่งขัน</span><input type="date" name="date" className="input" defaultValue={f.date ?? ""} /></label>
        <label className="field"><span className="field-label">รอบการแข่งขัน</span><input name="round" className="input" placeholder="เช่น สาย A, แพ้คัดออก" defaultValue={f.round ?? ""} /></label>
        <div className="field" style={{ justifyContent: "flex-end" }}>
          <div className="row" style={{ gap: 8 }}><button className="btn btn-primary">กรอง</button><Link href={`/backend/results?tab=${f.tab}`} className="btn">ล้าง</Link></div>
        </div>
      </form>

      <section className="card">
        {f.tab === "PENDING" ? (
          pending.length === 0 ? (
            <EmptyState title="ไม่มีการแข่งขันที่รอสร้าง Match Result" description="การแข่งขันจะปรากฏที่นี่หลังเจ้าหน้าที่บันทึกคะแนนและกด “ยืนยันจบการแข่งขัน”" />
          ) : (
            <div className="table-wrap">
              <table className="table table-stack">
                <thead><tr><th>รายการ</th><th>รอบ</th><th>คู่แข่งขัน</th><th>วันที่แข่ง</th><th className="text-right"></th></tr></thead>
                <tbody>
                  {pending.map((p) => (
                    <tr key={p.id}>
                      <td data-label="รายการ"><strong>{p.sport}</strong><div className="cell-sub">{p.event}</div></td>
                      <td data-label="รอบ">{p.stage}{p.matchNo ? <div className="cell-sub">คู่ที่ {p.matchNo}</div> : null}</td>
                      <td data-label="คู่แข่งขัน">{p.teams}</td>
                      <td data-label="วันที่" className="small">{formatThaiDate(p.scheduledAt, true)}</td>
                      <td className="text-right" data-label="">
                        <ActionButton action={createMatchResultAction.bind(null, p.kind, p.id)} className="btn btn-sm btn-primary"><FilePlus2 size={14} /> สร้าง Match Result</ActionButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : results.length === 0 ? (
          <EmptyState title={`ไม่มีรายการสถานะ “${TAB_LABEL[f.tab]}”`} description="ลองเปลี่ยนตัวกรองหรือสถานะ" />
        ) : (
          <div className="table-wrap">
            <table className="table table-stack">
              <thead><tr><th>รายการ</th><th>ผล</th><th>สถานะ</th><th>อัปเดตล่าสุด</th><th className="text-right"></th></tr></thead>
              <tbody>
                {results.map((r) => {
                  const s = r.scoreSnapshot as unknown as ResultSnapshot;
                  const t = scoreText(s);
                  return (
                    <tr key={r.id}>
                      <td data-label="รายการ"><strong>{s.sport} · {s.event}</strong><div className="cell-sub">{s.stage}{s.matchNo ? ` · คู่ที่ ${s.matchNo}` : ""}</div></td>
                      <td data-label="ผล">{s.kind === "MATCH" ? <span className="mono">{s.home?.shortName} {t.main} {s.away?.shortName}</span> : t.outcome}</td>
                      <td data-label="สถานะ">
                        <div className="chip-list">
                          <span className={`badge ${MATCH_RESULT_STATUS_BADGE[r.status]}`}>{MATCH_RESULT_STATUS_LABEL[r.status]}</span>
                          {r.scoreChanged && <span className="badge badge-danger">ผลถูกแก้ไข ต้องตรวจสอบ</span>}
                          <span className="small muted">ภาพ {r._count.media}/3</span>
                        </div>
                      </td>
                      <td data-label="อัปเดต" className="small">{formatThaiDate(r.updatedAt, true)}<div className="cell-sub">{r.createdBy?.displayName}</div></td>
                      <td className="text-right" data-label=""><Link href={`/backend/results/${r.id}`} className="btn btn-sm"><Pencil size={14} /> เปิด</Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
