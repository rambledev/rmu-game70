import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { requirePerson } from "@/lib/auth";
import { calculateAge, formatThaiDate, fullName, GENDER_LABEL, POSITION_LABEL } from "@/lib/labels";
import { maskNationalId } from "@/lib/thai-id";
import { getMyProfile } from "@/services/person-portal.service";
import { PageHeader } from "@/components/layout/PageHeader";
import { PersonAvatar } from "@/components/ui/PersonAvatar";
import { StatusBadge } from "@/components/ui/StatusBadge";

export const metadata: Metadata = { title: "ข้อมูลส่วนตัว" };

export default async function MyProfilePage() {
  const ctx = await requirePerson("ATHLETE");
  const me = await getMyProfile(ctx);
  if (!me) notFound();
  return (
    <>
      <PageHeader title="ข้อมูลส่วนตัว" description={me.university.nameTh} actions={<Link href="/backend/me/matches" className="btn btn-primary"><CalendarDays size={16} /> โปรแกรมและผลการแข่งขันของฉัน</Link>} />
      <div className="grid grid-2" style={{ alignItems: "start" }}>
        <section className="card card-pad stack" style={{ alignItems: "center", textAlign: "center" }}>
          <PersonAvatar photoId={me.photoDocumentId} name={fullName(me)} large />
          <h2>{fullName(me)}</h2>
          <dl className="dl" style={{ alignSelf: "stretch", textAlign: "left" }}>
            <dt>มหาวิทยาลัย</dt>
            <dd>{me.university.nameTh}</dd>
            <dt>เลขประจำตัวประชาชน</dt>
            <dd className="mono">{maskNationalId(me.nationalIdLast4)}</dd>
            <dt>เพศ</dt>
            <dd>{GENDER_LABEL[me.gender]}</dd>
            <dt>วันเกิด</dt>
            <dd>{formatThaiDate(me.birthDate)}{me.birthDate ? ` (${calculateAge(me.birthDate) ?? "-"} ปี)` : ""}</dd>
            <dt>เบอร์โทรศัพท์</dt>
            <dd>{me.phone ?? "-"}</dd>
            <dt>อีเมลเข้าสู่ระบบ</dt>
            <dd>{me.email ?? "-"}</dd>
          </dl>
          <p className="small muted">หากข้อมูลไม่ถูกต้อง กรุณาติดต่อตัวแทนมหาวิทยาลัยของท่านเพื่อแก้ไข</p>
        </section>
        <section className="card">
          <div className="card-header">
            <h2>รายการแข่งขันที่ลงทะเบียน ({me.registrations.length})</h2>
          </div>
          {me.registrations.length === 0 ? (
            <p className="card-body muted">ยังไม่มีรายการที่ลงทะเบียน</p>
          ) : (
            <ul className="stack card-body" style={{ listStyle: "none", margin: 0, gap: 12 }}>
              {me.registrations.map((r) => (
                <li key={r.id} className="row-between">
                  <span>
                    <strong>{r.entry.sportEvent.sport.nameTh}</strong> · {r.entry.sportEvent.nameTh}
                    {r.reviewNote && <span className="small muted" style={{ display: "block" }}>หมายเหตุ: {r.reviewNote}</span>}
                  </span>
                  <StatusBadge status={r.status} />
                </li>
              ))}
            </ul>
          )}
          {me.officialRoles.length > 0 && (
            <div className="card-footer small">ตำแหน่งในทีม: {me.officialRoles.map((o) => `${POSITION_LABEL[o.position]} (${o.sport.nameTh})`).join(", ")}</div>
          )}
        </section>
      </div>
    </>
  );
}
