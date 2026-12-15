import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { anuphan } from "@/fonts";
import { ToastProvider } from "@/components/ui/Toast";
import "./globals.css";


export const metadata: Metadata = {
  title: { default: "TAKASILA GAMES 2027 | ระบบลงทะเบียนการแข่งขันกีฬา", template: "%s | TAKASILA GAMES 2027" },
  description: "ระบบลงทะเบียนการแข่งขันกีฬามหาวิทยาลัยราชภัฏกลุ่มภาคตะวันออกเฉียงเหนือ เจ้าภาพ มหาวิทยาลัยราชภัฏมหาสารคาม",
  robots: { index: false, follow: false },
  icons: {
    icon: [
      { url: "/images/favicon-48.png", sizes: "48x48", type: "image/png" },
      { url: "/images/logo-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/images/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#2e8b70",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="th" className={anuphan.variable}>
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
