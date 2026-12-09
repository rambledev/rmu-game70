import type { CSSProperties, ReactNode } from "react";

/** Plain anchor for file downloads (route handlers), not client-side navigation. */
export function DownloadLink({ href, className, style, children }: { href: string; className?: string; style?: CSSProperties; children: ReactNode }) {
  return (
    <a href={href} className={className} download style={{ textDecoration: "none", color: "inherit", ...style }}>
      {children}
    </a>
  );
}
