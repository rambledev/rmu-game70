import { scoreText, type ResultSnapshot } from "@/lib/competition/result-snapshot";
import { formatThaiDate } from "@/lib/labels";

/** Official result in HTML, laid out per sport (same wording as the poster). */
export function ResultScore({ s }: { s: ResultSnapshot }) {
  const t = scoreText(s);
  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="small muted">
        {s.sport} · {s.event} · {[s.stage, s.round, s.matchNo ? `คู่ที่ ${s.matchNo}` : null].filter(Boolean).join(" · ")}
        {s.scheduledAt ? ` · ${formatThaiDate(s.scheduledAt, true)}` : ""}
        {s.venue ? ` · ${s.venue}` : ""}
      </div>
      {s.kind === "MATCH" && s.home && s.away ? (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", gap: 12, alignItems: "center", textAlign: "center" }}>
            {[s.home, null, s.away].map((sd, i) =>
              sd ? (
                <div key={i} className="stack" style={{ gap: 4, alignItems: "center" }}>
                  <span className={`badge ${s.winner === (i === 0 ? "HOME" : "AWAY") ? "badge-gold" : "badge-primary"}`} style={{ fontSize: "1rem" }}>{sd.shortName}</span>
                  <strong>{sd.nameTh}</strong>
                  {sd.athletes.map((a) => <span key={a} className="small muted">{a}</span>)}
                </div>
              ) : (
                <div key={i} className="stack" style={{ gap: 2, alignItems: "center" }}>
                  <strong className="mono" style={{ fontSize: "2.4rem", lineHeight: 1.1, whiteSpace: "nowrap" }}>{t.main}</strong>
                  {t.mainCaption && <span className="small muted">{t.mainCaption}</span>}
                </div>
              ),
            )}
          </div>
          {t.details.length > 0 && (
            <div className="chip-list" style={{ justifyContent: "center" }}>
              {t.details.map((d) => <span key={d.label} className="chip mono">{d.label}: {d.value}</span>)}
            </div>
          )}
        </>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>อันดับ</th><th>มหาวิทยาลัย</th><th className="text-right">ผล</th></tr></thead>
            <tbody>
              {(s.ranking ?? []).map((r) => (
                <tr key={r.code}>
                  <td className="mono"><strong>{r.rank ?? "-"}</strong></td>
                  <td><strong>{r.shortName}</strong> <span className="cell-sub">{r.nameTh}</span></td>
                  <td className="text-right mono">{r.score ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <strong style={{ textAlign: "center", color: "var(--c-primary-800)" }}>{t.outcome}</strong>
    </div>
  );
}
