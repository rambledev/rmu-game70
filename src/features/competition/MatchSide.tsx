type Team = { id: string; university: { shortName: string; nameTh: string } } | null;

/** One side of a fixture: draw code (A1) + team once drawn, a group-qualifier code, or a placeholder label. */
export function MatchSide({ code, team, label }: { code: string | null | undefined; team: Team; label: string | null }) {
  if (code) {
    return (
      <span className="row" style={{ gap: 6, display: "inline-flex", flexWrap: "nowrap" }}>
        <span className="badge badge-primary mono">{code}</span>
        {team ? <strong title={team.university.nameTh}>{team.university.shortName}</strong> : <span className="small muted">รอจับสลาก</span>}
      </span>
    );
  }
  if (team) return <strong title={team.university.nameTh}>{team.university.shortName}</strong>;
  const q = label?.match(/^([A-P])(\d+)$/);
  if (q) {
    return (
      <span className="row" style={{ gap: 6, display: "inline-flex", flexWrap: "nowrap" }}>
        <span className="badge badge-gold mono">{label}</span>
        <span className="small muted">
          อันดับ {q[2]} สาย {q[1]}
        </span>
      </span>
    );
  }
  return <span className="muted">{label ?? "รอผล"}</span>;
}

