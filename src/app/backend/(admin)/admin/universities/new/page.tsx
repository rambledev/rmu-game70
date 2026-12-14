import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { saveUniversityAction } from "@/features/admin/actions";
import { UniversityForm } from "@/features/admin/UniversityForm";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "เพิ่มมหาวิทยาลัย" };

export default async function NewUniversityPage() {
  await requireAdmin();
  return (
    <>
      <PageHeader homeHref="/backend/admin" title="เพิ่มมหาวิทยาลัย" breadcrumbs={[{ label: "จัดการมหาวิทยาลัย", href: "/backend/admin/universities" }, { label: "เพิ่ม" }]} />
      <UniversityForm action={saveUniversityAction.bind(null, null)} />
    </>
  );
}
