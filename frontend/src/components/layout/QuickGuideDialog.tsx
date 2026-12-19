"use client";

import { useEffect, useRef } from "react";
import PixelIcon from "@/components/pixel/PixelIcon";

interface QuickGuideDialogProps {
  open: boolean;
  onClose: () => void;
}

export default function QuickGuideDialog({
  open,
  onClose,
}: QuickGuideDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) onClose();
    };

    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="guide-dialog-title"
      onClose={onClose}
      className="pixel-dialog"
    >
      <div className="p-5 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3 border-b-2 border-dashed border-[#b59467] pb-3">
          <div>
            <p className="pixel-label text-[10px] text-[#7b4426] m-0">
              HOW THIS WORKS
            </p>
            <h2
              id="guide-dialog-title"
              className="pixel-heading text-xl font-bold text-[#241a26] m-0 mt-1"
            >
              Shaadi Courtyard Quick Guide
            </h2>
          </div>
          <form method="dialog">
            <button
              type="submit"
              className="pixel-btn pixel-btn--ghost pixel-btn--icon"
              aria-label="Close guide"
              autoFocus
            >
              <PixelIcon name="close" size={14} />
            </button>
          </form>
        </div>

        <ol className="m-0 pl-5 flex flex-col gap-2.5 text-[13px] text-[#2c1d18]">
          <li>
            <strong className="text-[#7b4426]">1. Solve Seating:</strong>{" "}
            Seats all 400 guests across 42 garden tables while keeping feuding
            guests apart, wheelchairs on ramp tables, and families together.
          </li>
          <li>
            <strong className="text-[#b81632]">2. Simulate Late RSVP:</strong>{" "}
            Adds 8 surprise guests (including 1 wheelchair guest) and runs an
            incremental re-solve with minimal disruption to seated guests.
          </li>
          <li>
            <strong className="text-[#196566]">3. Inspect &amp; Adjust:</strong>{" "}
            Click any banquet table on the lawn to view guests in the side
            parchment scroll, inspect alerts, manually move a guest, or set
            each table between 5 and 10 seats.
          </li>
        </ol>

        <div className="grid grid-cols-2 gap-2.5 bg-[#fff8e6] border-2 border-[#7b4426] p-3 text-[11px] text-[#241a26]">
          <div className="flex items-center gap-2">
            <PixelIcon name="flame" size={14} className="text-[#ef8e38]" />
            <span>Warm Zone (Braziers)</span>
          </div>
          <div className="flex items-center gap-2">
            <PixelIcon name="door" size={14} className="text-[#196566]" />
            <span>Draught Zone (Doors)</span>
          </div>
          <div className="flex items-center gap-2">
            <PixelIcon name="wheelchair" size={14} className="text-[#1e6b35]" />
            <span>Wheelchair Ramp</span>
          </div>
          <div className="flex items-center gap-2">
            <PixelIcon name="eye" size={14} className="text-[#d42d49]" />
            <span>Mandap Stage View</span>
          </div>
        </div>

        <div className="flex justify-end">
          <form method="dialog">
            <button type="submit" className="pixel-btn pixel-btn--primary">
              GOT IT
            </button>
          </form>
        </div>
      </div>
    </dialog>
  );
}
