import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { getMedalStandings } from "@/services/medal.service";
import styles from "./medals.module.css";

export const metadata: Metadata = { title: "ตารางสรุปเหรียญรางวัล" };

const MEDAL_ICON = { GOLD: "🥇", SILVER: "🥈", BRONZE: "🥉" } as const;

export default async function MedalTablePage() {
  await connection(); // always read the latest medals (no build-time prerender)
  const { table, medals, totals } = await getMedalStandings();
  const leader = table[0] && table[0].total > 0 ? table[0] : null;

  return (
    <>
      <div className="row-between" style={{ gap: 10 }}>
        <div>
          <h1>ตารางสรุปเหรียญรางวัล</h1>
          <p className="muted small">เรียงตามเหรียญทอง → เงิน → ทองแดง (แบบโอลิมปิก)</p>
        </div>
        <Link href="/backend/live" className="btn btn-sm">← ผลการแข่งขันสด</Link>
      </div>

      {leader && (
        <section className={styles.leader} aria-label="เจ้าเหรียญทอง">
          <span className={styles.crown} aria-hidden="true">🏆</span>
          <div>
            <div className="small">เจ้าเหรียญทอง ณ ขณะนี้</div>
            <strong className={styles.leaderName}>{leader.university.nameTh}</strong>
            <div className="small">🥇 {leader.gold} · 🥈 {leader.silver} · 🥉 {leader.bronze}</div>
          </div>
        </section>
      )}

      <section className="card">
        <div className="table-wrap">
          <table className={`table ${styles.table}`}>
            <thead>
              <tr>
                <th className="num">อันดับ</th>
                <th>มหาวิทยาลัย</th>
                <th className="num" title="เหรียญทอง">🥇 ทอง</th>
                <th className="num" title="เหรียญเงิน">🥈 เงิน</th>
                <th className="num" title="เหรียญทองแดง">🥉 ทองแดง</th>
                <th className="num">รวม</th>
              </tr>
            </thead>
            <tbody>
              {table.map((r) => (
                <tr key={r.university.id} className={r.rank === 1 && r.total > 0 ? styles.first : undefined}>
                  <td className="num mono">{r.total > 0 ? r.rank : "-"}</td>
                  <td>
                    <strong>{r.university.shortName}</strong> <span className="cell-sub">{r.university.nameTh}</span>
                  </td>
                  <td className={`num mono ${styles.gold}`}>{r.gold}</td>
                  <td className={`num mono ${styles.silver}`}>{r.silver}</td>
                  <td className={`num mono ${styles.bronze}`}>{r.bronze}</td>
                  <td className="num mono"><strong>{r.total}</strong></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={2} className="small muted">รวมทั้งหมด</td>
                <td className="num mono">{totals.gold}</td>
                <td className="num mono">{totals.silver}</td>
                <td className="num mono">{totals.bronze}</td>
                <td className="num mono">{totals.gold + totals.silver + totals.bronze}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {medals.length > 0 && (
        <details className="card card-pad">
          <summary style={{ cursor: "pointer", fontWeight: 700 }}>ดูผู้ได้รับเหรียญแยกตามรายการ</summary>
          <ul className="stack" style={{ gap: 4, marginTop: 10, paddingLeft: 18 }}>
            {medals.map((m, i) => {
              const u = table.find((r) => r.university.id === m.universityId)?.university;
              return (
                <li key={i} className="small">
                  {MEDAL_ICON[m.medal]} {m.sportEvent.sport.nameTh} · {m.sportEvent.nameTh} — <strong>{u?.shortName ?? "-"}</strong> {u?.nameTh}
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </>
  );
}
