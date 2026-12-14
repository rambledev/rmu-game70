import type { Metadata } from "next";
import Link from "next/link";
import { Sarabun } from "next/font/google";
import { SearchX } from "lucide-react";
import { LogoMark } from "@/components/layout/Logo";
import "./backend/globals.css";

const sarabun = Sarabun({ subsets: ["thai", "latin"], weight: ["400", "600", "700"], variable: "--font-sarabun", display: "swap" });

export const metadata: Metadata = { title: "ไม่พบหน้าที่ต้องการ | TAKSILA GAMES 2027", robots: { index: false } };

/** 404 for URLs that match no route (the app has two root layouts: "/" and "/backend"). */
export default function GlobalNotFound() {
  return (
    <html lang="th" className={sarabun.variable}>
      <body>
        <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
          <div className="card card-pad stack" style={{ maxWidth: 440, textAlign: "center", alignItems: "center" }}>
            <LogoMark size={56} />
            <SearchX size={36} color="var(--c-primary-500)" aria-hidden="true" />
            <h1>ไม่พบหน้าที่ต้องการ</h1>
            <p className="muted">หน้านี้อาจถูกย้ายหรือลบไปแล้ว</p>
            <Link href="/" className="btn btn-primary">กลับหน้าหลัก</Link>
          </div>
        </main>
      </body>
    </html>
  );
}
