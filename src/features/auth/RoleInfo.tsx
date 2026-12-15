"use client";

import { useState } from "react";
import { Modal } from "@/components/ui/Modal";

export type RoleKey = "ADMIN" | "LIVESCORE" | "RESULT_EDITOR" | "UNIVERSITY" | "TEAM_MANAGER" | "ATHLETE";

const ROLES: Record<RoleKey, { title: string; summary: string; duties: string[] }> = {
  ADMIN: {
    title: "ผู้ดูแลระบบส่วนกลาง",
    summary: "ดูแลภาพรวมการแข่งขันทั้งหมดของเจ้าภาพ มีสิทธิ์เข้าถึงทุกเมนูของระบบ",
    duties: [
      "จัดการข้อมูลมหาวิทยาลัย ผู้ประสานงาน และบัญชีผู้ใช้งาน",
      "จัดการชนิดกีฬา รายการแข่งขัน และสนามแข่งขัน",
      "ตรวจสอบและอนุมัติการส่งกีฬา นักกีฬา ผู้ควบคุมทีม และเอกสาร",
      "จัดตารางการแข่งขัน จับสลากแบ่งสาย และกำหนดกติกาการชนะ",
      "บันทึกผลการแข่งขัน จัดการถ่ายทอดสด และกำหนดเหรียญรางวัล",
      "ออกรายงานและตั้งค่าระบบ",
    ],
  },
  LIVESCORE: {
    title: "ผู้บันทึกสกอร์",
    summary: "เจ้าหน้าที่ประจำสนาม บันทึกผลการแข่งขันแบบสดระหว่างการแข่งขัน",
    duties: [
      "บันทึกสกอร์สดเฉพาะรายการที่ผู้ดูแลระบบมอบหมาย",
      "บันทึกผลแบบจัดอันดับ สำหรับกีฬาที่ตัดสินด้วยคะแนนหรือเวลา",
      "ยืนยันผลเมื่อจบการแข่งขัน ผลจะแสดงบนหน้าผลการแข่งขันสดทันที",
      "หากต้องแก้ไขผลที่ยืนยันแล้ว ต้องแจ้งผู้ดูแลระบบ",
    ],
  },
  RESULT_EDITOR: {
    title: "ผู้จัดทำผลการแข่งขัน",
    summary: "จัดทำสรุปผลหลังจบเกม (Match Result) เพื่อเผยแพร่ต่อสาธารณะ",
    duties: [
      "เขียนข้อความสรุปผลการแข่งขัน",
      "อัปโหลดรูปภาพบรรยากาศการแข่งขัน",
      "สร้างกราฟิกสรุปผลสำหรับแชร์บนสื่อออนไลน์",
      "ตรวจดูผลที่เผยแพร่บนหน้าสาธารณะ",
    ],
  },
  UNIVERSITY: {
    title: "ผู้ประสานงานมหาวิทยาลัย",
    summary: "ตัวแทนของแต่ละมหาวิทยาลัย ดูแลการลงทะเบียนของสถาบันตนเอง",
    duties: [
      "เลือกชนิดกีฬาและรายการที่ส่งเข้าแข่งขัน",
      "เพิ่มและแก้ไขรายชื่อนักกีฬา ผู้ควบคุมทีม และผู้ฝึกสอน",
      "คัดเลือกนักกีฬาที่สมัครผ่านลิงก์ของมหาวิทยาลัย",
      "ส่งรายการให้ส่วนกลางตรวจสอบ และติดตามสถานะบนแดชบอร์ด",
    ],
  },
  TEAM_MANAGER: {
    title: "ผู้จัดการทีม",
    summary: "ดูแลทีมของมหาวิทยาลัยในชนิดกีฬาที่รับผิดชอบ เข้าสู่ระบบด้วยบัญชี Google",
    duties: [
      "จัดการรายชื่อนักกีฬาในชนิดกีฬาที่ตนดูแล",
      "ติดตามผลการแข่งขันสด การถ่ายทอดสด และสรุปเหรียญรางวัล",
    ],
  },
  ATHLETE: {
    title: "นักกีฬา",
    summary: "ผู้เข้าแข่งขันที่มหาวิทยาลัยลงทะเบียนไว้ เข้าสู่ระบบด้วยบัญชี Google",
    duties: [
      "ดูข้อมูลส่วนตัวที่ลงทะเบียนไว้",
      "ดูโปรแกรมและผลการแข่งขันของทีมตนเอง",
      "ติดตามผลการแข่งขันสด การถ่ายทอดสด และสรุปเหรียญรางวัล",
    ],
  },
};

/** "(บทบาท)" link next to a role heading; opens a dialog describing what the role(s) can do. */
export function RoleInfo({ roles }: { roles: RoleKey[] }) {
  const [open, setOpen] = useState(false);
  const items = roles.map((r) => ROLES[r]);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        style={{ background: "none", border: 0, padding: 0, marginLeft: 6, color: "var(--c-primary-700)", font: "inherit", fontWeight: 500, textDecoration: "underline", cursor: "pointer" }}
      >
        (บทบาท)
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={`บทบาท: ${items.map((i) => i.title).join(" / ")}`} width={520}>
        {/* Rendered inside the small bold heading, so reset its text style. */}
        <div className="stack" style={{ gap: 16, fontWeight: 400, fontSize: "1rem", color: "var(--c-text, inherit)", textAlign: "left" }}>
          {items.map((i) => (
            <div key={i.title} className="stack" style={{ gap: 6 }}>
              {items.length > 1 && <strong>{i.title}</strong>}
              <p className="muted" style={{ margin: 0 }}>{i.summary}</p>
              <span className="small" style={{ fontWeight: 600 }}>หน้าที่และความสามารถ</span>
              <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.7 }}>
                {i.duties.map((d) => <li key={d}>{d}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </Modal>
    </>
  );
}
