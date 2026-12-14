import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { uuidSchema } from "@/lib/validations/common";
import { getFilterOptions } from "@/services/admin/review.service";
import { saveEventAction } from "@/features/admin/actions";
import { EventForm } from "@/features/admin/SportForms";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "เพิ่มรายการแข่งขัน" };

export default async function NewEventPage({ searchParams }: { searchParams: Promise<{ sport?: string }> }) {
  await requireAdmin();
  const { sport } = await searchParams;
  const sportId = uuidSchema.safeParse(sport).success ? sport : undefined;
  const { sports } = await getFilterOptions();
  return (
    <>
      <PageHeader homeHref="/backend/admin" title="เพิ่มรายการแข่งขัน" breadcrumbs={[{ label: "จัดการรายการแข่งขัน", href: "/backend/admin/events" }, { label: "เพิ่ม" }]} />
      <EventForm action={saveEventAction.bind(null, null)} sports={sports} defaults={{ sportId }} cancelHref={sportId ? `/backend/admin/sports/${sportId}` : "/backend/admin/events"} />
    </>
  );
}
