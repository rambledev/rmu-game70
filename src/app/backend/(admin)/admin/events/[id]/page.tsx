import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { uuidSchema } from "@/lib/validations/common";
import { getEventAdmin } from "@/services/admin/sport-admin.service";
import { getFilterOptions } from "@/services/admin/review.service";
import { saveEventAction } from "@/features/admin/actions";
import { EventForm } from "@/features/admin/SportForms";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "แก้ไขรายการแข่งขัน" };

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const [ev, { sports }] = await Promise.all([getEventAdmin(id), getFilterOptions()]);
  if (!ev) notFound();
  return (
    <>
      <PageHeader
        homeHref="/backend/admin"
        title={`${ev.sport.nameTh} · ${ev.nameTh}`}
        breadcrumbs={[{ label: "จัดการชนิดกีฬา", href: "/backend/admin/sports" }, { label: ev.sport.nameTh, href: `/backend/admin/sports/${ev.sportId}` }, { label: ev.code }]}
      />
      <EventForm action={saveEventAction.bind(null, ev.id)} sports={sports} defaults={ev} cancelHref={`/backend/admin/sports/${ev.sportId}`} />
    </>
  );
}
