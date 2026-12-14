import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import "./site.css";

const lineSeed = localFont({
  src: [
    { path: "./fonts/LINESeedSansTH_W_Th.woff2", weight: "100", style: "normal" },
    { path: "./fonts/LINESeedSansTH_W_Rg.woff2", weight: "400", style: "normal" },
    { path: "./fonts/LINESeedSansTH_W_Bd.woff2", weight: "700", style: "normal" },
    { path: "./fonts/LINESeedSansTH_W_XBd.woff2", weight: "800", style: "normal" },
    { path: "./fonts/LINESeedSansTH_W_He.woff2", weight: "900", style: "normal" },
  ],
  variable: "--font-line-seed-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "กีฬานักศึกษามหาวิทยาลัยราชภัฏ กลุ่มภาคตะวันออกเฉียงเหนือ ครั้งที่ 47 | RMU 2027",
  description: "ตารางแข่งขัน ผลสด ถ่ายทอดสด และสรุปเหรียญรางวัล กีฬานักศึกษามหาวิทยาลัยราชภัฏ กลุ่มภาคตะวันออกเฉียงเหนือ ครั้งที่ 47 ณ มหาวิทยาลัยราชภัฏมหาสารคาม",
  icons: {
    icon: [
      { url: "/images/favicon-48.png", sizes: "48x48", type: "image/png" },
      { url: "/images/logo-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/images/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#065f46",
  width: "device-width",
  initialScale: 1,
};

// Applies the saved light/dark choice before first paint (no flash).
const THEME_INIT = `try{if(localStorage.getItem("site-theme")==="dark")document.documentElement.classList.add("dark")}catch(e){}`;

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="th" data-theme="rmu-games" className={lineSeed.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
