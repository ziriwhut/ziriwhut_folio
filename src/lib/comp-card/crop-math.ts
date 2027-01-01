import type { CropState } from "./types";

/** Clamps a normalized crop offset to -0.5..0.5. */
export function clampCropOffset(v: number): number {
  return Math.max(-0.5, Math.min(0.5, v));
}

/** A fresh, centered, unzoomed crop — the default state for a newly-assigned photo. */
export function resetCrop(): CropState {
  return { zoom: 1, offsetX: 0, offsetY: 0 };
}

export interface ImageDrawRect {
  /** Effective scale applied to the source image (cover-fit scale * zoom). */
  scale: number;
  /** Drawn width/height, in the same units as frameW/frameH. */
  drawW: number;
  drawH: number;
  /** Top-left of the drawn image, relative to the frame's top-left (same units). */
  left: number;
  top: number;
}

/**
 * Cover-crop math: scales `imgW x imgH` to fully cover `frameW x frameH` —
 * whichever dimension is the tighter fit sets the scale, so the image always
 * overflows (or exactly matches) the frame on the other axis. No blank gaps
 * are possible regardless of image orientation vs. slot aspect ratio.
 *
 * `crop.zoom` (clamped to >=1) scales further in from that cover-fit.
 * `crop.offsetX/Y` (clamped to -0.5..0.5) pan within the resulting overflow,
 * clamped per-axis to the exact range that keeps the image still fully
 * covering the frame — so panning can never reveal a gap either.
 *
 * Shared verbatim by CompCardSheet's preview/print rendering and any future
 * Canvas 2D exporter, so framing is guaranteed pixel-identical across all
 * three (see COMP_CARD_PLAN.md § Crop model).
 */
export function computeImageDrawRect(
  frameW: number,
  frameH: number,
  imgW: number,
  imgH: number,
  crop: CropState
): ImageDrawRect {
  if (frameW <= 0 || frameH <= 0 || imgW <= 0 || imgH <= 0) {
    return { scale: 1, drawW: frameW, drawH: frameH, left: 0, top: 0 };
  }

  const coverScale = Math.max(frameW / imgW, frameH / imgH);
  const zoom = Math.max(1, crop.zoom);
  const scale = coverScale * zoom;
  const drawW = imgW * scale;
  const drawH = imgH * scale;

  // How far the drawn image can shift on each axis before its edge would
  // retreat inside the frame (0 when that axis is the exact cover-fit axis,
  // i.e. there is no slack to pan on it).
  const maxOffX = Math.max(0, (drawW - frameW) / 2);
  const maxOffY = Math.max(0, (drawH - frameH) / 2);

  const offX = clampCropOffset(crop.offsetX);
  const offY = clampCropOffset(crop.offsetY);

  const left = (frameW - drawW) / 2 - offX * 2 * maxOffX;
  const top = (frameH - drawH) / 2 - offY * 2 * maxOffY;

  return { scale, drawW, drawH, left, top };
}
