import type { ReactNode } from "react";
import { Inbox } from "lucide-react";

interface EmptyStateProps {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
}

export function EmptyState({ title, description, action, icon }: EmptyStateProps) {
  return (
    <div style={{ padding: "44px 20px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
      <div
        aria-hidden="true"
        style={{ width: 64, height: 64, borderRadius: 18, display: "grid", placeItems: "center", background: "var(--c-primary-50)", color: "var(--c-primary-500)" }}
      >
        {icon ?? <Inbox size={30} />}
      </div>
      <h3 style={{ color: "var(--c-text)" }}>{title}</h3>
      {description && <p className="muted" style={{ maxWidth: 440 }}>{description}</p>}
      {action && <div style={{ marginTop: 6 }}>{action}</div>}
    </div>
  );
}
