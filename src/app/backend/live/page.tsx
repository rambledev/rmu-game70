import type { Metadata } from "next";
import Link from "next/link";
import { LiveBoard } from "@/features/livescore/LiveBoard";

export const metadata: Metadata = { title: "ผลการแข่งขันสด" };

export default async function LiveBoardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <>
      <div>
        <h1>ผลการแข่งขันสด ตักสิลาเกมส์ 2570</h1>
      </div>
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <Link href="/backend/live/medals" className="btn btn-gold">🏆 ตารางสรุปเหรียญรางวัล (เจ้าเหรียญทอง)</Link>
        <Link href="/backend/live/streams" className="btn btn-primary">📺 ดูถ่ายทอดสด</Link>
      </div>
      <LiveBoard params={await searchParams} basePath="/backend/live" />
    </>
  );
}
