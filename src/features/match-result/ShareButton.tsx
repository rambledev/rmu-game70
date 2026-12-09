"use client";

import { Share2 } from "lucide-react";
import { useToast } from "@/components/ui/Toast";

/** Native share sheet on mobile, copy-link elsewhere. */
export function ShareButton({ title }: { title: string }) {
  const toast = useToast();
  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.show("คัดลอกลิงก์แล้ว", "success");
      }
    } catch (error) {
      if (process.env.NODE_ENV === "development") console.warn("[ShareButton][share] cancelled or failed", { error });
    }
  };
  return (
    <button type="button" className="btn" onClick={share}>
      <Share2 size={16} /> แชร์ผลการแข่งขัน
    </button>
  );
}
