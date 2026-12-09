import Link from "next/link";
import { SearchX } from "lucide-react";
import { LogoMark } from "@/components/layout/Logo";

export default function NotFound() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <div className="card card-pad stack" style={{ maxWidth: 440, textAlign: "center", alignItems: "center" }}>
        <LogoMark size={56} />
        <SearchX size={36} color="var(--c-primary-500)" aria-hidden="true" />
        <h1>ไม่พบหน้าที่ต้องการ</h1>
        <p className="muted">หน้านี้อาจถูกย้าย ลบ หรือคุณไม่มีสิทธิ์เข้าถึงข้อมูลนี้</p>
        <Link href="/" className="btn btn-primary">
          กลับหน้าหลัก
        </Link>
      </div>
    </main>
  );
}
