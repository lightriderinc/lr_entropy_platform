"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MdClose, MdInfoOutline } from "react-icons/md";

const VIEWPORT_MARGIN = 8;
const GAP = 6;

/**
 * "ⓘ" button that opens a panel of longer, structured explanation (several
 * paragraphs, lists) for a dashboard section. HintIcon is for one-line hints;
 * this is for "what is this, how is it computed, how to read it".
 *
 * Click to open or close; Escape or a click outside closes it. The panel is
 * portalled with fixed, viewport-clamped positioning so a card's
 * overflow-hidden never clips it. `children` may be server-rendered.
 */
export default function InfoPopover({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; maxHeight: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useLayoutEffect(() => {
    if (!open) return;
    function reposition() {
      const button = buttonRef.current;
      const panel = panelRef.current;
      if (!button || !panel) return;
      const b = button.getBoundingClientRect();
      const width = panel.offsetWidth;
      const left = Math.min(
        Math.max(b.left + b.width / 2 - width / 2, VIEWPORT_MARGIN),
        Math.max(window.innerWidth - width - VIEWPORT_MARGIN, VIEWPORT_MARGIN),
      );
      // Open below the icon; flip above when there's clearly more room there.
      const below = window.innerHeight - b.bottom - GAP - VIEWPORT_MARGIN;
      const above = b.top - GAP - VIEWPORT_MARGIN;
      const height = panel.scrollHeight;
      if (below >= Math.min(height, 320) || below >= above) {
        setPos({ top: b.bottom + GAP, left, maxHeight: below });
      } else {
        const maxHeight = above;
        setPos({ top: b.top - GAP - Math.min(height, maxHeight), left, maxHeight });
      }
    }
    reposition();
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    function onPointer(e: PointerEvent) {
      const t = e.target as Node;
      if (!panelRef.current?.contains(t) && !buttonRef.current?.contains(t)) setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    <span className="inline-flex">
      <button
        ref={buttonRef}
        type="button"
        aria-label={`About: ${title}`}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((o) => !o)}
        className="flex h-5 w-5 items-center justify-center text-base leading-none text-gray-400 transition-colors hover:text-gray-700"
      >
        <MdInfoOutline />
      </button>
      {open &&
        createPortal(
          <div
            ref={panelRef}
            id={panelId}
            role="dialog"
            aria-label={title}
            style={{
              position: "fixed",
              top: pos?.top ?? -9999,
              left: pos?.left ?? -9999,
              maxHeight: pos?.maxHeight,
            }}
            className="z-50 w-[min(28rem,calc(100vw-16px))] overflow-y-auto default-radius border border-gray-200 bg-white p-4 text-left text-sm font-normal text-gray-700 shadow-xl"
          >
            <div className="mb-2 flex items-start justify-between gap-3">
              <h3 className="text-base font-semibold text-gray-800">{title}</h3>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setOpen(false)}
                className="shrink-0 text-lg text-gray-400 transition-colors hover:text-gray-700"
              >
                <MdClose />
              </button>
            </div>
            <div className="space-y-3 leading-relaxed [&_li]:ml-4 [&_li]:list-disc [&_code]:rounded [&_code]:bg-gray-100 [&_code]:px-1 [&_code]:text-xs [&_h4]:mb-1 [&_h4]:font-semibold [&_h4]:text-gray-800 [&_ul]:space-y-1">
              {children}
            </div>
          </div>,
          document.body,
        )}
    </span>
  );
}
