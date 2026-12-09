import Link from "next/link";
import { Search, X } from "lucide-react";

export interface FilterSelect {
  name: string;
  label: string;
  options: { value: string; label: string }[];
}

interface FilterBarProps {
  basePath: string;
  values: Record<string, string | undefined>;
  searchPlaceholder?: string;
  selects?: FilterSelect[];
  hideSearch?: boolean;
}

/** Plain GET form — works without JavaScript and keeps filters in the URL. */
export function FilterBar({ basePath, values, searchPlaceholder = "ค้นหา", selects = [], hideSearch = false }: FilterBarProps) {
  const hasFilter = Object.entries(values).some(([k, v]) => k !== "page" && v);
  return (
    <form method="get" action={basePath} className="row" style={{ padding: "14px 22px", borderBottom: "1px solid var(--c-border)", gap: 10 }} role="search">
      <div style={{ position: "relative", flex: "1 1 240px", minWidth: 200 }} hidden={hideSearch}>
        <Search size={16} aria-hidden="true" style={{ position: "absolute", left: 12, top: 13, color: "var(--c-muted)" }} />
        <label htmlFor={`${basePath}-q`} className="sr-only">
          {searchPlaceholder}
        </label>
        <input id={`${basePath}-q`} name="q" defaultValue={values.q ?? ""} className="input" placeholder={searchPlaceholder} style={{ paddingLeft: 36 }} maxLength={100} />
      </div>
      {selects.map((s) => (
        <div key={s.name} style={{ flex: "0 1 210px", minWidth: 150 }}>
          <label htmlFor={`${basePath}-${s.name}`} className="sr-only">
            {s.label}
          </label>
          <select id={`${basePath}-${s.name}`} name={s.name} defaultValue={values[s.name] ?? ""} className="select">
            <option value="">{s.label}: ทั้งหมด</option>
            {s.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      ))}
      <button type="submit" className="btn btn-primary">
        <Search size={16} /> ค้นหา
      </button>
      {hasFilter && (
        <Link href={basePath} className="btn btn-ghost">
          <X size={16} /> ล้างตัวกรอง
        </Link>
      )}
    </form>
  );
}
