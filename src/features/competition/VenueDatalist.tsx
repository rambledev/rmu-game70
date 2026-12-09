/** Shared <datalist> so every venue box can pick a saved venue (or still type a free name). */
export const VENUE_LIST_ID = "venue-options";

export function VenueDatalist({ venues }: { venues: { name: string; description: string | null; sports: { nameTh: string }[] }[] }) {
  return (
    <datalist id={VENUE_LIST_ID}>
      {venues.map((v) => (
        <option key={v.name} value={v.name} label={[v.sports.map((s) => s.nameTh).join(", "), v.description].filter(Boolean).join(" · ")} />
      ))}
    </datalist>
  );
}
