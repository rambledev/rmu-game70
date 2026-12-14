import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Save } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { uuidSchema } from "@/lib/validations/common";
import { getScorerAssignments } from "@/services/livescore.service";
import { saveScorerAssignmentsAction } from "@/features/livescore/actions";
import { ActionForm } from "@/components/forms/ActionForm";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "รายการที่รับผิดชอบ" };

export default async function ScorerAssignmentsPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const data = await getScorerAssignments(id);
  if (!data) notFound();
  const assigned = new Set(data.eventIds);

  return (
    <>
      <PageHeader
        homeHref="/backend/admin"
        title={`รายการที่รับผิดชอบ — ${data.user.displayName}`}
        description={`บัญชี ${data.user.username} บันทึกผลได้เฉพาะรายการที่เลือก (เลือกแล้ว ${assigned.size} รายการ)`}
        breadcrumbs={[{ label: "จัดการบัญชีผู้ใช้งาน", href: "/backend/admin/users" }, { label: "รายการที่รับผิดชอบ" }]}
      />
      <ActionForm action={saveScorerAssignmentsAction.bind(null, id)} className="stack">
        {data.sports.map((sp) => (
          <fieldset key={sp.id} className="card card-pad" style={{ margin: 0 }}>
            <legend className="cell-title" style={{ padding: "0 6px" }}>{sp.nameTh}</legend>
            <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 8 }}>
              {sp.events.map((ev) => (
                <label key={ev.id} className="checkbox" style={{ padding: "8px 10px", borderRadius: 10, background: "var(--c-surface-2)" }}>
                  <input type="checkbox" name="eventIds" value={ev.id} defaultChecked={assigned.has(ev.id)} />
                  <span>{ev.nameTh}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <div className="form-actions">
          <SubmitButton>
            <Save size={16} /> บันทึกรายการที่รับผิดชอบ
          </SubmitButton>
        </div>
      </ActionForm>
    </>
  );
}
