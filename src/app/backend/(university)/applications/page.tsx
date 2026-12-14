import type { Metadata } from "next";
import { ExternalLink, Inbox, Link2, Power, RefreshCw, Trophy, UserCog } from "lucide-react";
import { requireUniversity } from "@/lib/auth";
import { getEnv } from "@/lib/env";
import { calculateAge, formatThaiDate, fullName, GENDER_LABEL, POSITION_LABEL } from "@/lib/labels";
import { maskNationalId } from "@/lib/thai-id";
import { getRegistrationLink, listApplications, listOfficialApplications } from "@/services/self-registration.service";
import { decideApplicationsAction, updateRegistrationLinkAction } from "@/features/self-registration/actions";
import { CopyLinkButton } from "@/features/self-registration/CopyLinkButton";
import { ReviewForm } from "@/features/admin/ReviewForm";
import { ActionForm } from "@/components/forms/ActionForm";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { PersonAvatar } from "@/components/ui/PersonAvatar";

export const metadata: Metadata = { title: "ใบสมัครผ่านลิงก์" };

const DECISIONS = [
  { value: "accept", label: "รับเข้าทีม" },
  { value: "decline", label: "ไม่รับ (ยกเลิกใบสมัคร)" },
];

export default async function ApplicationsPage() {
  const { universityId } = await requireUniversity();
  const [link, apps, officialApps] = await Promise.all([getRegistrationLink(universityId), listApplications(universityId), listOfficialApplications(universityId)]);
  const url = link.registrationToken ? `${getEnv().APP_URL.replace(/\/$/, "")}/backend/register/${link.registrationToken}` : null;

  // Group applications by sport → event, keeping the service's order.
  const groups = new Map<string, { sport: string; event: string; team: number; max: number; items: typeof apps }>();
  for (const a of apps) {
    const g = groups.get(a.entryId) ?? { sport: a.entry.sportEvent.sport.nameTh, event: a.entry.sportEvent.nameTh, team: a.entry._count.registrations, max: a.entry.sportEvent.maxAthletes, items: [] };
    g.items.push(a);
    groups.set(a.entryId, g);
  }
  const officialGroups = new Map<string, { sport: string; team: number; max: number; items: typeof officialApps }>();
  for (const o of officialApps) {
    const g = officialGroups.get(o.sportId) ?? { sport: o.sport.nameTh, team: o.sport._count.officials, max: o.sport.maxOfficials, items: [] };
    g.items.push(o);
    officialGroups.set(o.sportId, g);
  }

  return (
    <>
      <PageHeader title="ใบสมัครผ่านลิงก์" description="ส่งลิงก์ให้นักกีฬาและผู้ควบคุมทีม/ผู้ฝึกสอนลงทะเบียนด้วยตนเอง แล้วคัดเลือกผู้สมัครเข้าทีมตามชนิดกีฬา" breadcrumbs={[{ label: "ใบสมัครผ่านลิงก์" }]} />
      <div className="stack" style={{ gap: 20 }}>
        <section className="card">
          <div className="card-header">
            <h2>
              <Link2 size={20} /> ลิงก์ลงทะเบียนของมหาวิทยาลัย
            </h2>
            <span className={`badge ${link.registrationLinkOpen ? "badge-success" : "badge-danger"}`}>{link.registrationLinkOpen ? "เปิดรับ" : "ปิดอยู่"}</span>
          </div>
          <div className="card-body stack">
            {url && link.registrationLinkOpen ? (
              <>
                <input className="input mono" readOnly value={url} aria-label="ลิงก์ลงทะเบียน" />
                <div className="row">
                  <CopyLinkButton url={url} />
                  <a href={url} target="_blank" rel="noopener noreferrer" className="btn">
                    <ExternalLink size={16} /> เปิดดูแบบฟอร์ม
                  </a>
                  <ActionForm action={updateRegistrationLinkAction}>
                    <input type="hidden" name="op" value="close" />
                    <SubmitButton className="btn btn-danger" pendingText="...">
                      <Power size={16} /> ปิดลิงก์
                    </SubmitButton>
                  </ActionForm>
                  <ActionForm action={updateRegistrationLinkAction}>
                    <input type="hidden" name="op" value="regenerate" />
                    <ConfirmButton className="btn" tone="primary" title="สร้างลิงก์ใหม่" message="ลิงก์เดิมที่ส่งไปแล้วจะใช้งานไม่ได้อีก ต้องการสร้างลิงก์ใหม่ใช่หรือไม่?" confirmText="สร้างลิงก์ใหม่">
                      <RefreshCw size={16} /> สร้างลิงก์ใหม่
                    </ConfirmButton>
                  </ActionForm>
                </div>
                <p className="small muted">ส่งลิงก์นี้ให้บุคลากรของมหาวิทยาลัยท่านเท่านั้น ผู้สมัครจะต้องให้ความยินยอม (PDPA) และแนบหลักฐานการเป็นบุคลากร (PDF หรือรูปภาพ) ผู้สมัครเลือกได้ว่าจะสมัครเป็นนักกีฬา หรือผู้จัดการทีม/ผู้ควบคุมทีม/ผู้ฝึกสอน โดยเลือกได้เฉพาะรายการและชนิดกีฬาที่มหาวิทยาลัยส่งไว้ในหน้า “กีฬาที่เปิดแข่งขัน”</p>
              </>
            ) : (
              <div className="row-between">
                <span className="muted">ลิงก์ปิดอยู่ ผู้สมัครไม่สามารถลงทะเบียนด้วยตนเองได้</span>
                <ActionForm action={updateRegistrationLinkAction}>
                  <input type="hidden" name="op" value="open" />
                  <SubmitButton className="btn btn-primary" pendingText="...">
                    <Power size={16} /> เปิดลิงก์ลงทะเบียน
                  </SubmitButton>
                </ActionForm>
              </div>
            )}
          </div>
        </section>

        <h2 className="form-section-title">
          <Trophy size={18} /> ใบสมัครนักกีฬา ({apps.length})
        </h2>
        {groups.size === 0 ? (
          <section className="card">
            <EmptyState icon={<Inbox size={30} />} title="ยังไม่มีใบสมัครนักกีฬารอคัดเลือก" description="เมื่อนักกีฬาลงทะเบียนผ่านลิงก์ ใบสมัครจะปรากฏที่นี่ แยกตามชนิดกีฬาและรายการ" />
          </section>
        ) : (
          [...groups.entries()].map(([entryId, g]) => (
            <section key={entryId} className="card">
              <div className="card-header" style={{ background: "var(--c-primary-50)", borderRadius: "var(--radius-lg) var(--radius-lg) 0 0" }}>
                <h2>
                  {g.sport} · {g.event}
                </h2>
                <span className="small muted">
                  ใบสมัคร {g.items.length} คน · ในทีมแล้ว {g.team}/{g.max} คน
                </span>
              </div>
              <ReviewForm action={decideApplicationsAction} total={g.items.length} options={DECISIONS} hideNote>
                <div className="table-wrap">
                  <table className="table table-stack">
                    <thead>
                      <tr>
                        <th className="col-check">
                          <span className="sr-only">เลือก</span>
                        </th>
                        <th>ผู้สมัคร</th>
                        <th>เพศ / อายุ</th>
                        <th>โทรศัพท์</th>
                        <th>หลักฐาน</th>
                        <th>ยินยอม (PDPA)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {g.items.map((a) => (
                        <tr key={a.id}>
                          <td className="col-check" data-label="">
                            <input type="checkbox" name="ids" value={a.id} aria-label={`เลือก ${fullName(a.person)}`} style={{ width: 18, height: 18, accentColor: "var(--c-primary)" }} />
                          </td>
                          <td data-label="ผู้สมัคร">
                            <div className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
                              <PersonAvatar photoId={a.person.photoDocumentId} name={a.person.firstName} />
                              <div>
                                <div className="cell-title">{fullName(a.person)}</div>
                                <div className="cell-sub mono">{maskNationalId(a.person.nationalIdLast4)}</div>
                              </div>
                            </div>
                          </td>
                          <td data-label="เพศ / อายุ" className="nowrap">
                            {GENDER_LABEL[a.person.gender]} · {calculateAge(a.person.birthDate) ?? "-"} ปี
                          </td>
                          <td data-label="โทรศัพท์">{a.person.phone ?? "-"}</td>
                          <td data-label="หลักฐาน">
                            {a.person.documents[0] ? (
                              <a href={`/api/files/${a.person.documents[0].id}`} target="_blank" rel="noopener noreferrer" className="btn btn-sm">
                                <ExternalLink size={14} /> ดูหลักฐาน
                              </a>
                            ) : (
                              <span className="badge badge-danger">ไม่มีไฟล์</span>
                            )}
                          </td>
                          <td data-label="ยินยอม" className="small nowrap">
                            {formatThaiDate(a.person.consentAt, true)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </ReviewForm>
            </section>
          ))
        )}

        <h2 className="form-section-title" style={{ marginTop: 8 }}>
          <UserCog size={18} /> ใบสมัครผู้จัดการทีม / ผู้ควบคุมทีม / ผู้ฝึกสอน ({officialApps.length})
        </h2>
        {officialGroups.size === 0 ? (
          <section className="card">
            <EmptyState icon={<Inbox size={30} />} title="ยังไม่มีใบสมัครผู้ควบคุมทีม/ผู้ฝึกสอนรอคัดเลือก" description="เมื่อผู้ควบคุมทีมหรือผู้ฝึกสอนลงทะเบียนผ่านลิงก์ ใบสมัครจะปรากฏที่นี่ แยกตามชนิดกีฬา" />
          </section>
        ) : (
          [...officialGroups.entries()].map(([sportId, g]) => (
            <section key={sportId} className="card">
              <div className="card-header" style={{ background: "var(--c-primary-50)", borderRadius: "var(--radius-lg) var(--radius-lg) 0 0" }}>
                <h2>{g.sport}</h2>
                <span className="small muted">
                  ใบสมัคร {g.items.length} คน · ในทีมแล้ว {g.team}/{g.max} คน
                </span>
              </div>
              <ReviewForm action={decideApplicationsAction} total={g.items.length} options={DECISIONS} hideNote>
                <input type="hidden" name="kind" value="official" />
                <div className="table-wrap">
                  <table className="table table-stack">
                    <thead>
                      <tr>
                        <th className="col-check">
                          <span className="sr-only">เลือก</span>
                        </th>
                        <th>ผู้สมัคร</th>
                        <th>ตำแหน่ง</th>
                        <th>โทรศัพท์</th>
                        <th>หลักฐาน</th>
                        <th>ยินยอม (PDPA)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {g.items.map((o) => (
                        <tr key={o.id}>
                          <td className="col-check" data-label="">
                            <input type="checkbox" name="ids" value={o.id} aria-label={`เลือก ${fullName(o.person)}`} style={{ width: 18, height: 18, accentColor: "var(--c-primary)" }} />
                          </td>
                          <td data-label="ผู้สมัคร">
                            <div className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
                              <PersonAvatar photoId={o.person.photoDocumentId} name={o.person.firstName} />
                              <div>
                                <div className="cell-title">{fullName(o.person)}</div>
                                <div className="cell-sub mono">{maskNationalId(o.person.nationalIdLast4)}</div>
                              </div>
                            </div>
                          </td>
                          <td data-label="ตำแหน่ง">
                            <span className="badge badge-primary">{POSITION_LABEL[o.position]}</span>
                          </td>
                          <td data-label="โทรศัพท์">{o.person.phone ?? "-"}</td>
                          <td data-label="หลักฐาน">
                            {o.person.documents[0] ? (
                              <a href={`/api/files/${o.person.documents[0].id}`} target="_blank" rel="noopener noreferrer" className="btn btn-sm">
                                <ExternalLink size={14} /> ดูหลักฐาน
                              </a>
                            ) : (
                              <span className="badge badge-danger">ไม่มีไฟล์</span>
                            )}
                          </td>
                          <td data-label="ยินยอม" className="small nowrap">
                            {formatThaiDate(o.person.consentAt, true)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </ReviewForm>
            </section>
          ))
        )}
      </div>
    </>
  );
}
