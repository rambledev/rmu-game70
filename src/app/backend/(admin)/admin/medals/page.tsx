import type { Metadata } from "next";
import Link from "next/link";
import { Medal } from "lucide-react";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getMedalBoard, listMedalSports } from "@/services/medal.service";
import { saveEventMedalsAction } from "@/features/admin/actions";
import { MedalForm } from "@/features/admin/MedalForm";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "กำหนดเหรียญรางวัล" };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function MedalsAdminPage({ searchParams }: { searchParams: SP }) {
  await requireAdmin();
  const q = await searchParams;
  const sports = await listMedalSports();
  const sportId = z.uuid().optional().catch(undefined).parse(typeof q.sport === "string" ? q.sport : undefined) ?? sports[0]?.id;
  const events = sportId ? await getMedalBoard(sportId) : [];

  return (
    <>
      <PageHeader
        homeHref="/backend/admin"
        title="กำหนดเหรียญรางวัล"
        description="เลือกมหาวิทยาลัยที่ได้เหรียญทอง เงิน และทองแดงของแต่ละรายการ ตารางเหรียญที่หน้าผลการแข่งขันสดจะอัปเดตทันที"
        breadcrumbs={[{ label: "กำหนดเหรียญรางวัล" }]}
        actions={<Link href="/backend/live/medals" target="_blank" className="btn"><Medal size={16} /> ดูตารางเหรียญ</Link>}
      />
      {sports.length === 0 ? (
        <section className="card"><EmptyState icon={<Medal size={30} />} title="ยังไม่มีรายการแข่งขัน" /></section>
      ) : (
        <>
          <nav className="chip-list" aria-label="เลือกชนิดกีฬา">
            {sports.map((s) => (
              <Link key={s.id} href={`/backend/admin/medals?sport=${s.id}`} className={`chip ${s.id === sportId ? "badge-primary" : ""}`} aria-current={s.id === sportId}>
                {s.nameTh} <span className="small muted">{s.awarded}/{s.events}</span>
              </Link>
            ))}
          </nav>
          <div className="stack" style={{ gap: 16 }}>
            {events.map((ev) => {
              const pick = (medal: string, position: number) => ev.medals.find((m) => m.medal === medal && m.position === position)?.universityId;
              return (
                <section key={ev.id} className="card">
                  <div className="card-header">
                    <h2>{ev.nameTh}</h2>
                    <span className="small muted">{ev.medals.length ? `กำหนดแล้ว ${ev.medals.length} เหรียญ` : "ยังไม่กำหนด"}</span>
                  </div>
                  <div className="card-body">
                    {ev.entries.length === 0 ? (
                      <p className="small muted">ยังไม่มีมหาวิทยาลัยที่ได้รับอนุมัติให้เข้าร่วมรายการนี้</p>
                    ) : (
                      <MedalForm
                        action={saveEventMedalsAction.bind(null, ev.id)}
                        universities={ev.entries.map((e) => e.university)}
                        current={{ gold: pick("GOLD", 1), silver: pick("SILVER", 1), bronze1: pick("BRONZE", 1), bronze2: pick("BRONZE", 2) }}
                        eventName={ev.nameTh}
                      />
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
