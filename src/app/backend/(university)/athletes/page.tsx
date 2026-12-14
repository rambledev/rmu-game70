import type { Metadata } from "next";
import Link from "next/link";
import { Eye, Plus, Users } from "lucide-react";
import { requireUniversity } from "@/lib/auth";
import { listQuerySchema } from "@/lib/validations/common";
import { calculateAge, fullName, GENDER_LABEL, REVIEW_STATUS_LABEL, REVIEW_STATUSES } from "@/lib/labels";
import { maskNationalId } from "@/lib/thai-id";
import { listAthletes } from "@/services/athlete.service";
import { listSportsForUniversity } from "@/services/entry.service";
import { PageHeader } from "@/components/layout/PageHeader";
import { FilterBar } from "@/components/tables/FilterBar";
import { Pagination } from "@/components/tables/Pagination";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PersonAvatar } from "@/components/ui/PersonAvatar";

export const metadata: Metadata = { title: "รายชื่อนักกีฬา" };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function AthletesPage({ searchParams }: { searchParams: SP }) {
  const { universityId } = await requireUniversity();
  const raw = await searchParams;
  const query = listQuerySchema.parse({ q: raw.q, page: raw.page, status: raw.status || undefined, sport: raw.sport || undefined });
  const [{ items, total, page, pageSize }, { sports }] = await Promise.all([listAthletes(universityId, query), listSportsForUniversity(universityId)]);
  const params = { q: query.q, status: query.status, sport: query.sport };

  return (
    <>
      <PageHeader
        title="รายชื่อนักกีฬา"
        description="จัดการข้อมูลนักกีฬาและรายการแข่งขันที่สมัคร"
        breadcrumbs={[{ label: "รายชื่อนักกีฬา" }]}
        actions={
          <Link href="/backend/athletes/new" className="btn btn-primary">
            <Plus size={16} /> เพิ่มนักกีฬา
          </Link>
        }
      />
      <section className="card">
        <FilterBar
          basePath="/backend/athletes"
          values={params}
          searchPlaceholder="ค้นหาชื่อ นามสกุล เบอร์โทร หรือเลขบัตร 4 หลักท้าย / 13 หลัก"
          selects={[
            { name: "sport", label: "ชนิดกีฬา", options: sports.filter((s) => s.enteredCount > 0).map((s) => ({ value: s.id, label: s.nameTh })) },
            { name: "status", label: "สถานะ", options: REVIEW_STATUSES.map((s) => ({ value: s, label: REVIEW_STATUS_LABEL[s] })) },
          ]}
        />
        {items.length === 0 ? (
          <EmptyState
            icon={<Users size={30} />}
            title={query.q || query.sport || query.status ? "ไม่พบข้อมูลที่ค้นหา" : "ยังไม่มีนักกีฬา"}
            description={query.q || query.sport || query.status ? "ลองเปลี่ยนคำค้นหาหรือตัวกรอง" : "เพิ่มนักกีฬาเพื่อลงทะเบียนในรายการแข่งขันที่ส่งไว้"}
            action={
              <Link href="/backend/athletes/new" className="btn btn-primary">
                <Plus size={16} /> เพิ่มนักกีฬา
              </Link>
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="table table-stack">
              <thead>
                <tr>
                  <th>นักกีฬา</th>
                  <th>เลขประจำตัวประชาชน</th>
                  <th>เพศ / อายุ</th>
                  <th>รายการแข่งขัน</th>
                  <th className="text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {items.map((p) => (
                  <tr key={p.id}>
                    <td data-label="นักกีฬา">
                      <div className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
                        <PersonAvatar photoId={p.photoDocumentId} name={p.firstName} />
                        <Link href={`/backend/athletes/${p.id}`} className="cell-title">
                          {fullName(p)}
                        </Link>
                      </div>
                    </td>
                    <td data-label="เลขบัตร" className="mono nowrap">
                      {maskNationalId(p.nationalIdLast4)}
                    </td>
                    <td data-label="เพศ / อายุ" className="nowrap">
                      {GENDER_LABEL[p.gender]} · {calculateAge(p.birthDate) ?? "-"} ปี
                    </td>
                    <td data-label="รายการ">
                      <div className="chip-list">
                        {p.registrations.map((r) => (
                          <span key={r.id} className="chip">
                            {r.entry.sportEvent.sport.nameTh} · {r.entry.sportEvent.nameTh}
                            <StatusBadge status={r.status} />
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="text-right" data-label="">
                      <Link href={`/backend/athletes/${p.id}`} className="btn btn-sm">
                        <Eye size={15} /> รายละเอียด
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination basePath="/backend/athletes" params={params} page={page} pageSize={pageSize} total={total} />
      </section>
    </>
  );
}
