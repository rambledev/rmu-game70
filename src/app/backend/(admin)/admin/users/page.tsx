import type { Metadata } from "next";
import Link from "next/link";
import { Download, Lock, Power, Radio } from "lucide-react";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { formatThaiDate, ROLE_LABEL, USER_STATUS_LABEL } from "@/lib/labels";
import { listUsers } from "@/services/admin/organization.service";
import { getFilterOptions } from "@/services/admin/review.service";
import { createUserAction, resetPasswordAction, toggleUserStatusAction } from "@/features/admin/actions";
import { CreateUserDialog, ResetPasswordButton, ToggleButton } from "@/features/admin/CredentialDialog";
import { PageHeader } from "@/components/layout/PageHeader";
import { DownloadLink } from "@/components/ui/DownloadLink";
import { FilterBar } from "@/components/tables/FilterBar";

export const metadata: Metadata = { title: "จัดการบัญชีผู้ใช้งาน" };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminUsersPage({ searchParams }: { searchParams: SP }) {
  const admin = await requireAdmin();
  const raw = await searchParams;
  const filter = z
    .object({ q: z.string().trim().max(64).optional().catch(undefined), university: z.uuid().optional().catch(undefined) })
    .parse({ q: raw.q || undefined, university: raw.university || undefined });
  const [users, { universities }] = await Promise.all([listUsers(filter), getFilterOptions()]);

  return (
    <>
      <PageHeader
        homeHref="/backend/admin"
        title="จัดการบัญชีผู้ใช้งาน"
        description="สร้างบัญชี รีเซ็ตรหัสผ่าน และเปิด/ระงับการใช้งาน (ระบบไม่เปิดให้สมัครสมาชิกเอง)"
        breadcrumbs={[{ label: "จัดการบัญชีผู้ใช้งาน" }]}
        actions={
          <>
            <DownloadLink href="/api/admin/export/accounts" className="btn">
              <Download size={16} /> Export CSV
            </DownloadLink>
            <CreateUserDialog action={createUserAction} universities={universities} />
          </>
        }
      />
      <section className="card">
        <FilterBar
          basePath="/backend/admin/users"
          values={filter}
          searchPlaceholder="ค้นหาชื่อผู้ใช้หรือชื่อที่แสดง"
          selects={[{ name: "university", label: "มหาวิทยาลัย", options: universities.map((u) => ({ value: u.id, label: u.nameTh })) }]}
        />
        <div className="table-wrap">
          <table className="table table-stack">
            <thead>
              <tr>
                <th>ชื่อผู้ใช้</th>
                <th>หน่วยงาน</th>
                <th>บทบาท</th>
                <th>สถานะ</th>
                <th>เข้าสู่ระบบล่าสุด</th>
                <th className="text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const locked = u.isLocked;
                return (
                  <tr key={u.id}>
                    <td data-label="ชื่อผู้ใช้">
                      <div className="cell-title mono">{u.username}</div>
                      <div className="cell-sub">{u.displayName}</div>
                    </td>
                    <td data-label="หน่วยงาน">{u.university?.nameTh ?? <span className="muted">ส่วนกลาง</span>}</td>
                    <td data-label="บทบาท">
                      <span className={`badge badge-plain ${u.role === "ADMIN" ? "badge-gold" : "badge-primary"}`}>{ROLE_LABEL[u.role]}</span>
                    </td>
                    <td data-label="สถานะ">
                      <div className="chip-list">
                        <span className={`badge ${u.status === "ACTIVE" ? "badge-success" : "badge-danger"}`}>{USER_STATUS_LABEL[u.status]}</span>
                        {u.mustChangePassword && <span className="badge badge-warning">รอเปลี่ยนรหัสผ่าน</span>}
                        {locked && (
                          <span className="badge badge-danger">
                            <Lock size={12} /> ล็อกชั่วคราว
                          </span>
                        )}
                      </div>
                    </td>
                    <td data-label="ล่าสุด" className="nowrap small">
                      {formatThaiDate(u.lastLoginAt, true)}
                    </td>
                    <td className="text-right" data-label="">
                      <div className="row" style={{ justifyContent: "flex-end", gap: 6 }}>
                        {u.role === "LIVESCORE" && (
                          <Link href={`/backend/admin/users/${u.id}/livescore`} className="btn btn-sm">
                            <Radio size={14} /> รายการที่รับผิดชอบ ({u._count.livescoreEvents})
                          </Link>
                        )}
                        <ResetPasswordButton action={resetPasswordAction} userId={u.id} username={u.username} />
                        {u.id !== admin.id && (
                          <ToggleButton
                            action={toggleUserStatusAction}
                            id={u.id}
                            className={`btn btn-sm ${u.status === "ACTIVE" ? "btn-danger" : ""}`}
                            confirm={{
                              title: u.status === "ACTIVE" ? "ระงับบัญชี" : "เปิดใช้งานบัญชี",
                              message: u.status === "ACTIVE" ? `ต้องการระงับการใช้งานบัญชี ${u.username} ใช่หรือไม่? ผู้ใช้จะถูกออกจากระบบทันที` : `ต้องการเปิดใช้งานบัญชี ${u.username} ใช่หรือไม่?`,
                            }}
                          >
                            <Power size={14} /> {u.status === "ACTIVE" ? "ระงับ" : "เปิดใช้"}
                          </ToggleButton>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
