import type { Metadata } from "next";
import Link from "next/link";
import { LiveBoard } from "@/features/livescore/LiveBoard";

export const metadata: Metadata = { title: "ถ่ายทอดสด" };

export default async function LiveStreamsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <>
      <div>
        <h1>📺 ถ่ายทอดสด</h1>
        <p className="muted">คู่ที่มีลิงก์ถ่ายทอดสด (ไอคอน 📺 ในแถว) แสดงก่อน เรียงตามเวลาแข่ง — กดที่แถวเพื่อดูรายละเอียดและปุ่มดูถ่ายทอดสด</p>
      </div>
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <Link href="/backend/live/medals" className="btn btn-gold">🏆 ตารางสรุปเหรียญรางวัล (เจ้าเหรียญทอง)</Link>
        <Link href="/backend/live" className="btn">ผลการแข่งขันสด</Link>
      </div>
      <LiveBoard params={await searchParams} basePath="/backend/live/streams" streamFirst />
    </>
  );
}
