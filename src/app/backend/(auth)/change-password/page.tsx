import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { homePathFor, requireUser } from "@/lib/auth";
import { LogoMark } from "@/components/layout/Logo";
import { ChangePasswordForm } from "@/features/auth/ChangePasswordForm";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "เปลี่ยนรหัสผ่าน" };

export default async function ChangePasswordPage() {
  const user = await requireUser({ allowPasswordChange: true });
  return (
    <div className={styles.page} style={{ gridTemplateColumns: "1fr" }}>
      <section className={styles.panel}>
        <div className={styles.card} style={{ maxWidth: 480 }}>
          <div className={styles.cardHead}>
            <LogoMark size={52} />
            <h1>เปลี่ยนรหัสผ่าน</h1>
            <p className="muted small">
              {user.displayName} ({user.username})
            </p>
          </div>
          {user.mustChangePassword && (
            <div className="alert alert-warning">
              <ShieldAlert size={18} />
              <span>เพื่อความปลอดภัย กรุณาตั้งรหัสผ่านใหม่ก่อนเริ่มใช้งานระบบครั้งแรก</span>
            </div>
          )}
          <ChangePasswordForm />
          {!user.mustChangePassword && (
            <p className={styles.cardFoot}>
              <Link href={homePathFor(user)}>กลับหน้าหลัก</Link>
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
