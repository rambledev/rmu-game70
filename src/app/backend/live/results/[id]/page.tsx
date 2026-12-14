import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Maximize2 } from "lucide-react";
import { uuidSchema } from "@/lib/validations/common";
import { GRAPHIC_SIZE_LABEL, GRAPHIC_SIZES, type GraphicSize } from "@/lib/competition/result-snapshot";
import { formatThaiDate } from "@/lib/labels";
import { getPublishedResult } from "@/services/match-result.service";
import { ResultScore } from "@/features/match-result/ResultScore";
import { ShareButton } from "@/features/match-result/ShareButton";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const r = uuidSchema.safeParse(id).success ? await getPublishedResult(id) : null;
  return { title: r ? `ผลการแข่งขัน ${r.snapshot.sport} ${r.snapshot.event}` : "ผลการแข่งขัน" };
}

export default async function PublicResultPage({ params }: Params) {
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const r = await getPublishedResult(id);
  if (!r) notFound();
  const s = r.snapshot;
  const graphics = GRAPHIC_SIZES.map((size) => ({ size, m: r.media.find((x) => x.kind === "GRAPHIC" && x.variant === size) })).filter((g) => g.m) as { size: GraphicSize; m: { id: string } }[];
  const main = graphics[0];

  return (
    <>
      <div className="row-between">
        <Link href="/backend/live/results" className="btn"><ArrowLeft size={16} /> ผลการแข่งขันทั้งหมด</Link>
        <ShareButton title={`ผลการแข่งขัน ${s.sport} ${s.event} · TAKASILA GAMES 2027`} />
      </div>
      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 380px), 1fr))", gap: 16, alignItems: "start" }}>
        <section className="card card-pad stack" style={{ gap: 10 }}>
          {main && (
            <a href={`/api/results/media/${main.m.id}`} target="_blank" rel="noopener" title="เปิดภาพขนาดเต็ม">
              {/* eslint-disable-next-line @next/next/no-img-element -- stored poster */}
              <img src={`/api/results/media/${main.m.id}`} alt={`ภาพผลการแข่งขัน ${s.sport} ${s.event}`} style={{ width: "100%", borderRadius: 10, display: "block" }} />
            </a>
          )}
          <div className="chip-list">
            {graphics.map((g) => (
              <a key={g.size} href={`/api/results/media/${g.m.id}`} target="_blank" rel="noopener" className="btn btn-sm">
                <Maximize2 size={13} /> {GRAPHIC_SIZE_LABEL[g.size]}
              </a>
            ))}
          </div>
        </section>
        <section className="card card-pad stack" style={{ gap: 12 }}>
          <h1 style={{ fontSize: "1.35rem" }}>{r.headline ?? `${s.sport} · ${s.event}`}</h1>
          <ResultScore s={s} />
          {r.caption && <p style={{ whiteSpace: "pre-line" }}>{r.caption}</p>}
          <span className="small muted">เผยแพร่เมื่อ {formatThaiDate(r.publishedAt, true)}</span>
        </section>
      </div>
    </>
  );
}
