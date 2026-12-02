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

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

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
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    const previousActiveElement =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    document.body.style.overflow = "hidden";

    // Mark background siblings inert while custom portal modal is open
    const inertSiblings: HTMLElement[] = [];
    for (const child of Array.from(document.body.children)) {
      if (
        child instanceof HTMLElement &&
        child !== backdropRef.current &&
        child.tagName !== "SCRIPT" &&
        child.tagName !== "STYLE" &&
        !child.hasAttribute("inert")
      ) {
        child.setAttribute("inert", "");
        inertSiblings.push(child);
      }
    }

    if (initialFocusRef?.current) {
      initialFocusRef.current.focus();
    } else {
      panelRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)?.focus();
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;

      const focusables = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      );
      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && (document.activeElement === first || !panelRef.current.contains(document.activeElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !panelRef.current.contains(document.activeElement))) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      for (const el of inertSiblings) {
        el.removeAttribute("inert");
      }
      if (previousActiveElement?.isConnected) {
        previousActiveElement.focus();
      }
    };
  }, [initialFocusRef, open]);

  if ((!open && !closing) || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      ref={backdropRef}
      aria-hidden={open ? undefined : true}
      inert={open ? undefined : true}
      className={`fixed inset-0 z-50 flex min-h-dvh items-center justify-center overflow-hidden overscroll-contain bg-black/50 py-4 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] backdrop-blur-xs ${
        open
          ? "animate-backdrop-in"
          : "animate-backdrop-out pointer-events-none"
      }`}
      onClick={() => onCloseRef.current()}
    >
      <div
        ref={panelRef}
        role={open ? "dialog" : undefined}
        aria-modal={open ? true : undefined}
        aria-labelledby={open ? ariaLabelledBy : undefined}
        onClick={(e) => e.stopPropagation()}
        className={`max-h-[calc(100dvh-2rem)] w-full overflow-y-auto overscroll-contain rounded-[12px] border border-border bg-card p-6 shadow-lg ${panelClassName} ${
          open ? "animate-modal-in" : "animate-modal-out"
        }`}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}
