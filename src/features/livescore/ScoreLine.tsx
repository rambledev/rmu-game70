import { formatScore, setText, type ScoreDetail, type ScoringTypeKey } from "@/lib/competition/scoring";

/** Compact result: main score plus set scores, penalties and period where the sport has them. */
export function ScoreLine({ type, home, away, detail, big = false }: { type: ScoringTypeKey; home: number | null; away: number | null; detail: unknown; big?: boolean }) {
  const d = (detail ?? null) as ScoreDetail | null;
  return (
    <span className="stack" style={{ gap: 2, alignItems: "center" }}>
      <strong className="mono" style={{ fontSize: big ? "2.4rem" : "1.25rem", lineHeight: 1.1, whiteSpace: "nowrap" }}>
        {formatScore(type, home ?? 0)} – {formatScore(type, away ?? 0)}
      </strong>
      {d?.sets && d.sets.length > 0 && (
        <span className="small muted mono" style={{ whiteSpace: "nowrap" }}>
          {d.sets.map((x, i) => setText(d, i, x)).join(", ")}
        </span>
      )}
      {d?.pens && <span className="small muted">จุดโทษ {d.pens[0]}–{d.pens[1]}</span>}
      {d?.walkover && <span className="badge badge-gold">ชนะบาย (W.O.)</span>}
      {d?.period && <span className="badge badge-gold">{d.period}</span>}
    </span>
  );
}
