import type { Metadata } from "next";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { formatThaiDate } from "@/lib/labels";
import { scoreText } from "@/lib/competition/result-snapshot";
import { listPublishedResults } from "@/services/match-result.service";

export const metadata: Metadata = { title: "Match Results" };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function PublicResultsPage({ searchParams }: { searchParams: SP }) {
  const raw = await searchParams;
  const pick = (k: string) => (typeof raw[k] === "string" && raw[k] ? (raw[k] as string) : undefined);
  const f = z
    .object({ sportId: z.uuid().optional().catch(undefined), universityId: z.uuid().optional().catch(undefined), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined) })
    .parse({ sportId: pick("sportId"), universityId: pick("universityId"), date: pick("date") });
  const [rows, sports, universities] = await Promise.all([
    listPublishedResults(f),
    prisma.sport.findMany({ where: { deletedAt: null }, orderBy: { sortOrder: "asc" }, select: { id: true, nameTh: true } }),
    prisma.university.findMany({ where: { deletedAt: null, isActive: true }, orderBy: { code: "asc" }, select: { id: true, shortName: true, nameTh: true } }),
  ]);

  return (
    <>
      <div className="row-between">
        <div>
          <h1>Match Results · ผลการแข่งขัน</h1>
          <p className="muted">ผลการแข่งขันที่ได้รับการอนุมัติและเผยแพร่แล้ว</p>
        </div>
        <Link href="/backend/live" className="btn">ผลสด (Live)</Link>
      </div>
      <form method="get" action="/backend/live/results" className="card card-pad form-grid">
        <label className="field"><span className="field-label">ชนิดกีฬา</span>
          <select name="sportId" className="select" defaultValue={f.sportId ?? ""}><option value="">ทั้งหมด</option>{sports.map((s) => <option key={s.id} value={s.id}>{s.nameTh}</option>)}</select>
        </label>
        <label className="field"><span className="field-label">มหาวิทยาลัย</span>
          <select name="universityId" className="select" defaultValue={f.universityId ?? ""}><option value="">ทั้งหมด</option>{universities.map((u) => <option key={u.id} value={u.id}>{u.shortName} · {u.nameTh}</option>)}</select>
        </label>
        <label className="field"><span className="field-label">วันที่แข่งขัน</span><input type="date" name="date" className="input" defaultValue={f.date ?? ""} /></label>
        <div className="field" style={{ justifyContent: "flex-end" }}><div className="row" style={{ gap: 8 }}><button className="btn btn-primary">ค้นหา</button><Link href="/backend/live/results" className="btn">ล้าง</Link></div></div>
      </form>
      {rows.length === 0 ? (
        <section className="card card-pad stack" style={{ alignItems: "center", textAlign: "center", padding: 40 }}>
          <Trophy size={36} color="var(--c-muted)" />
          <p className="muted">ยังไม่มีผลการแข่งขันที่เผยแพร่ตามเงื่อนไขนี้</p>
        </section>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 280px), 1fr))", gap: 14 }}>
          {rows.map((r) => {
            const g = r.media.find((m) => m.variant === "1080x1350") ?? r.media[0];
            const s = r.snapshot;
            return (
              <Link key={r.id} href={`/backend/live/results/${r.id}`} className="card" style={{ overflow: "hidden", textDecoration: "none", color: "inherit" }}>
                {g && (
                  // eslint-disable-next-line @next/next/no-img-element -- stored poster
                  <img src={`/api/results/media/${g.id}`} alt={`ผลการแข่งขัน ${s.sport} ${s.event}`} loading="lazy" style={{ width: "100%", aspectRatio: "4 / 5", objectFit: "cover", display: "block" }} />
                )}
                <div className="card-pad stack" style={{ gap: 4 }}>
                  <strong>{s.sport} · {s.event}</strong>
                  <span className="small">{s.kind === "MATCH" ? `${s.home?.shortName} ${scoreText(s).main} ${s.away?.shortName}` : scoreText(s).outcome}</span>
                  <span className="small muted">{s.stage} · เผยแพร่ {formatThaiDate(r.publishedAt, true)}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
