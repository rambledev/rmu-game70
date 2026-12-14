import type { Metadata } from "next";
import { requireUniversity } from "@/lib/auth";
import { listSportsForUniversity } from "@/services/entry.service";
import { PageHeader } from "@/components/layout/PageHeader";
import { SportsTable } from "@/features/registration/SportsTable";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = { title: "กีฬาที่เปิดแข่งขัน" };

export default async function SportsPage() {
  const { universityId } = await requireUniversity();
  const { sports } = await listSportsForUniversity(universityId);

  return (
    <>
      <PageHeader
        title="กีฬาที่เปิดแข่งขัน"
        description="เลือกชนิดกีฬาเพื่อดูรายการแข่งขันย่อยและส่งรายการเข้าร่วม"
        breadcrumbs={[{ label: "กีฬาที่เปิดแข่งขัน" }]}
      />
      <section className="card">
        {sports.length === 0 ? (
          <EmptyState title="ยังไม่มีชนิดกีฬาในระบบ" />
        ) : (
          <SportsTable sports={sports} />
        )}
      </section>
    </>
  );
}
