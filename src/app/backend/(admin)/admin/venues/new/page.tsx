import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { listSportOptions } from "@/services/admin/venue.service";
import { saveVenueAction } from "@/features/admin/actions";
import { VenueForm } from "@/features/admin/VenueForm";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "เพิ่มสนามแข่งขัน" };

export default async function NewVenuePage() {
  await requireAdmin();
  const sports = await listSportOptions();
  return (
    <>
      <PageHeader homeHref="/backend/admin" title="เพิ่มสนามแข่งขัน" breadcrumbs={[{ label: "จัดการสนามแข่งขัน", href: "/backend/admin/venues" }, { label: "เพิ่ม" }]} />
      <VenueForm action={saveVenueAction.bind(null, null)} sports={sports} />
    </>
  );
}
