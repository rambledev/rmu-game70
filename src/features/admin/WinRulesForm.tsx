"use client";

import { useState } from "react";
import { ActionForm, type FormAction } from "@/components/forms/ActionForm";
import { InputField } from "@/components/forms/Field";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { type MatchRules } from "@/lib/competition/match-rules";
import { formatScore, walkoverScore, type ScoringTypeKey } from "@/lib/competition/scoring";

/** Winning rules of one event: how a match is won, group points, walkover score and the late-arrival penalty. */
export function WinRulesForm({ scoringType, rules, custom, action, setWord }: { scoringType: ScoringTypeKey; rules: MatchRules; custom: boolean; action: FormAction; setWord: string }) {
  const [r, setR] = useState(rules);
  const num = (key: keyof MatchRules, label: string, hint?: string) => (
    <InputField key={key} label={label} name={key} type="number" min={0} value={r[key]} hint={hint} onChange={(e) => setR({ ...r, [key]: Number(e.target.value) })} />
  );
  const sets = scoringType === "SETS";
  const head2head = !scoringType.startsWith("RANK");
  const shown: (keyof MatchRules)[] = [
    ...(sets ? (["setsToWin", "pointsPerSet", "decidingSetPoints", "lateMinutes"] as const) : []),
    ...(head2head ? (["winPoints", "drawPoints", "lossPoints", "walkoverScore"] as const) : []),
  ];
  const [woW, woL] = walkoverScore(scoringType, r.setsToWin, r.walkoverScore);

  if (!head2head) return <p className="small muted">รายการแบบจัดอันดับ — ผู้ชนะตัดสินจากอันดับผลงาน (ไม่มีกติกาแพ้-ชนะรายคู่)</p>;
  return (
    <ActionForm action={action} className="stack">
      {sets && (
        <div className="form-grid">
          {num("setsToWin", `จำนวน${setWord}ที่ต้องชนะ`, r.setsToWin ? `ชนะ ${r.setsToWin} ใน ${2 * r.setsToWin - 1} ${setWord}` : "0 = ไม่กำหนด")}
          {num("pointsPerSet", `แต้มต่อ${setWord}`, "0 = ไม่กำหนด")}
          {num("decidingSetPoints", `แต้ม${setWord}ตัดสิน`)}
          {num("lateMinutes", `มาสายเกินกี่นาทีปรับแพ้ 1 ${setWord}`, "0 = ไม่ใช้กติกามาสาย")}
        </div>
      )}
      <div className="form-grid">
        {num("winPoints", "แต้มในตารางกลุ่ม: ชนะ")}
        {num("drawPoints", "เสมอ")}
        {num("lossPoints", "แพ้")}
        {num("walkoverScore", "สกอร์ฝ่ายชนะบาย (W.O.)", `0 = ค่าเริ่มต้น · ตอนนี้ ${formatScore(scoringType, woW)}-${formatScore(scoringType, woL)}`)}
      </div>
      {/* time rules are edited from the schedule page; keep them as they are */}
      {(Object.keys(r) as (keyof MatchRules)[]).filter((k) => !shown.includes(k)).map((k) => <input key={k} type="hidden" name={k} value={r[k]} />)}
      <div className="form-actions">
        {custom && <SubmitButton className="btn" name="reset" value="1">ใช้ค่าเริ่มต้น</SubmitButton>}
        <SubmitButton>บันทึกกติกา</SubmitButton>
      </div>
    </ActionForm>
  );
}
