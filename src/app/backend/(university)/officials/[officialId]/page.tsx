import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { requireUniversity } from "@/lib/auth";
import { uuidSchema } from "@/lib/validations/common";
import { formatThaiDate, fullName, GENDER_LABEL, POSITION_LABEL, calculateAge } from "@/lib/labels";
import { maskNationalId } from "@/lib/thai-id";
import { canUniversityModify } from "@/lib/permissions";
import { getOfficial } from "@/services/official.service";
import { deleteOfficialAction } from "@/features/officials/actions";
import { PageHeader } from "@/components/layout/PageHeader";
import { ActionForm } from "@/components/forms/ActionForm";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { setPersonEmailAction } from "@/features/athletes/actions";
import { LoginEmailForm } from "@/features/athletes/LoginEmailForm";
import { PersonAvatar } from "@/components/ui/PersonAvatar";

export const metadata: Metadata = { title: "รายละเอียดผู้ควบคุมทีม" };

export default async function OfficialDetailPage({ params }: { params: Promise<{ officialId: string }> }) {
  const { officialId } = await params;
  if (!uuidSchema.safeParse(officialId).success) notFound();
  const { universityId } = await requireUniversity();
  const o = await getOfficial(universityId, officialId);
  if (!o) notFound();
  const editable = canUniversityModify(o.status);
  const personApproved = o.person.registrations.some((r) => r.status === "APPROVED") || o.person.officialRoles.some((r) => r.status === "APPROVED");

  return (
    <>
      <PageHeader
        title={fullName(o.person)}
        description={`${POSITION_LABEL[o.position]} · ${o.sport.nameTh}`}
        breadcrumbs={[{ label: "ผู้ควบคุมทีม / ผู้ฝึกสอน", href: "/backend/officials" }, { label: fullName(o.person) }]}
        actions={
          editable && (
            <>
              {!personApproved && (
                <Link href={`/backend/officials/${o.id}/edit`} className="btn btn-primary">
                  <Pencil size={16} /> แก้ไขข้อมูล
                </Link>
              )}
              <ActionForm action={deleteOfficialAction.bind(null, o.id)}>
                <ConfirmButton title="ลบรายชื่อ" message={`ต้องการลบ ${fullName(o.person)} ตำแหน่ง${POSITION_LABEL[o.position]} (${o.sport.nameTh}) ใช่หรือไม่?`} confirmText="ลบรายชื่อ">
                  <Trash2 size={16} /> ลบ
                </ConfirmButton>
              </ActionForm>
            </>
          )
        }
      />
      <div className="grid-aside">
        <section className="card card-pad stack" style={{ alignItems: "center", textAlign: "center" }}>
          <PersonAvatar photoId={o.person.photoDocumentId} name={o.person.firstName} large />
          <h2>{fullName(o.person)}</h2>
          <span className="badge badge-primary badge-plain">{POSITION_LABEL[o.position]}</span>
          <StatusBadge status={o.status} />
          {o.reviewNote && <div className="alert alert-warning small" style={{ textAlign: "left" }}>เหตุผล: {o.reviewNote}</div>}
        </section>
        <section className="card">
          <div className="card-header">
            <h2>ข้อมูลรายละเอียด</h2>
          </div>
          <div className="card-body">
            <dl className="dl">
              <dt>มหาวิทยาลัย</dt>
              <dd>{o.university.nameTh}</dd>
              <dt>ชนิดกีฬา</dt>
              <dd>{o.sport.nameTh}</dd>
              <dt>ตำแหน่ง</dt>
              <dd>{POSITION_LABEL[o.position]}</dd>
              <dt>เลขประจำตัวประชาชน</dt>
              <dd className="mono">{maskNationalId(o.person.nationalIdLast4)}</dd>
              <dt>เพศ</dt>
              <dd>{GENDER_LABEL[o.person.gender]}</dd>
              <dt>วันเกิด / อายุ</dt>
              <dd>
                {formatThaiDate(o.person.birthDate)} {o.person.birthDate ? `(${calculateAge(o.person.birthDate)} ปี)` : ""}
              </dd>
              <dt>เบอร์โทรศัพท์</dt>
              <dd>{o.person.phone ?? "-"}</dd>
              <dt>วันที่ลงทะเบียน</dt>
              <dd>{formatThaiDate(o.createdAt, true)}</dd>
              {o.person.officialRoles.length > 1 && (
                <>
                  <dt>ตำแหน่งอื่น</dt>
                  <dd>
                    {o.person.officialRoles
                      .filter((r) => r.id !== o.id)
                      .map((r) => `${POSITION_LABEL[r.position]} (${r.sport.nameTh})`)
                      .join(", ")}
                  </dd>
                </>
              )}
              {o.person.registrations.length > 0 && (
                <>
                  <dt>สมัครเป็นนักกีฬา</dt>
                  <dd>{o.person.registrations.map((r) => `${r.entry.sportEvent.sport.nameTh} - ${r.entry.sportEvent.nameTh}`).join(", ")}</dd>
                </>
              )}
            </dl>
            <div style={{ borderTop: "1px solid var(--c-border)", paddingTop: 14, marginTop: 14 }}>
              <LoginEmailForm action={setPersonEmailAction.bind(null, o.person.id, `/backend/officials/${o.id}`)} email={o.person.email} who={o.position === "TEAM_MANAGER" ? "ผู้จัดการทีม" : "บุคคลนี้"} />
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
