"use client";

import { useState } from "react";
import { Clock, ExternalLink, HeartHandshake, Mail, MapPin, Phone, QrCode, ShieldAlert } from "lucide-react";
import { DemoBadge } from "./DemoBadge";
import { Dialog } from "./Dialog";
import { CONTACT } from "./content";
import { useLocale } from "./i18n";

export function ContactSection() {
  const [qr, setQr] = useState(false);
  const { t, b } = useLocale();
  return (
    <section id="contact" className="scroll-mt-20 border-b border-border/80 bg-card py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{t("ศูนย์อำนวยการและติดต่อสอบถาม", "Command & Support Center")}</h2>
          <DemoBadge />
          <p className="mt-2 text-base text-muted-foreground">{t("กองอำนวยการจัดการแข่งขัน มหาวิทยาลัยราชภัฏมหาสารคาม พร้อมให้บริการข้อมูลและประสานงานฉุกเฉินตลอดช่วงการแข่งขัน", "Official Competition Headquarters at Rajabhat Maha Sarakham University for inquiries and medical coordination.")}</p>
        </div>
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-border bg-background p-6 dark:bg-muted">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-primary">
                <HeartHandshake className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{b(CONTACT.tagline)}</span>
              </div>
              <h3 className="mt-2 text-lg font-bold text-foreground">{b(CONTACT.office)}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{b(CONTACT.address)}</p>
              <div className="mt-5 grid grid-cols-1 gap-4 border-t border-border/80 pt-5 sm:grid-cols-2 dark:border-border">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{t("โทรศัพท์กองอำนวยการ", "Headquarters Desk")}</p>
                  <p className="mt-1 inline-flex items-center gap-2 font-mono text-sm font-semibold text-foreground tabular-nums"><Phone className="h-4 w-4 text-primary" aria-hidden="true" /><span>{CONTACT.phone}</span></p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{t("ศูนย์ประสานงานฉุกเฉิน / การแพทย์สนาม", "Medical & Emergency Hotline")}</p>
                  <p className="mt-1 inline-flex items-center gap-2 font-mono text-sm font-bold text-destructive tabular-nums"><ShieldAlert className="h-4 w-4" aria-hidden="true" /><span>{CONTACT.emergency}</span></p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{t("อีเมลทางการ", "Official Email")}</p>
                  <p className="mt-1 inline-flex items-center gap-2 text-sm font-medium text-foreground"><Mail className="h-4 w-4 text-primary" aria-hidden="true" /><span>{CONTACT.email}</span></p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground">{t("เวลาทำการช่วงการแข่งขัน", "Support Hours During Games")}</p>
                  <p className="mt-1 inline-flex items-center gap-2 text-sm font-medium text-foreground"><Clock className="h-4 w-4 text-primary" aria-hidden="true" /><span>{b(CONTACT.hours)}</span></p>
                </div>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-border/80 pt-5 dark:border-border">
                <button type="button" onClick={() => setQr(true)} className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary">
                  <QrCode className="h-4 w-4" aria-hidden="true" /><span>{t("เปิด QR Code · LINE Official", "Show LINE Official QR")}</span>
                </button>
                <a href={CONTACT.mapUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-4 text-xs font-semibold text-foreground transition-colors hover:bg-muted dark:bg-muted">
                  <MapPin className="h-4 w-4 text-primary" aria-hidden="true" /><span>{t("เปิดใน Google Maps", "Open in Google Maps")}</span><ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-background p-6 lg:col-span-5 dark:bg-muted">
            <h3 className="text-lg font-bold text-foreground">{t("ส่งข้อความถึงกองอำนวยการ", "Message Competition Support")}</h3>
            <p className="mt-3 text-muted-foreground">{t("แบบฟอร์มติดต่อยังไม่เปิดรับข้อความ", "The inquiry form is not open yet.")}</p>
          </div>
        </div>
      </div>
      <Dialog open={qr} onClose={() => setQr(false)} title="LINE">
        <p>{t("รอประกาศจากผู้จัดการแข่งขัน", "Awaiting publication by the organizers.")}</p>
      </Dialog>
    </section>
  );
}
