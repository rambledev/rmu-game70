import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { uuidSchema } from "@/lib/validations/common";
import { getVenue, listSportOptions } from "@/services/admin/venue.service";
import { saveVenueAction } from "@/features/admin/actions";
import { VenueForm } from "@/features/admin/VenueForm";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "แก้ไขสนามแข่งขัน" };

export default async function EditVenuePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const [v, sports] = await Promise.all([getVenue(id), listSportOptions()]);
  if (!v) notFound();
  return (
    <>
      <PageHeader homeHref="/backend/admin" title={v.name} breadcrumbs={[{ label: "จัดการสนามแข่งขัน", href: "/backend/admin/venues" }, { label: "แก้ไข" }]} />
      <VenueForm action={saveVenueAction.bind(null, v.id)} sports={sports} defaults={v} />
    </>
  );
}
