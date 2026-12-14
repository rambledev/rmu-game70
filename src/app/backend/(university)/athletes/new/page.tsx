import type { Metadata } from "next";
import { requireUniversity } from "@/lib/auth";
import { getRegistrationOptions } from "@/services/athlete.service";
import { createAthleteAction } from "@/features/athletes/actions";
import { AthleteForm } from "@/features/athletes/AthleteForm";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "เพิ่มนักกีฬา" };

export default async function NewAthletePage() {
  const { universityId } = await requireUniversity();
  const options = await getRegistrationOptions(universityId);
  return (
    <>
      <PageHeader title="เพิ่มนักกีฬา" breadcrumbs={[{ label: "รายชื่อนักกีฬา", href: "/backend/athletes" }, { label: "เพิ่มนักกีฬา" }]} />
      <AthleteForm action={createAthleteAction} options={options} cancelHref="/backend/athletes" />
    </>
  );
}
