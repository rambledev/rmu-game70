"use client";

import { Copy } from "lucide-react";
import { useToast } from "@/components/ui/Toast";

export function CopyLinkButton({ url }: { url: string }) {
  const toast = useToast();
  return (
    <button
      type="button"
      className="btn btn-primary"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          toast.show("คัดลอกลิงก์แล้ว นำไปส่งให้นักกีฬาได้เลย", "success");
        } catch {
          toast.show("ไม่สามารถคัดลอกได้ กรุณาคัดลอกลิงก์ด้วยตนเอง", "error");
        }
      }}
    >
      <Copy size={16} /> คัดลอกลิงก์
    </button>
  );
}
