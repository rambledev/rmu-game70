import type { Metadata } from "next";
import Link from "next/link";
import { Pencil, Plus } from "lucide-react";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { listEventsAdmin } from "@/services/admin/sport-admin.service";
import { EVENT_FORMAT_LABEL, EVENT_GENDER_LABEL } from "@/lib/labels";
import { getFilterOptions } from "@/services/admin/review.service";
import { PageHeader } from "@/components/layout/PageHeader";
import { FilterBar } from "@/components/tables/FilterBar";
import { OpenBadge } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata: Metadata = { title: "จัดการรายการแข่งขัน" };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminEventsPage({ searchParams }: { searchParams: SP }) {
  await requireAdmin();
  const raw = await searchParams;
  const f = z
    .object({ q: z.string().trim().max(100).optional().catch(undefined), sport: z.uuid().optional().catch(undefined) })
    .parse({ q: raw.q || undefined, sport: raw.sport || undefined });
  const [events, { sports }] = await Promise.all([listEventsAdmin(f), getFilterOptions()]);

  return (
    <>
      <PageHeader
        homeHref="/backend/admin"
        title="จัดการรายการแข่งขัน"
        description={`รายการแข่งขันย่อยทั้งหมด ${events.length} รายการ`}
        breadcrumbs={[{ label: "จัดการรายการแข่งขัน" }]}
        actions={
          <Link href={`/backend/admin/events/new${f.sport ? `?sport=${f.sport}` : ""}`} className="btn btn-primary">
            <Plus size={16} /> เพิ่มรายการแข่งขัน
          </Link>
        }
      />
      <section className="card">
        <FilterBar basePath="/backend/admin/events" values={f} searchPlaceholder="ค้นหาชื่อหรือรหัสรายการ" selects={[{ name: "sport", label: "ชนิดกีฬา", options: sports.map((s) => ({ value: s.id, label: s.nameTh })) }]} />
        {events.length === 0 ? (
          <EmptyState title="ไม่พบรายการแข่งขัน" />
        ) : (
          <div className="table-wrap">
            <table className="table table-stack">
              <thead>
                <tr>
                  <th>รหัส</th>
                  <th>ชนิดกีฬา</th>
                  <th>รายการ</th>
                  <th>เพศ / รูปแบบ</th>
                  <th>จำนวนนักกีฬา</th>
                  <th className="num">มหาวิทยาลัยส่ง</th>
                  <th>สถานะ</th>
                  <th className="text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {events.map((e) => (
                  <tr key={e.id}>
                    <td data-label="รหัส" className="mono">{e.code}</td>
                    <td data-label="ชนิดกีฬา">
                      <Link href={`/backend/admin/sports/${e.sportId}`}>{e.sport.nameTh}</Link>
                    </td>
                    <td data-label="รายการ" className="cell-title">{e.nameTh}</td>
                    <td data-label="เพศ / รูปแบบ">
                      {EVENT_GENDER_LABEL[e.gender]} · {EVENT_FORMAT_LABEL[e.format]}
                    </td>
                    <td data-label="จำนวน">{e.minAthletes === e.maxAthletes ? e.minAthletes : `${e.minAthletes}–${e.maxAthletes}`} คน</td>
                    <td data-label="ส่งแล้ว" className="num">{e._count.entries}</td>
                    <td data-label="สถานะ">
                      <OpenBadge open={e.isOpen} />
                    </td>
                    <td className="text-right" data-label="">
                      <Link href={`/backend/admin/events/${e.id}`} className="btn btn-sm">
                        <Pencil size={14} /> แก้ไข
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
