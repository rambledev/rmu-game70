import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Building2, ImageIcon, MonitorPlay, Radio, ShieldCheck, Trophy, Tv, UserRound, Users } from "lucide-react";
import { getSessionUser, homePathFor, isQuickLoginEnabled } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { quickLoginAction } from "@/features/auth/actions";
import { isGoogleLoginConfigured } from "@/lib/google-oauth";
import { LogoMark, LogoWordmark } from "@/components/layout/Logo";
import { LoginForm } from "@/features/auth/LoginForm";
import { RoleInfo } from "@/features/auth/RoleInfo";
import styles from "../auth.module.css";

export const metadata: Metadata = { title: "เข้าสู่ระบบ" };

// Quick-login sections, one per role group, in display order.
const QUICK_GROUPS = [
  { title: "ผู้ดูแลระบบ", info: "ADMIN", roles: ["ADMIN"], icon: ShieldCheck, className: "btn-primary" },
  { title: "ผู้บันทึกสกอร์", info: "LIVESCORE", roles: ["LIVESCORE"], icon: Radio, className: "btn-cyan" },
  { title: "ผู้จัดทำผลการแข่งขัน", info: "RESULT_EDITOR", roles: ["RESULT_EDITOR"], icon: ImageIcon, className: "" },
  { title: "มหาวิทยาลัย", info: "UNIVERSITY", roles: ["UNIVERSITY_ADMIN", "UNIVERSITY_STAFF"], icon: Building2, className: "" },
] as const;

const GOOGLE_MESSAGE: Record<string, string> = {
  unknown: "ไม่พบอีเมล Google นี้ในระบบ กรุณาติดต่อตัวแทนมหาวิทยาลัยให้บันทึกอีเมลของท่าน",
  norole: "ยังไม่มีรายการลงทะเบียนที่ใช้งานได้ กรุณาติดต่อตัวแทนมหาวิทยาลัย",
  suspended: "บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ",
  unavailable: "ระบบเข้าสู่ระบบด้วย Google ยังไม่เปิดใช้งาน กรุณาลองใหม่ภายหลัง",
  failed: "เข้าสู่ระบบด้วย Google ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง",
};

/** Google "G" mark (brand colours, as Google's sign-in guidelines ask). */
function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z" />
      <path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const googleError = (await searchParams).google;
  const user = await getSessionUser();
  const quick = isQuickLoginEnabled();
  if (user) redirect(user.mustChangePassword && !quick ? "/backend/change-password" : homePathFor(user));
  const accounts = quick
    ? await prisma.user.findMany({
        where: { status: "ACTIVE", deletedAt: null },
        select: { username: true, displayName: true, role: true, university: { select: { nameTh: true, code: true } } },
        orderBy: [{ role: "asc" }, { username: "asc" }],
      })
    : [];
  const isManager = { officialRoles: { some: { position: "TEAM_MANAGER" as const, deletedAt: null, status: { not: "REJECTED" as const } } } };
  const personSelect = { id: true, prefix: true, firstName: true, lastName: true, university: { select: { shortName: true } } };
  const [managers, athletes] = quick
    ? await Promise.all([
        prisma.person.findMany({ where: { deletedAt: null, ...isManager }, select: { ...personSelect, officialRoles: { where: isManager.officialRoles.some, select: { sport: { select: { nameTh: true } } }, take: 1 } }, orderBy: { university: { code: "asc" } }, take: 20 }),
        // One sample athlete per university keeps the list short.
        prisma.person.findMany({ where: { deletedAt: null, NOT: isManager, registrations: { some: { deletedAt: null, status: { notIn: ["APPLIED", "REJECTED"] } } } }, select: personSelect, distinct: ["universityId"], orderBy: [{ university: { code: "asc" } }, { email: { sort: "asc", nulls: "last" } }, { lastName: "asc" }] }),
      ])
    : [[], []];
  const personGroups = [
    { title: "ผู้จัดการทีม", info: "TEAM_MANAGER" as const, icon: Users, list: managers.map((p) => ({ ...p, note: p.officialRoles[0]?.sport.nameTh })) },
    { title: "นักกีฬา", info: "ATHLETE" as const, icon: UserRound, list: athletes.map((p) => ({ ...p, note: undefined })) },
  ];

  return (
    <div className={styles.page}>
      <section className={styles.hero} aria-label="ข้อมูลการแข่งขัน">
        <div className={styles.heroTop}>
          <LogoMark size={72} />
          <LogoWordmark />
        </div>
        <div className={styles.heroBody}>
          <span className={styles.kicker}>
            <Trophy size={16} /> ระบบลงทะเบียนการแข่งขัน
          </span>
          <h2 className={styles.heroTitle}>
            TAKASILA GAMES <span>2027</span>
          </h2>
          <p className={styles.heroText}>
            การแข่งขันกีฬามหาวิทยาลัยราชภัฏกลุ่มภาคตะวันออกเฉียงเหนือ
            <br />
            เจ้าภาพ มหาวิทยาลัยราชภัฏมหาสารคาม
          </p>
        </div>
        <div className={styles.heroFacts}>
          <div className={styles.fact}>
            <span className={styles.factNum}>11</span>
            <span className={styles.factLabel}>มหาวิทยาลัย</span>
          </div>
          <div className={styles.fact}>
            <span className={styles.factNum}>21</span>
            <span className={styles.factLabel}>ชนิดกีฬา</span>
          </div>
          <div className={styles.fact}>
            <span className={styles.factNum}>1</span>
            <span className={styles.factLabel}>ภาคตะวันออกเฉียงเหนือ</span>
          </div>
        </div>
      </section>

      <section className={styles.panel}>
        <div className={styles.mobileBrand}>
          <LogoMark size={44} />
          <LogoWordmark />
        </div>
        <div className={styles.card} style={quick ? { maxWidth: 520 } : undefined}>
          <div className={styles.cardHead}>
            <LogoMark size={120} />
            <h1>เข้าสู่ระบบ</h1>
            <p className="muted small">สำหรับผู้ดูแลระบบ ผู้บันทึกสกอร์ ผู้ประสานงานมหาวิทยาลัย ผู้จัดการทีม และนักกีฬา</p>
          </div>
          {quick ? (
            <form action={quickLoginAction} className="stack" style={{ gap: 8 }}>
              <div className="alert alert-warning small">โหมดทดสอบ: กดเลือกบัญชีเพื่อเข้าสู่ระบบทันที (ไม่ต้องใช้รหัสผ่าน)</div>
              {QUICK_GROUPS.map((g) => {
                const list = accounts.filter((a) => (g.roles as readonly string[]).includes(a.role));
                if (list.length === 0) return null;
                return (
                  <div key={g.title} className="stack" style={{ gap: 6 }}>
                    <span className="small muted" style={{ fontWeight: 600, marginTop: 6 }}>{g.title}<RoleInfo roles={[g.info]} /></span>
                    {list.map((a) => (
                      <button key={a.username} type="submit" name="username" value={a.username} className={`btn btn-block ${g.className}`} style={{ justifyContent: "flex-start" }}>
                        <g.icon size={16} />
                        {a.role === "ADMIN" ? "ผู้ดูแลระบบส่วนกลาง" : (a.university?.nameTh ?? a.displayName)}
                        <span className="mono small" style={{ marginLeft: "auto", opacity: 0.8 }}>{a.username}</span>
                      </button>
                    ))}
                  </div>
                );
              })}
              {personGroups.map((g) => g.list.length > 0 && (
                <div key={g.title} className="stack" style={{ gap: 6 }}>
                  <span className="small muted" style={{ fontWeight: 600, marginTop: 6 }}>{g.title}<RoleInfo roles={[g.info]} /></span>
                  {g.list.map((p) => (
                    <button key={p.id} type="submit" name="personId" value={p.id} className="btn btn-block" style={{ justifyContent: "flex-start" }}>
                      <g.icon size={16} />
                      {p.prefix}{p.firstName} {p.lastName}
                      <span className="small" style={{ marginLeft: "auto", opacity: 0.8 }}>{[p.university.shortName, p.note].filter(Boolean).join(" · ")}</span>
                    </button>
                  ))}
                </div>
              ))}
            </form>
          ) : (
            <LoginForm />
          )}
          <div className="stack" style={{ gap: 8, marginTop: 18, paddingTop: 16, borderTop: "1px solid var(--c-border)" }}>
            <span className="small muted" style={{ fontWeight: 600 }}>นักกีฬา / ผู้จัดการทีม<RoleInfo roles={["ATHLETE", "TEAM_MANAGER"]} /></span>
            {typeof googleError === "string" && GOOGLE_MESSAGE[googleError] && <div className="alert alert-danger small" role="alert">{GOOGLE_MESSAGE[googleError]}</div>}
            {isGoogleLoginConfigured() ? (
              <a href="/api/auth/google" className="btn btn-block" style={{ gap: 10 }}>
                <GoogleMark /> เข้าสู่ระบบด้วย Google
              </a>
            ) : (
              <p className="small muted">การเข้าสู่ระบบด้วย Google จะเปิดใช้งานเร็ว ๆ นี้</p>
            )}
            <span className="small muted">ใช้อีเมล Google ที่ตัวแทนมหาวิทยาลัยบันทึกไว้ หรือที่กรอกตอนลงทะเบียน</span>
          </div>
          <nav className="row" style={{ gap: 8, marginTop: 16, justifyContent: "center" }} aria-label="สำหรับบุคคลทั่วไป">
            <Link href="/backend/live" className="btn btn-sm btn-ghost"><Tv size={15} /> ผลสด</Link>
            <Link href="/backend/live/streams" className="btn btn-sm btn-ghost"><MonitorPlay size={15} /> ถ่ายทอดสด</Link>
            <Link href="/backend/live/medals" className="btn btn-sm btn-ghost"><Trophy size={15} /> ตารางเหรียญ</Link>
          </nav>
          <p className={styles.cardFoot}>
            บัญชีผู้ใช้งานออกโดยผู้ดูแลระบบส่วนกลางเท่านั้น
            <br />
            หากลืมรหัสผ่าน กรุณาติดต่อฝ่ายลงทะเบียน มหาวิทยาลัยราชภัฏมหาสารคาม
          </p>
        </div>
      </section>
    </div>
  );
}
