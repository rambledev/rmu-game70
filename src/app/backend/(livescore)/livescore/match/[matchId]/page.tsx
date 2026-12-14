import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireScorer } from "@/lib/auth";
import { uuidSchema } from "@/lib/validations/common";
import { isRankingType, SCORING_TYPE_LABEL, type ScoreDetail } from "@/lib/competition/scoring";
import { formatThaiDate } from "@/lib/labels";
import { resolveRules } from "@/lib/competition/match-rules";
import { getMatchForScoring } from "@/services/livescore.service";
import { saveMatchScoreAction } from "@/features/livescore/actions";
import { ScoreConsole } from "@/features/livescore/ScoreConsole";
import { setWord } from "@/lib/competition/result-snapshot";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "บันทึกสกอร์" };

export default async function ScoreMatchPage({ params }: { params: Promise<{ matchId: string }> }) {
  const user = await requireScorer();
  const { matchId } = await params;
  if (!uuidSchema.safeParse(matchId).success) notFound();
  const m = await getMatchForScoring(user, matchId);
  if (!m) notFound();
  const ev = m.competition.sportEvent;
  const title = `${ev.sport.nameTh} · ${ev.nameTh}`;
  const type = ev.scoringType;
  const blocked = !m.competition.confirmedAt ? "โปรแกรมการแข่งขันนี้ยังไม่ได้บันทึก" : !m.homeEntry || !m.awayEntry ? "คู่นี้ยังไม่ทราบทีมครบทั้งสองฝ่าย" : m.status === "CANCELLED" ? "คู่นี้ถูกยกเลิก" : isRankingType(type) ? "รายการนี้บันทึกผลแบบจัดอันดับ" : null;

  return (
    <>
      <PageHeader
        homeHref="/backend/livescore"
        title={`คู่ที่ ${m.matchNo} — ${m.stage.name}`}
        description={`${title} · ${SCORING_TYPE_LABEL[type]}${m.scheduledAt ? ` · ${formatThaiDate(m.scheduledAt, true)}` : ""}${m.venue ? ` · ${m.venue}` : ""}`}
        breadcrumbs={[{ label: "บันทึกผลการแข่งขัน", href: "/backend/livescore" }, { label: title, href: `/backend/livescore?event=${ev.id}` }, { label: `คู่ที่ ${m.matchNo}` }]}
        actions={
          <Link href={`/backend/livescore?event=${ev.id}`} className="btn">
            <ArrowLeft size={16} /> กลับ
          </Link>
        }
      />
      <section className="card card-pad" style={{ maxWidth: 760 }}>
        {blocked || isRankingType(type) ? (
          <EmptyState title="ยังบันทึกผลคู่นี้ไม่ได้" description={blocked ?? ""} />
        ) : (
          <ScoreConsole
            type={type as Exclude<typeof type, "RANK_LOW" | "RANK_HIGH">}
            rules={resolveRules(ev.sport.code, ev.matchRules)}
            setWord={setWord(ev.sport.code)}
            initial={{ status: m.status as "SCHEDULED" | "LIVE" | "FINISHED", home: m.homeScore, away: m.awayScore, detail: m.scoreDetail as ScoreDetail | null, periodStartedAt: m.periodStartedAt?.toISOString() ?? null, events: m.events }}
            homeName={m.homeEntry!.university.shortName}
            awayName={m.awayEntry!.university.shortName}
            knockout={m.stage.kind === "KNOCKOUT"}
            canReopen={user.role === "ADMIN"}
            save={saveMatchScoreAction.bind(null, m.id)}
          />
        )}
      </section>
    </>
  );
}
