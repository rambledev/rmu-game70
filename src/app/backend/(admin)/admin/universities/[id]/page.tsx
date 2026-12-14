import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { uuidSchema } from "@/lib/validations/common";
import { getUniversity } from "@/services/admin/organization.service";
import { saveUniversityAction } from "@/features/admin/actions";
import { UniversityForm } from "@/features/admin/UniversityForm";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "แก้ไขมหาวิทยาลัย" };

export default async function EditUniversityPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const u = await getUniversity(id);
  if (!u) notFound();
  return (
    <>
      <PageHeader homeHref="/backend/admin" title={u.nameTh} breadcrumbs={[{ label: "จัดการมหาวิทยาลัย", href: "/backend/admin/universities" }, { label: u.code }]} />
      <UniversityForm action={saveUniversityAction.bind(null, u.id)} defaults={u} />
    </>
  );
}
