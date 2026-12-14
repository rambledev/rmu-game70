import Link from "next/link";
import { formatThaiDate } from "@/lib/labels";
import type { LiveMatchCard } from "@/services/live.service";
import { MatchSide } from "@/features/competition/MatchSide";
import { ScoreLine } from "./ScoreLine";

/** One fixture on the public live page. */
export function MatchCard({ m }: { m: LiveMatchCard }) {
  const ev = m.competition.sportEvent;
  const winner = (id: string | undefined) => (m.status === "FINISHED" && id && id === m.winnerEntryId ? { color: "var(--c-success)" } : undefined);
  return (
    <Link href={`/backend/live/${ev.id}`} className="card card-pad stack" style={{ gap: 10, textDecoration: "none", color: "inherit", borderColor: m.status === "LIVE" ? "var(--c-gold-400)" : undefined }}>
      <div className="row-between small">
        <span className="muted">
          {ev.sport.nameTh} · {ev.nameTh} · {m.stage.name}
        </span>
        {m.status === "LIVE" ? <span className="badge badge-danger">● LIVE</span> : m.status === "FINISHED" ? <span className="badge badge-success">จบแล้ว</span> : null}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", gap: 10, alignItems: "center", textAlign: "center" }}>
        <span style={winner(m.homeEntry?.id)}>
          <MatchSide code={null} team={m.homeEntry} label={m.homeLabel ?? m.homeSlot?.code ?? null} />
        </span>
        {m.status === "SCHEDULED" ? <span className="muted">vs</span> : <ScoreLine type={ev.scoringType} home={m.homeScore} away={m.awayScore} detail={m.scoreDetail} />}
        <span style={winner(m.awayEntry?.id)}>
          <MatchSide code={null} team={m.awayEntry} label={m.awayLabel ?? m.awaySlot?.code ?? null} />
        </span>
      </div>
      {(m.scheduledAt || m.venue) && (
        <span className="small muted" style={{ textAlign: "center" }}>
          {m.scheduledAt ? formatThaiDate(m.scheduledAt, true) : ""}
          {m.venue ? ` · ${m.venue}` : ""}
        </span>
      )}
    </Link>
  );
}
