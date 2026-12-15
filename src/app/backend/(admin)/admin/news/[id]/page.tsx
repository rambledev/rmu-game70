import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { uuidSchema } from "@/lib/validations/common";
import { getNews } from "@/services/admin/news.service";
import { saveNewsAction } from "@/features/admin/actions";
import { NewsForm } from "@/features/admin/NewsForm";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "แก้ไขข่าว" };

export default async function EditNewsPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const n = await getNews(id);
  if (!n) notFound();
  return (
    <>
      <PageHeader homeHref="/backend/admin" title="แก้ไขข่าว" breadcrumbs={[{ label: "จัดการข่าว", href: "/backend/admin/news" }, { label: "แก้ไข" }]} />
      <NewsForm action={saveNewsAction.bind(null, n.id)} defaults={n} />
    </>
  );
}
