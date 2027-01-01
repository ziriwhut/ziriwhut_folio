"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { clampCropOffset, computeImageDrawRect } from "@/lib/comp-card/crop-math";
import { resetCrop } from "@/lib/comp-card/crop-math";
import type { CropState } from "@/lib/comp-card/types";

const ZOOM_MIN = 1;
const ZOOM_MAX = 3;

export interface ImageCropModalProps {
  open: boolean;
  /** Target slot aspect ratio, width / height (e.g. 4/3, 4/5, 3/4). */
  aspectRatio: number;
  /** Full-resolution source image URL. Never mutated — only read for preview. */
  imageSrc: string;
  /** Crop state to start from (the slot's existing crop, or DEFAULT_CROP). */
  initialCrop: CropState;
  /** Bilingual header label, e.g. "Hero photo / รูปหลัก". */
  title: string;
  onApply: (crop: CropState) => void;
  onCancel: () => void;
}

interface NaturalSize {
  w: number;
  h: number;
}

/**
 * Drag-to-pan / zoom crop editor for one Comp Card photo slot.
 *
 * Renders the source image at its natural resolution inside an
 * aspect-ratio-locked frame, positioned with the exact same geometry
 * `computeImageDrawRect` produces for CompCardSheet's on-screen/print
 * rendering and the Canvas exporter — so what's previewed here is what
 * ends up on the sheet and in the exported PNG, pixel-for-pixel relative
 * framing. Nothing here ever touches the original image file; only the
 * normalized `{ zoom, offsetX, offsetY }` crop state is produced, and only
 * once the user presses Apply.
 */
export function ImageCropModal({
  open,
  aspectRatio,
  imageSrc,
  initialCrop,
  title,
  onApply,
  onCancel,
}: ImageCropModalProps) {
  const [crop, setCrop] = useState<CropState>(initialCrop);
  const [natural, setNatural] = useState<NaturalSize | null>(null);
  const [frameSize, setFrameSize] = useState<NaturalSize>({ w: 0, h: 0 });

  const frameRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startCrop: CropState;
  } | null>(null);

  // Reset local state to the slot's current crop whenever the modal opens
  // for a (possibly different) photo/slot.
  useEffect(() => {
    if (open) {
      setCrop(initialCrop);
      setNatural(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, imageSrc]);

  // Track the frame's actual on-screen size so pan/zoom math uses real
  // pixels, not assumed ones — the frame is responsive (desktop/iPad/mobile).
  useLayoutEffect(() => {
    if (!open) return;
    const el = frameRef.current;
    if (!el) return;

    const update = () =>
      setFrameSize({ w: el.clientWidth, h: el.clientHeight });
    update();

    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [open, aspectRatio]);

  // Escape to close + body scroll lock while the modal is mounted/open.
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKeyDown);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onCancel]);

  if (!open) return null;

  // Cover-fit draw rect at the current zoom (offset doesn't affect
  // drawW/drawH, only left/top), used both to render the image and to
  // derive how many pixels of pan slack exist on each axis.
  const rect =
    natural && frameSize.w > 0 && frameSize.h > 0
      ? computeImageDrawRect(frameSize.w, frameSize.h, natural.w, natural.h, crop)
      : null;

  const maxOffX = rect ? Math.max(0, (rect.drawW - frameSize.w) / 2) : 0;
  const maxOffY = rect ? Math.max(0, (rect.drawH - frameSize.h) / 2) : 0;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!rect) return;
    (e.target as Element).setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startCrop: crop,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;

    // Dragging the image by dx/dy screen pixels moves it by that much on
    // screen, which — per computeImageDrawRect's
    // `left = center - offsetX * 2 * maxOffX` — means offsetX must move by
    // -dx / (2 * maxOffX) to track the pointer (and symmetrically for Y).
    const nextOffsetX =
      maxOffX > 0
        ? clampCropOffset(drag.startCrop.offsetX - dx / (2 * maxOffX))
        : 0;
    const nextOffsetY =
      maxOffY > 0
        ? clampCropOffset(drag.startCrop.offsetY - dy / (2 * maxOffY))
        : 0;

    setCrop((c) => ({ ...c, offsetX: nextOffsetX, offsetY: nextOffsetY }));
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  const handleZoom = (value: number) => {
    const zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, value));
    setCrop((c) => ({ ...c, zoom }));
  };

  const handleReset = () => setCrop(resetCrop());

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex w-full max-w-md flex-col gap-4 rounded-theme border border-line bg-bg p-4 sm:p-6"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-ink">{title}</h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close / ปิด"
            className="text-xs uppercase tracking-wide text-muted transition-colors hover:text-ink"
          >
            Close / ปิด
          </button>
        </div>

        <div
          ref={frameRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          style={{ aspectRatio: `${aspectRatio}`, touchAction: "none" }}
          className="relative w-full cursor-grab touch-none overflow-hidden rounded-theme border border-line bg-surface active:cursor-grabbing"
        >
          {/* Natural-size <img>, absolutely positioned per computeImageDrawRect —
              identical geometry to CompCardSheet's preview/print and the
              Canvas exporter. Browsers apply EXIF orientation to <img>
              natively, so naturalWidth/naturalHeight are already correct. */}
          <img
            src={imageSrc}
            alt=""
            draggable={false}
            onLoad={(e) => {
              const img = e.currentTarget;
              setNatural({ w: img.naturalWidth, h: img.naturalHeight });
            }}
            style={
              rect
                ? {
                    position: "absolute",
                    left: rect.left,
                    top: rect.top,
                    width: rect.drawW,
                    height: rect.drawH,
                    maxWidth: "none",
                    userSelect: "none",
                    pointerEvents: "none",
                  }
                : { display: "none" }
            }
          />
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor="comp-card-crop-zoom"
            className="text-xs uppercase tracking-wide text-muted"
          >
            Zoom / ซูม
          </label>
          <input
            id="comp-card-crop-zoom"
            type="range"
            min={ZOOM_MIN}
            max={ZOOM_MAX}
            step={0.01}
            value={crop.zoom}
            onChange={(e) => handleZoom(Number(e.target.value))}
            className="accent-[var(--accent)]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="rounded-theme border border-line px-3 py-1.5 text-xs uppercase tracking-wide text-muted transition-colors hover:text-ink"
          >
            Reset Frame / รีเซ็ตกรอบ
          </button>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-theme border border-line bg-bg px-4 py-1.5 text-sm text-ink transition-colors hover:border-accent"
            >
              Cancel / ยกเลิก
            </button>
            <button
              type="button"
              onClick={() => onApply(crop)}
              className="rounded-theme bg-accent px-4 py-1.5 text-sm font-medium text-bg transition-opacity hover:opacity-80"
            >
              Apply / ยืนยัน
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
