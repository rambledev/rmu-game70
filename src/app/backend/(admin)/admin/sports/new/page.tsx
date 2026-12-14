import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { saveSportAction } from "@/features/admin/actions";
import { SportForm } from "@/features/admin/SportForms";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "เพิ่มชนิดกีฬา" };

export default async function NewSportPage() {
  await requireAdmin();
  return (
    <>
      <PageHeader homeHref="/backend/admin" title="เพิ่มชนิดกีฬา" breadcrumbs={[{ label: "จัดการชนิดกีฬา", href: "/backend/admin/sports" }, { label: "เพิ่ม" }]} />
      <SportForm action={saveSportAction.bind(null, null)} cancelHref="/backend/admin/sports" />
    </>
  );
}
