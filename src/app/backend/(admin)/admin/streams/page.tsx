import type { Metadata } from "next";
import Link from "next/link";
import { MonitorPlay } from "lucide-react";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { formatThaiDate } from "@/lib/labels";
import { getStreamBoard, listStreamSports } from "@/services/admin/stream.service";
import { saveStreamAction } from "@/features/admin/actions";
import { StreamLinkForm } from "@/features/admin/StreamLinkForm";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "จัดการถ่ายทอดสด" };

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (typeof v === "string" && v ? v : undefined);
const bangkokDay = (d: string) => {
  const gte = new Date(`${d}T00:00:00+07:00`);
  return { gte, lt: new Date(gte.getTime() + 86_400_000) };
};
const side = (team: { university: { shortName: string } } | null, label: string | null) => team?.university.shortName ?? label ?? "รอผล";

export default async function StreamsAdminPage({ searchParams }: { searchParams: SP }) {
  await requireAdmin();
  const q = await searchParams;
  const sports = await listStreamSports();
  const sportId = z.uuid().optional().catch(undefined).parse(one(q.sport)) ?? sports[0]?.id;
  const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined).parse(one(q.date));
  const events = sportId ? await getStreamBoard(sportId, date ? bangkokDay(date) : null) : [];
  const href = (p: { sport?: string; date?: string | null }) => {
    const s = new URLSearchParams();
    const sp = p.sport ?? sportId;
    if (sp) s.set("sport", sp);
    const d = p.date === undefined ? date : p.date;
    if (d) s.set("date", d);
    return `/backend/admin/streams?${s}`;
  };

  return (
    <>
      <PageHeader
        homeHref="/backend/admin"
        title="จัดการถ่ายทอดสด"
        description="วางลิงก์ถ่ายทอดสด (YouTube, Facebook, TikTok ฯลฯ) ให้แต่ละคู่ แล้วผู้ชมกดดูได้จากหน้าผลการแข่งขันสด"
        breadcrumbs={[{ label: "จัดการถ่ายทอดสด" }]}
        actions={<Link href="/backend/live" target="_blank" className="btn">เปิดหน้าผลการแข่งขันสด</Link>}
      />
      {sports.length === 0 ? (
        <section className="card">
          <EmptyState icon={<MonitorPlay size={30} />} title="ยังไม่มีโปรแกรมการแข่งขันที่บันทึก" description="บันทึกโปรแกรมการแข่งขันก่อน แล้วจึงใส่ลิงก์ถ่ายทอดสด" />
        </section>
      ) : (
        <>
          <nav className="chip-list" aria-label="เลือกชนิดกีฬา">
            {sports.map((s) => (
              <Link key={s.id} href={href({ sport: s.id })} className={`chip ${s.id === sportId ? "badge-primary" : ""}`} aria-current={s.id === sportId}>{s.nameTh}</Link>
            ))}
          </nav>
          <form className="row" style={{ gap: 6 }} aria-label="เลือกวัน" action="/backend/admin/streams">
            {sportId && <input type="hidden" name="sport" value={sportId} />}
            <input type="date" name="date" className="input" defaultValue={date ?? ""} aria-label="วันที่แข่งขัน" style={{ maxWidth: 180 }} />
            <button type="submit" className="btn btn-sm btn-primary">ดูวันที่เลือก</button>
            {date && <Link href={href({ date: null })} className="btn btn-sm">ทุกวัน</Link>}
          </form>
          <div className="stack" style={{ gap: 16 }}>
            {events.map((ev) => {
              const stages = ev.competition?.stages ?? [];
              const rows = stages.flatMap((st) => st.matches.map((m) => ({ st, m })));
              const ranking = stages.filter((st) => st._count.matches === 0);
              return (
                <section key={ev.id} className="card">
                  <div className="card-header">
                    <h2>{ev.nameTh}</h2>
                    <span className="small muted">มีลิงก์ {rows.filter((r) => r.m.streamUrl).length + ranking.filter((s) => s.streamUrl).length}/{rows.length + ranking.length}</span>
                  </div>
                  {rows.length + ranking.length === 0 ? (
                    <div className="card-body small muted">ไม่มีคู่แข่งขันในวันที่เลือก</div>
                  ) : (
                    <div className="table-wrap">
                      <table className="table table-stack">
                        <thead>
                          <tr>
                            <th>วันเวลา / สนาม</th>
                            <th>คู่แข่งขัน</th>
                            <th style={{ width: "50%" }}>ลิงก์ถ่ายทอดสด</th>
                          </tr>
                        </thead>
                        <tbody>
                          {ranking.map((st) => (
                            <tr key={st.id}>
                              <td data-label="วันเวลา" className="small">{st.scheduledAt ? formatThaiDate(st.scheduledAt, true) : "-"}<div className="cell-sub">{st.venue}</div></td>
                              <td data-label="รอบ"><strong>{st.name}</strong></td>
                              <td data-label="ลิงก์"><StreamLinkForm action={saveStreamAction.bind(null, "stage", st.id)} url={st.streamUrl} label={st.name} /></td>
                            </tr>
                          ))}
                          {rows.map(({ st, m }) => (
                            <tr key={m.id}>
                              <td data-label="วันเวลา" className="small">{m.scheduledAt ? formatThaiDate(m.scheduledAt, true) : "-"}<div className="cell-sub">{m.venue}</div></td>
                              <td data-label="คู่แข่งขัน">
                                <strong>{side(m.homeEntry, m.homeLabel)}</strong> <span className="muted">vs</span> <strong>{side(m.awayEntry, m.awayLabel)}</strong>
                                <div className="cell-sub">{st.name} · คู่ที่ {m.matchNo}</div>
                              </td>
                              <td data-label="ลิงก์"><StreamLinkForm action={saveStreamAction.bind(null, "match", m.id)} url={m.streamUrl} label={`คู่ที่ ${m.matchNo}`} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
