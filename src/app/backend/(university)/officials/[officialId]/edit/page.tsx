import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireUniversity } from "@/lib/auth";
import { uuidSchema } from "@/lib/validations/common";
import { fullName } from "@/lib/labels";
import { maskNationalId } from "@/lib/thai-id";
import { canUniversityModify } from "@/lib/permissions";
import { getOfficial, getOfficialSportOptions } from "@/services/official.service";
import { updateOfficialAction } from "@/features/officials/actions";
import { OfficialForm } from "@/features/officials/OfficialForm";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "แก้ไขผู้ควบคุมทีม / ผู้ฝึกสอน" };

export default async function EditOfficialPage({ params }: { params: Promise<{ officialId: string }> }) {
  const { officialId } = await params;
  if (!uuidSchema.safeParse(officialId).success) notFound();
  const { universityId } = await requireUniversity();
  const [o, sports] = await Promise.all([getOfficial(universityId, officialId), getOfficialSportOptions(universityId)]);
  if (!o) notFound();
  if (!canUniversityModify(o.status)) redirect(`/backend/officials/${o.id}`);

  return (
    <>
      <PageHeader
        title="แก้ไขข้อมูล"
        description={fullName(o.person)}
        breadcrumbs={[{ label: "ผู้ควบคุมทีม / ผู้ฝึกสอน", href: "/backend/officials" }, { label: fullName(o.person), href: `/backend/officials/${o.id}` }, { label: "แก้ไข" }]}
      />
      <OfficialForm
        action={updateOfficialAction.bind(null, o.id)}
        sports={sports}
        cancelHref={`/backend/officials/${o.id}`}
        defaults={{
          id: o.person.id,
          sportId: o.sportId,
          position: o.position,
          prefix: o.person.prefix,
          firstName: o.person.firstName,
          lastName: o.person.lastName,
          gender: o.person.gender,
          birthDate: o.person.birthDate ? o.person.birthDate.toISOString().slice(0, 10) : undefined,
          phone: o.person.phone,
          maskedNationalId: maskNationalId(o.person.nationalIdLast4),
          photoUrl: o.person.photoDocumentId ? `/api/files/${o.person.photoDocumentId}` : null,
        }}
      />
    </>
  );
}
