import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Trash2, XCircle } from "lucide-react";
import { requireUniversity } from "@/lib/auth";
import { uuidSchema } from "@/lib/validations/common";
import { calculateAge, DOCUMENT_TYPE_LABEL, formatThaiDate, fullName, GENDER_LABEL, POSITION_LABEL } from "@/lib/labels";
import { maskNationalId } from "@/lib/thai-id";
import { canUniversityModify } from "@/lib/permissions";
import { getAthlete } from "@/services/athlete.service";
import { cancelRegistrationAction, deleteAthleteAction, setPersonEmailAction } from "@/features/athletes/actions";
import { LoginEmailForm } from "@/features/athletes/LoginEmailForm";
import { PageHeader } from "@/components/layout/PageHeader";
import { ActionForm } from "@/components/forms/ActionForm";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PersonAvatar } from "@/components/ui/PersonAvatar";

export const metadata: Metadata = { title: "รายละเอียดนักกีฬา" };

export default async function AthleteDetailPage({ params }: { params: Promise<{ personId: string }> }) {
  const { personId } = await params;
  if (!uuidSchema.safeParse(personId).success) notFound();
  const { universityId } = await requireUniversity();
  const person = await getAthlete(universityId, personId);
  if (!person || person.registrations.length === 0) notFound();

  const locked = person.registrations.some((r) => r.status === "APPROVED") || person.officialRoles.some((o) => o.status === "APPROVED");
  const allModifiable = person.registrations.every((r) => canUniversityModify(r.status));

  return (
    <>
      <PageHeader
        title={fullName(person)}
        description="รายละเอียดนักกีฬาและรายการแข่งขันที่สมัคร"
        breadcrumbs={[{ label: "รายชื่อนักกีฬา", href: "/backend/athletes" }, { label: fullName(person) }]}
        actions={
          <>
            {!locked && (
              <Link href={`/backend/athletes/${person.id}/edit`} className="btn btn-primary">
                <Pencil size={16} /> แก้ไขข้อมูล
              </Link>
            )}
            {allModifiable && (
              <ActionForm action={deleteAthleteAction.bind(null, person.id)}>
                <ConfirmButton title="ลบนักกีฬา" message={`ต้องการลบ ${fullName(person)} ออกจากทุกรายการแข่งขันใช่หรือไม่?`} confirmText="ลบนักกีฬา">
                  <Trash2 size={16} /> ลบนักกีฬา
                </ConfirmButton>
              </ActionForm>
            )}
          </>
        }
      />

      {locked && <div className="alert alert-info" style={{ marginBottom: 16 }}>ข้อมูลบุคคลนี้ได้รับการอนุมัติแล้วบางรายการ หากต้องการแก้ไขข้อมูลส่วนบุคคล กรุณาติดต่อผู้ดูแลระบบ</div>}

      <div className="grid-aside">
        <section className="card card-pad stack" style={{ alignItems: "center", textAlign: "center", alignSelf: "start" }}>
          <PersonAvatar photoId={person.photoDocumentId} name={person.firstName} large />
          <h2>{fullName(person)}</h2>
          <span className="muted small">{person.university.nameTh}</span>
          <hr className="divider" style={{ width: "100%" }} />
          <dl className="dl" style={{ textAlign: "left", width: "100%", gridTemplateColumns: "110px 1fr" }}>
            <dt>เลขบัตรประชาชน</dt>
            <dd className="mono">{maskNationalId(person.nationalIdLast4)}</dd>
            <dt>เพศ</dt>
            <dd>{GENDER_LABEL[person.gender]}</dd>
            <dt>วันเกิด</dt>
            <dd>{formatThaiDate(person.birthDate)}</dd>
            <dt>อายุ</dt>
            <dd>{calculateAge(person.birthDate) ?? "-"} ปี</dd>
            <dt>โทรศัพท์</dt>
            <dd>{person.phone ?? "-"}</dd>
            <dt>ยินยอม (PDPA)</dt>
            <dd>{person.consentAt ? formatThaiDate(person.consentAt, true) : "-"}</dd>
            {person.documents.length > 0 && (
              <>
                <dt>เอกสาร</dt>
                <dd className="stack" style={{ gap: 4 }}>
                  {person.documents.map((d) => (
                    <a key={d.id} href={`/api/files/${d.id}`} target="_blank" rel="noopener noreferrer">
                      {DOCUMENT_TYPE_LABEL[d.type]}
                    </a>
                  ))}
                </dd>
              </>
            )}
            {person.officialRoles.length > 0 && (
              <>
                <dt>ตำแหน่งอื่น</dt>
                <dd>{person.officialRoles.map((o) => `${POSITION_LABEL[o.position]} (${o.sport.nameTh})`).join(", ")}</dd>
              </>
            )}
          </dl>
          <div style={{ alignSelf: "stretch", textAlign: "left", borderTop: "1px solid var(--c-border)", paddingTop: 14 }}>
            <LoginEmailForm action={setPersonEmailAction.bind(null, person.id, `/backend/athletes/${person.id}`)} email={person.email} who="นักกีฬา" />
          </div>
        </section>

        <section className="card" style={{ alignSelf: "start" }}>
          <div className="card-header">
            <h2>รายการแข่งขันที่สมัคร ({person.registrations.length})</h2>
          </div>
          <div className="table-wrap">
            <table className="table table-stack">
              <thead>
                <tr>
                  <th>ชนิดกีฬา</th>
                  <th>รายการ</th>
                  <th>สถานะ</th>
                  <th>วันที่สมัคร</th>
                  <th className="text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {person.registrations.map((r) => (
                  <tr key={r.id}>
                    <td data-label="ชนิดกีฬา" className="cell-title">
                      {r.entry.sportEvent.sport.nameTh}
                    </td>
                    <td data-label="รายการ">{r.entry.sportEvent.nameTh}</td>
                    <td data-label="สถานะ">
                      <div className="stack" style={{ gap: 4 }}>
                        <StatusBadge status={r.status} />
                        {r.reviewNote && <span className="small" style={{ color: "#6e4100" }}>เหตุผล: {r.reviewNote}</span>}
                      </div>
                    </td>
                    <td data-label="วันที่สมัคร" className="nowrap">
                      {formatThaiDate(r.createdAt)}
                    </td>
                    <td className="text-right" data-label="">
                      {canUniversityModify(r.status) ? (
                        <ActionForm action={cancelRegistrationAction}>
                          <input type="hidden" name="registrationId" value={r.id} />
                          <ConfirmButton
                            className="btn btn-danger btn-sm"
                            title="ยกเลิกการลงทะเบียน"
                            message={`ต้องการยกเลิกการลงทะเบียนรายการ ${r.entry.sportEvent.sport.nameTh} - ${r.entry.sportEvent.nameTh} ใช่หรือไม่?`}
                            confirmText="ยกเลิกการลงทะเบียน"
                          >
                            <XCircle size={14} /> ยกเลิก
                          </ConfirmButton>
                        </ActionForm>
                      ) : (
                        <span className="small muted">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
