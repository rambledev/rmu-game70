import type { Metadata } from "next";
import Link from "next/link";
import { Scale } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { listRuleBoard } from "@/services/admin/competition.service";
import { saveEventRulesAction } from "@/features/competition/actions";
import { WinRulesForm } from "@/features/admin/WinRulesForm";
import { setWord } from "@/lib/competition/result-snapshot";
import { SCORING_TYPE_LABEL } from "@/lib/competition/scoring";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "กำหนดกติกาการชนะ" };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function RulesAdminPage({ searchParams }: { searchParams: SP }) {
  await requireAdmin();
  const q = await searchParams;
  const { sports, sport, events } = await listRuleBoard(typeof q.sport === "string" ? q.sport : undefined);

  return (
    <>
      <PageHeader
        homeHref="/backend/admin"
        title="กำหนดกติกาการชนะ"
        description="เลือกชนิดกีฬา แล้วกำหนดกติกาผู้ชนะของแต่ละรายการ — ใช้ในหน้าบันทึกสกอร์ ตารางคะแนนกลุ่ม และการชนะบาย"
        breadcrumbs={[{ label: "กำหนดกติกาการชนะ" }]}
      />
      {!sport ? (
        <section className="card">
          <EmptyState icon={<Scale size={30} />} title="ยังไม่มีรายการแข่งขัน" description="เพิ่มชนิดกีฬาและรายการแข่งขันก่อน" />
        </section>
      ) : (
        <>
          <nav className="chip-list" aria-label="เลือกชนิดกีฬา">
            {sports.map((s) => (
              <Link key={s.id} href={`/backend/admin/rules?sport=${s.id}`} className={`chip ${s.id === sport.id ? "badge-primary" : ""}`} aria-current={s.id === sport.id}>{s.nameTh}</Link>
            ))}
          </nav>
          <div className="stack" style={{ gap: 16 }}>
            {events.map((ev) => (
              <section key={ev.id} className="card stack">
                <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                  <strong>{ev.nameTh} <span className="small muted mono">{ev.code}</span></strong>
                  <span className="row" style={{ gap: 6 }}>
                    <span className="chip">{SCORING_TYPE_LABEL[ev.scoringType]}</span>
                    {!ev.custom && <span className="chip small muted">ค่าเริ่มต้นของชนิดกีฬา</span>}
                  </span>
                </div>
                <WinRulesForm scoringType={ev.scoringType} rules={ev.rules} custom={ev.custom} action={saveEventRulesAction.bind(null, ev.id)} setWord={setWord(sport.code)} />
              </section>
            ))}
          </div>
        </>
      )}
    </>
  );
}
