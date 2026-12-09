/** Goal / yellow card / red card marker (shape + colour + accessible label). */
export function EventIcon({ type }: { type: "GOAL" | "YELLOW_CARD" | "RED_CARD" }) {
  if (type === "GOAL") return <span role="img" aria-label="ประตู">⚽</span>;
  return (
    <span
      role="img"
      aria-label={type === "YELLOW_CARD" ? "ใบเหลือง" : "ใบแดง"}
      style={{ display: "inline-block", width: 10, height: 14, borderRadius: 2, background: type === "YELLOW_CARD" ? "#f5c518" : "#d6262f", boxShadow: "0 0 0 1px rgba(0,0,0,0.15)", verticalAlign: "middle" }}
    />
  );
}
