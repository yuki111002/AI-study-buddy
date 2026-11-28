"use client";

import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

interface ModalProps {
  open: boolean;
  closing?: boolean;
  onClose: () => void;
  ariaLabelledBy: string;
  initialFocusRef?: RefObject<HTMLElement | null>;
  panelClassName?: string;
  children: ReactNode;
}

export function Modal({
  open,
  closing = false,
  onClose,
  ariaLabelledBy,
  initialFocusRef,
  panelClassName = "",
  children,
}: ModalProps) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    initialFocusRef?.current?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onCloseRef.current();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [initialFocusRef, open]);

  if ((!open && !closing) || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      aria-hidden={open ? undefined : true}
      inert={open ? undefined : true}
      className={`fixed inset-0 z-50 flex min-h-dvh items-center justify-center bg-black/50 p-4 backdrop-blur-xs ${
        open
          ? "animate-backdrop-in"
          : "animate-backdrop-out pointer-events-none"
      }`}
      onClick={() => onCloseRef.current()}
    >
      <div
        role={open ? "dialog" : undefined}
        aria-modal={open ? true : undefined}
        aria-labelledby={open ? ariaLabelledBy : undefined}
        onClick={(e) => e.stopPropagation()}
        className={`w-full rounded-[12px] border border-border bg-card p-6 shadow-lg ${panelClassName} ${
          open ? "animate-modal-in" : "animate-modal-out"
        }`}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}
