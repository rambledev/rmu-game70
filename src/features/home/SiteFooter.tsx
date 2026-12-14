"use client";

import Link from "next/link";
import { useLocale } from "./i18n";
import { DEMO_NOTICE } from "./content";

export function SiteFooter() {
  const { locale, t } = useLocale();
  return (
    <footer lang={locale} className="border-t bg-muted px-4 py-8 text-sm">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
        <p>© {new Date().getFullYear()} · {t("มหาวิทยาลัยราชภัฏมหาสารคาม", "Rajabhat Maha Sarakham University")}</p>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/#contact">{t("ติดต่อผู้จัดการแข่งขัน", "Contact the organizers")}</Link>
          <Link className="inline-flex min-h-11 items-center text-muted-foreground underline-offset-4 hover:text-foreground hover:underline" href="/backend/login">{t("เข้าสู่ระบบ", "Sign in")}</Link>
        </div>
      </div>
      {DEMO_NOTICE && <p lang={locale} data-demo-notice="footer" className="mx-auto mt-4 max-w-7xl text-sm text-muted-foreground">{t("เว็บไซต์นี้จัดทำเพื่อสาธิตระบบ ข้อมูลการแข่งขันเป็นข้อมูลสมมติ", "This is a demo website. Competition data is fictional.")}</p>}
    </footer>
  );
}
