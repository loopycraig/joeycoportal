"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";

// A small wrapper around the native <dialog>: focus trapping, Escape to close
// and the backdrop all come from the browser.
export function Modal({
  open,
  onClose,
  title,
  size = "md",
  large = false,
  closeOnBackdrop = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  /** "lg" for documents. */
  size?: "md" | "lg";
  /** Bigger title, close button and text, for the Host's pre-match pages. */
  large?: boolean;
  /** Clicking outside closes it. Off by default: most modals here hold forms that would be lost. */
  closeOnBackdrop?: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  // Where the pointer went down, so dragging a text selection out of the dialog doesn't close it.
  const downOnBackdrop = useRef(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // The body stays mounted between openings; start each one at the top. After showModal:
      // a closed dialog is display: none, and scrolling it then does nothing.
      if (bodyRef.current) bodyRef.current.scrollTop = 0;
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      // The title bar and body fill the dialog, so the dialog element itself is only the target
      // when the click lands on the backdrop around it.
      onPointerDown={(e) => (downOnBackdrop.current = e.target === e.currentTarget)}
      onClick={(e) => {
        if (closeOnBackdrop && downOnBackdrop.current && e.target === e.currentTarget) onClose();
      }}
      // One scroll area, the body: the dialog itself is capped to the screen and can't scroll
      // (overflow: clip, not hidden, which focus can still scroll). open:flex, not flex, so a closed
      // dialog stays display: none.
      className={`max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] ${size === "lg" ? "max-w-2xl" : "max-w-md"} flex-col overflow-clip rounded-lg border bg-popover p-0 text-popover-foreground shadow-2xl backdrop:bg-black/60 open:flex`}
    >
      <div className={`flex shrink-0 items-center justify-between border-b ${large ? "h-16 px-5 sm:px-6" : "h-11 px-4"}`}>
        <h2 className={large ? "text-xl font-semibold" : "text-sm font-medium"}>{title}</h2>
        {large ? (
          <button
            type="button"
            onClick={onClose}
            className="-mr-2 inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-lg text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X aria-hidden className="size-5" />
            Close
          </button>
        ) : (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <X className="size-4" />
          </button>
        )}
      </div>
      {/* Long content scrolls here; the title bar stays put, and scrolling past the end doesn't move the page. */}
      <div ref={bodyRef} className={`min-h-0 flex-1 overflow-y-auto overscroll-contain ${large ? "p-5 sm:p-6" : "p-4"}`}>
        {open && children}
      </div>
    </dialog>
  );
}
