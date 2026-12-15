import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { saveNewsAction } from "@/features/admin/actions";
import { NewsForm } from "@/features/admin/NewsForm";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "เพิ่มข่าว" };

export default async function NewNewsPage() {
  await requireAdmin();
  return (
    <>
      <PageHeader homeHref="/backend/admin" title="เพิ่มข่าว" breadcrumbs={[{ label: "จัดการข่าว", href: "/backend/admin/news" }, { label: "เพิ่มข่าว" }]} />
      <NewsForm action={saveNewsAction.bind(null, null)} />
    </>
  );
}
