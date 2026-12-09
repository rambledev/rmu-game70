"use client";

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { Modal } from "@/components/ui/Modal";

interface ConfirmButtonProps {
  children: ReactNode;
  title: string;
  message: ReactNode;
  confirmText?: string;
  className?: string;
  tone?: "danger" | "primary";
  /** name/value submitted with the form (e.g. intent=delete) */
  name?: string;
  value?: string;
  disabled?: boolean;
}

/**
 * A submit button that asks for confirmation first. Must be rendered inside a
 * <form>; on confirm it submits that form (with this button as submitter).
 */
export function ConfirmButton({ children, title, message, confirmText = "ยืนยัน", className = "btn btn-danger", tone = "danger", name, value, disabled }: ConfirmButtonProps) {
  const [open, setOpen] = useState(false);
  const hiddenSubmit = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)} disabled={disabled}>
        {children}
      </button>
      <button ref={hiddenSubmit} type="submit" name={name} value={value} hidden tabIndex={-1} aria-hidden="true" />
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={
          <span className="row" style={{ "--gap": "8px" } as CSSProperties}>
            <AlertTriangle size={20} color={tone === "danger" ? "var(--c-danger)" : "var(--c-gold)"} /> {title}
          </span>
        }
        footer={
          <>
            <button type="button" className="btn" onClick={() => setOpen(false)}>
              ยกเลิก
            </button>
            <button
              type="button"
              className={tone === "danger" ? "btn btn-danger-solid" : "btn btn-primary"}
              onClick={() => {
                setOpen(false);
                const btn = hiddenSubmit.current;
                btn?.form?.requestSubmit(btn);
              }}
            >
              {confirmText}
            </button>
          </>
        }
      >
        <div>{message}</div>
      </Modal>
    </>
  );
}
