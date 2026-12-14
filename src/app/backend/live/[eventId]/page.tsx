import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { uuidSchema } from "@/lib/validations/common";
import { formatScore } from "@/lib/competition/scoring";
import { knockoutRoundName } from "@/lib/competition/bracket";
import { getLiveEvent } from "@/services/live.service";
import { MatchCard } from "@/features/livescore/MatchCard";

export const metadata: Metadata = { title: "ผลการแข่งขัน" };

export default async function LiveEventPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  if (!uuidSchema.safeParse(eventId).success) notFound();
  const ev = await getLiveEvent(eventId);
  if (!ev) notFound();
  const names = new Map(ev.stages.flatMap((s) => s.participants.map((p) => [p.entryId, p.entry?.university.shortName ?? "-"] as const)));
  const sets = ev.scoringType === "SETS";

  return (
    <>
      <div className="row-between">
        <div>
          <h1>{ev.sport.nameTh} · {ev.nameTh}</h1>
        </div>
        <Link href="/backend/live" className="btn"><ArrowLeft size={16} /> ผลการแข่งขันทั้งหมด</Link>
      </div>

      {ev.stages.map((st) => {
        const rounds = [...new Set(st.matches.map((m) => m.round))];
        const ranked = st.matches.length === 0 && st.participants.length > 0;
        return (
          <section key={st.id} className="card">
            <div className="card-header">
              <h2>{st.name}</h2>
              {st.status === "LIVE" && <span className="badge badge-danger">● LIVE</span>}
            </div>
            <div className="card-body stack" style={{ gap: 14 }}>
              {st.table && (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>#</th><th>ทีม</th><th className="text-right">แข่ง</th><th className="text-right">ชนะ</th><th className="text-right">เสมอ</th><th className="text-right">แพ้</th>
                        <th className="text-right">{sets ? "เซตได้-เสีย" : "ได้-เสีย"}</th><th className="text-right">แต้ม</th>
                      </tr>
                    </thead>
                    <tbody>
                      {st.table.map((r, i) => (
                        <tr key={r.entryId}>
                          <td className="mono">{i + 1}</td>
                          <td><span className="badge badge-primary mono">{r.code}</span> <strong>{names.get(r.entryId)}</strong></td>
                          <td className="text-right">{r.played}</td><td className="text-right">{r.won}</td><td className="text-right">{r.drawn}</td><td className="text-right">{r.lost}</td>
                          <td className="text-right mono">{formatScore(ev.scoringType, r.for)}-{formatScore(ev.scoringType, r.against)}</td>
                          <td className="text-right"><strong>{r.points}</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {ranked && (
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th>อันดับ</th><th>ทีม</th><th className="text-right">ผล</th></tr></thead>
                    <tbody>
                      {[...st.participants].sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999)).map((p) => (
                        <tr key={p.id}>
                          <td className="mono"><strong>{p.rank ?? "-"}</strong></td>
                          <td><strong>{p.entry?.university.shortName}</strong> <span className="cell-sub">{p.entry?.university.nameTh}</span></td>
                          <td className="text-right mono">{p.score ?? "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {rounds.map((r) => {
                const ms = st.matches.filter((m) => m.round === r);
                return (
                  <div key={r} className="stack" style={{ gap: 8 }}>
                    <strong style={{ color: "var(--c-primary-800)" }}>{st.kind === "KNOCKOUT" ? knockoutRoundName(ms.length) : `นัดที่ ${r}`}</strong>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 10 }}>
                      {ms.map((m) => <MatchCard key={m.id} m={m} />)}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </>
  );
}
