import type { Metadata } from "next";
import Link from "next/link";
import { Eye, Plus, UserCog } from "lucide-react";
import { z } from "zod";
import { requireUniversity } from "@/lib/auth";
import { listQuerySchema } from "@/lib/validations/common";
import { fullName, GENDER_LABEL, POSITION_LABEL, POSITIONS, REVIEW_STATUS_LABEL, REVIEW_STATUSES } from "@/lib/labels";
import { maskNationalId } from "@/lib/thai-id";
import { getOfficialSportOptions, listOfficials } from "@/services/official.service";
import { PageHeader } from "@/components/layout/PageHeader";
import { FilterBar } from "@/components/tables/FilterBar";
import { Pagination } from "@/components/tables/Pagination";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PersonAvatar } from "@/components/ui/PersonAvatar";

export const metadata: Metadata = { title: "ผู้ควบคุมทีม / ผู้ฝึกสอน" };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function OfficialsPage({ searchParams }: { searchParams: SP }) {
  const { universityId } = await requireUniversity();
  const raw = await searchParams;
  const query = listQuerySchema.parse({ q: raw.q, page: raw.page, status: raw.status || undefined, sport: raw.sport || undefined });
  const position = z.enum(POSITIONS).optional().catch(undefined).parse(raw.position || undefined);
  const [{ items, total, page, pageSize }, sports] = await Promise.all([listOfficials(universityId, { ...query, position }), getOfficialSportOptions(universityId)]);
  const params = { q: query.q, status: query.status, sport: query.sport, position };

  return (
    <>
      <PageHeader
        title="ผู้ควบคุมทีม / ผู้ฝึกสอน"
        description="ผู้จัดการทีม ผู้ควบคุมทีม และผู้ฝึกสอนของแต่ละชนิดกีฬา"
        breadcrumbs={[{ label: "ผู้ควบคุมทีม / ผู้ฝึกสอน" }]}
        actions={
          <Link href="/backend/officials/new" className="btn btn-primary">
            <Plus size={16} /> เพิ่มรายชื่อ
          </Link>
        }
      />
      <section className="card">
        <FilterBar
          basePath="/backend/officials"
          values={params}
          searchPlaceholder="ค้นหาชื่อ นามสกุล เบอร์โทร หรือเลขบัตร"
          selects={[
            { name: "sport", label: "ชนิดกีฬา", options: sports.map((s) => ({ value: s.id, label: s.nameTh })) },
            { name: "position", label: "ตำแหน่ง", options: POSITIONS.map((p) => ({ value: p, label: POSITION_LABEL[p] })) },
            { name: "status", label: "สถานะ", options: REVIEW_STATUSES.map((s) => ({ value: s, label: REVIEW_STATUS_LABEL[s] })) },
          ]}
        />
        {items.length === 0 ? (
          <EmptyState
            icon={<UserCog size={30} />}
            title={query.q || query.sport || query.status || position ? "ไม่พบข้อมูลที่ค้นหา" : "ยังไม่มีรายชื่อ"}
            description="เพิ่มผู้จัดการทีม ผู้ควบคุมทีม หรือผู้ฝึกสอนสำหรับชนิดกีฬาที่ส่งรายการไว้"
            action={
              <Link href="/backend/officials/new" className="btn btn-primary">
                <Plus size={16} /> เพิ่มรายชื่อ
              </Link>
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="table table-stack">
              <thead>
                <tr>
                  <th>ชื่อ-นามสกุล</th>
                  <th>ตำแหน่ง</th>
                  <th>ชนิดกีฬา</th>
                  <th>เลขบัตร / โทรศัพท์</th>
                  <th>สถานะ</th>
                  <th className="text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {items.map((o) => (
                  <tr key={o.id}>
                    <td data-label="ชื่อ">
                      <div className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
                        <PersonAvatar photoId={o.person.photoDocumentId} name={o.person.firstName} />
                        <div>
                          <Link href={`/backend/officials/${o.id}`} className="cell-title">
                            {fullName(o.person)}
                          </Link>
                          <div className="cell-sub">{GENDER_LABEL[o.person.gender]}</div>
                        </div>
                      </div>
                    </td>
                    <td data-label="ตำแหน่ง">
                      <span className="badge badge-primary badge-plain">{POSITION_LABEL[o.position]}</span>
                    </td>
                    <td data-label="ชนิดกีฬา">{o.sport.nameTh}</td>
                    <td data-label="เลขบัตร">
                      <div className="mono">{maskNationalId(o.person.nationalIdLast4)}</div>
                      <div className="cell-sub">{o.person.phone ?? "-"}</div>
                    </td>
                    <td data-label="สถานะ">
                      <StatusBadge status={o.status} />
                    </td>
                    <td className="text-right" data-label="">
                      <Link href={`/backend/officials/${o.id}`} className="btn btn-sm">
                        <Eye size={15} /> รายละเอียด
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination basePath="/backend/officials" params={params} page={page} pageSize={pageSize} total={total} />
      </section>
    </>
  );
}
