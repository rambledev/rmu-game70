import type { Metadata } from "next";
import { LinkIcon } from "lucide-react";
import { LogoMark, LogoWordmark } from "@/components/layout/Logo";
import { getPublicForm } from "@/services/self-registration.service";
import { selfRegisterAction } from "@/features/self-registration/actions";
import { SelfRegisterForm } from "@/features/self-registration/SelfRegisterForm";

export const metadata: Metadata = { title: "ลงทะเบียนนักกีฬา" };

export default async function SelfRegisterPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const form = /^[A-Za-z0-9_-]{16,64}$/.test(token) ? await getPublicForm(token) : null;

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(180deg, var(--c-primary-100) 0 220px, var(--c-bg) 220px)" }}>
      <div style={{ maxWidth: 880, margin: "0 auto", padding: "28px 16px 60px" }} className="stack">
        <header className="row" style={{ gap: 12 }}>
          <LogoMark size={48} />
          <LogoWordmark />
        </header>
        <div style={{ marginBottom: 8 }}>
          <h1>ลงทะเบียนนักกีฬา / ผู้ควบคุมทีม ตักสิลาเกมส์ 2570</h1>
          {form && <p className="muted">{form.university.nameTh}</p>}
        </div>

        {!form ? (
          <section className="card card-pad stack" style={{ alignItems: "center", textAlign: "center", padding: 40 }}>
            <LinkIcon size={40} color="var(--c-muted)" aria-hidden="true" />
            <h2>ลิงก์ลงทะเบียนนี้ปิดแล้วหรือไม่ถูกต้อง</h2>
            <p className="muted">กรุณาติดต่อตัวแทนมหาวิทยาลัยของท่านเพื่อขอลิงก์ลงทะเบียนที่ถูกต้อง</p>
          </section>
        ) : form.options.length === 0 && form.officialSports.length === 0 ? (
          <section className="card card-pad stack">
            <h2>ยังไม่มีรายการแข่งขันที่เปิดรับสมัคร</h2>
            <p className="muted">มหาวิทยาลัยยังไม่ได้เลือกรายการแข่งขันที่จะส่ง กรุณาติดต่อตัวแทนมหาวิทยาลัย</p>
          </section>
        ) : (
          <SelfRegisterForm action={selfRegisterAction.bind(null, token)} universityName={form.university.nameTh} options={form.options} officialSports={form.officialSports} />
        )}
      </div>
    </div>
  );
}
