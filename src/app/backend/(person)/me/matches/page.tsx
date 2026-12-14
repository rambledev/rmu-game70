import type { Metadata } from "next";
import Link from "next/link";
import { MapPin, MonitorPlay } from "lucide-react";
import { requirePerson } from "@/lib/auth";
import { formatThaiDate, MATCH_STATUS_LABEL } from "@/lib/labels";
import { getMyFixtures } from "@/services/person-portal.service";
import { ScoreLine } from "@/features/livescore/ScoreLine";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = { title: "โปรแกรมและผลการแข่งขันของฉัน" };

const STATUS_BADGE: Record<string, string> = { LIVE: "badge-danger", FINISHED: "badge-success", SCHEDULED: "" };
type Team = { id: string; university: { shortName: string } } | null;

export default async function MyMatchesPage() {
  const ctx = await requirePerson("ATHLETE");
  const { entryIds, matches, rankings } = await getMyFixtures(ctx);
  const mine = (t: Team) => (t && entryIds.includes(t.id) ? { fontWeight: 800, color: "var(--c-primary-800)" } : undefined);
  const result = (m: (typeof matches)[number]) => {
    if (m.status !== "FINISHED") return null;
    if (!m.winnerEntryId) return <span className="badge">เสมอ</span>;
    return entryIds.includes(m.winnerEntryId) ? <span className="badge badge-success">ชนะ</span> : <span className="badge badge-danger">แพ้</span>;
  };

  return (
    <>
      <PageHeader title="โปรแกรมและผลการแข่งขันของฉัน" description="การแข่งขันของทีมที่ท่านลงทะเบียน (อัปเดตตามที่เจ้าหน้าที่บันทึกผล)" breadcrumbs={[{ label: "ข้อมูลส่วนตัว", href: "/backend/me" }, { label: "โปรแกรมและผล" }]} />
      {matches.length === 0 && rankings.length === 0 ? (
        <section className="card"><EmptyState title="ยังไม่มีโปรแกรมการแข่งขัน" description="โปรแกรมจะแสดงที่นี่เมื่อจัดตารางการแข่งขันเรียบร้อยแล้ว" /></section>
      ) : (
        <div className="stack" style={{ gap: 12 }}>
          {matches.map((m) => (
            <article key={m.id} className="card card-pad stack" style={{ gap: 8 }}>
              <div className="row-between">
                <span><strong>{m.competition.sportEvent.sport.nameTh}</strong> · {m.competition.sportEvent.nameTh} <span className="small muted">· {m.stage.name}</span></span>
                <span className="row" style={{ gap: 6 }}>{result(m)}<span className={`badge ${STATUS_BADGE[m.status] ?? ""}`}>{MATCH_STATUS_LABEL[m.status]}</span></span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", gap: 12, textAlign: "center" }}>
                <span style={mine(m.homeEntry)}>{m.homeEntry?.university.shortName ?? "รอผล"}</span>
                {m.status === "SCHEDULED" ? <strong className="muted">vs</strong> : <ScoreLine type={m.competition.sportEvent.scoringType} home={m.homeScore} away={m.awayScore} detail={m.scoreDetail} />}
                <span style={mine(m.awayEntry)}>{m.awayEntry?.university.shortName ?? "รอผล"}</span>
              </div>
              <div className="row small muted" style={{ gap: 14 }}>
                <span>{m.scheduledAt ? formatThaiDate(m.scheduledAt, true) : "ยังไม่กำหนดเวลา"}</span>
                {m.venue && <span className="row" style={{ gap: 4 }}><MapPin size={13} /> {m.venue}</span>}
                {m.streamUrl && <a href={m.streamUrl} target="_blank" rel="noreferrer" className="row" style={{ gap: 4 }}><MonitorPlay size={13} /> ดูถ่ายทอดสด</a>}
                <Link href={`/backend/live/${m.competition.sportEvent.id}`}>ตารางคะแนนรายการ ›</Link>
              </div>
            </article>
          ))}
          {rankings.map((p) => (
            <article key={p.id} className="card card-pad row-between">
              <span>
                <strong>{p.stage.competition.sportEvent.sport.nameTh}</strong> · {p.stage.competition.sportEvent.nameTh} <span className="small muted">· {p.stage.name}</span>
                <span className="small muted" style={{ display: "block" }}>{p.stage.scheduledAt ? formatThaiDate(p.stage.scheduledAt, true) : "ยังไม่กำหนดเวลา"}{p.stage.venue ? ` · ${p.stage.venue}` : ""}</span>
              </span>
              <span className="row" style={{ gap: 8 }}>
                {p.score && <span className="mono">{p.score}</span>}
                {p.rank ? <span className="badge badge-success">อันดับ {p.rank}</span> : <span className="badge">{MATCH_STATUS_LABEL[p.stage.status as keyof typeof MATCH_STATUS_LABEL] ?? "รอแข่งขัน"}</span>}
              </span>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
