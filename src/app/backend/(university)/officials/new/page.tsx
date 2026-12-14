import type { Metadata } from "next";
import { requireUniversity } from "@/lib/auth";
import { getOfficialSportOptions } from "@/services/official.service";
import { createOfficialAction } from "@/features/officials/actions";
import { OfficialForm } from "@/features/officials/OfficialForm";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "เพิ่มผู้ควบคุมทีม / ผู้ฝึกสอน" };

export default async function NewOfficialPage() {
  const { universityId } = await requireUniversity();
  const sports = await getOfficialSportOptions(universityId);
  return (
    <>
      <PageHeader title="เพิ่มผู้ควบคุมทีม / ผู้ฝึกสอน" breadcrumbs={[{ label: "ผู้ควบคุมทีม / ผู้ฝึกสอน", href: "/backend/officials" }, { label: "เพิ่มรายชื่อ" }]} />
      <OfficialForm action={createOfficialAction} sports={sports} cancelHref="/backend/officials" />
    </>
  );
}
