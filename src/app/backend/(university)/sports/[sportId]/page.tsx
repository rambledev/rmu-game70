import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Info } from "lucide-react";
import { requireUniversity } from "@/lib/auth";
import { uuidSchema } from "@/lib/validations/common";
import { getSportForUniversity } from "@/services/entry.service";
import { saveSportSelectionAction } from "@/features/registration/actions";
import { SportSelectionForm } from "@/features/registration/SportSelectionForm";
import { PageHeader } from "@/components/layout/PageHeader";
import { OpenBadge } from "@/components/ui/StatusBadge";

export const metadata: Metadata = { title: "ส่งรายการแข่งขัน" };

export default async function SportDetailPage({ params }: { params: Promise<{ sportId: string }> }) {
  const { sportId } = await params;
  if (!uuidSchema.safeParse(sportId).success) notFound();
  const { universityId } = await requireUniversity();
  const sport = await getSportForUniversity(universityId, sportId);
  if (!sport) notFound();

  return (
    <>
      <PageHeader
        title={sport.nameTh}
        description={sport.description ?? undefined}
        breadcrumbs={[{ label: "กีฬาที่เปิดแข่งขัน", href: "/backend/sports" }, { label: sport.nameTh }]}
        actions={<OpenBadge open={sport.isOpen} />}
      />
      <div className="stack">
        <div className="alert alert-info">
          <Info size={18} />
          <span>
            เลือกรายการที่ต้องการส่งเข้าร่วมแข่งขัน แล้วกด “บันทึก” — รายการที่บันทึกจะมีสถานะ “ฉบับร่าง” จนกว่าจะเพิ่มนักกีฬาครบและกด “ส่งรายการ” ที่หน้าตรวจสอบรายการที่ส่ง
            {sport.maxEventsPerAthlete ? ` · นักกีฬา 1 คนสมัครได้ไม่เกิน ${sport.maxEventsPerAthlete} รายการในชนิดกีฬานี้` : ""}
          </span>
        </div>
        <SportSelectionForm action={saveSportSelectionAction.bind(null, sport.id)} events={sport.events} sportOpen={sport.isOpen} />
      </div>
    </>
  );
}
