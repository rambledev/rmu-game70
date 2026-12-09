"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { useFormContext } from "@/components/forms/ActionForm";

interface SubmitButtonProps {
  children: ReactNode;
  className?: string;
  pendingText?: string;
  name?: string;
  value?: string;
  disabled?: boolean;
}

export function SubmitButton({ children, className = "btn btn-primary", pendingText = "กำลังบันทึก...", name, value, disabled }: SubmitButtonProps) {
  const status = useFormStatus();
  const ctx = useFormContext();
  const pending = status.pending || ctx.pending;
  return (
    <button type="submit" className={className} disabled={pending || disabled} name={name} value={value} aria-busy={pending}>
      {pending ? (
        <>
          <Loader2 size={16} className="spin" aria-hidden="true" />
          {pendingText}
        </>
      ) : (
        children
      )}
    </button>
  );
}
