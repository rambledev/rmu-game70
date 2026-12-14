import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireUniversity } from "@/lib/auth";
import { uuidSchema } from "@/lib/validations/common";
import { fullName, type ReviewStatusKey } from "@/lib/labels";
import { maskNationalId } from "@/lib/thai-id";
import { getAthlete, getRegistrationOptions } from "@/services/athlete.service";
import { updateAthleteAction } from "@/features/athletes/actions";
import { AthleteForm } from "@/features/athletes/AthleteForm";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "แก้ไขข้อมูลนักกีฬา" };

export default async function EditAthletePage({ params }: { params: Promise<{ personId: string }> }) {
  const { personId } = await params;
  if (!uuidSchema.safeParse(personId).success) notFound();
  const { universityId } = await requireUniversity();
  const [person, options] = await Promise.all([getAthlete(universityId, personId), getRegistrationOptions(universityId)]);
  if (!person || person.registrations.length === 0) notFound();
  const locked = person.registrations.some((r) => r.status === "APPROVED") || person.officialRoles.some((o) => o.status === "APPROVED");
  if (locked) redirect(`/backend/athletes/${person.id}`);

  const current: Record<string, ReviewStatusKey> = Object.fromEntries(person.registrations.map((r) => [r.entryId, r.status]));

  return (
    <>
      <PageHeader
        title="แก้ไขข้อมูลนักกีฬา"
        description={fullName(person)}
        breadcrumbs={[{ label: "รายชื่อนักกีฬา", href: "/backend/athletes" }, { label: fullName(person), href: `/backend/athletes/${person.id}` }, { label: "แก้ไข" }]}
      />
      <AthleteForm
        action={updateAthleteAction.bind(null, person.id)}
        options={options}
        current={current}
        cancelHref={`/backend/athletes/${person.id}`}
        defaults={{
          id: person.id,
          prefix: person.prefix,
          firstName: person.firstName,
          lastName: person.lastName,
          gender: person.gender,
          birthDate: person.birthDate ? person.birthDate.toISOString().slice(0, 10) : undefined,
          phone: person.phone,
          maskedNationalId: maskNationalId(person.nationalIdLast4),
          photoUrl: person.photoDocumentId ? `/api/files/${person.photoDocumentId}` : null,
        }}
      />
    </>
  );
}
