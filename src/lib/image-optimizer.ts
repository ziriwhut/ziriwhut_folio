// Browser-only canvas resize/re-encode pipeline for the /builder upload flow.
// No server round-trip: every step runs on the client via <canvas>.

export type ImageOutputFormat = "webp" | "jpeg" | "png" | "original";

export interface ImageOptimizeInfo {
  originalSize: number;
  optimizedSize: number;
  width: number;
  height: number;
  skipped: boolean;
  format: ImageOutputFormat;
  reason?: string;
}

export interface OptimizeImageResult extends ImageOptimizeInfo {
  file: File;
}

export interface OptimizeImageOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
}

const DEFAULT_MAX_DIMENSION = 1600;
const DEFAULT_QUALITY = 0.82;

let webpSupportCache: boolean | null = null;

/** Feature-detects WebP *encoding* support (decoding is near-universal; encoding via canvas is not). */
function supportsWebpEncoding(): boolean {
  if (webpSupportCache !== null) return webpSupportCache;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    webpSupportCache = canvas.toDataURL("image/webp").startsWith("data:image/webp");
  } catch {
    webpSupportCache = false;
  }
  return webpSupportCache;
}

function skipReasonFor(file: File): string | null {
  const name = file.name.toLowerCase();
  if (file.type === "image/svg+xml" || name.endsWith(".svg")) {
    return "SVG is already vector — skipped.";
  }
  if (file.type === "image/gif" || name.endsWith(".gif")) {
    return "GIF skipped (re-encoding would drop the animation).";
  }
  return null;
}

function loadImage(file: File): Promise<{ img: HTMLImageElement; revoke: () => void }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, revoke: () => URL.revokeObjectURL(url) });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Failed to decode image"));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

function skipResult(file: File, reason: string): OptimizeImageResult {
  return {
    file,
    originalSize: file.size,
    optimizedSize: file.size,
    width: 0,
    height: 0,
    skipped: true,
    format: "original",
    reason,
  };
}

/**
 * Resizes an uploaded image to fit within maxWidth/maxHeight (aspect ratio
 * preserved) and re-encodes it as WebP, falling back to the original format
 * when the browser can't encode WebP. Re-encoding via canvas also strips any
 * embedded EXIF metadata. SVGs and GIFs pass through untouched.
 */
export async function optimizeImage(
  file: File,
  options: OptimizeImageOptions = {}
): Promise<OptimizeImageResult> {
  const maxWidth = options.maxWidth ?? DEFAULT_MAX_DIMENSION;
  const maxHeight = options.maxHeight ?? DEFAULT_MAX_DIMENSION;
  const quality = options.quality ?? DEFAULT_QUALITY;

  const skip = skipReasonFor(file);
  if (skip) return skipResult(file, skip);

  let img: HTMLImageElement;
  let revoke: () => void;
  try {
    ({ img, revoke } = await loadImage(file));
  } catch {
    return skipResult(file, "Could not decode image — kept original.");
  }

  try {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h) {
      return skipResult(file, "Image had no readable dimensions — kept original.");
    }

    const scale = Math.min(1, maxWidth / w, maxHeight / h);
    const targetW = Math.max(1, Math.round(w * scale));
    const targetH = Math.max(1, Math.round(h * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return skipResult(file, "Canvas 2D context unavailable — kept original.");
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const useWebp = supportsWebpEncoding();
    const outFormat: ImageOutputFormat = useWebp
      ? "webp"
      : file.type === "image/png"
        ? "png"
        : "jpeg";
    const outType = `image/${outFormat}`;

    const blob = await canvasToBlob(canvas, outType, quality);
    if (!blob) {
      return skipResult(file, "Encoding failed — kept original.");
    }

    // Re-encoding a tiny, already-compressed image at its native size can lose
    // the race on byte count — in that case keep the untouched original.
    if (scale === 1 && blob.size >= file.size) {
      return skipResult(file, "Original was already smaller — kept original.");
    }

    const ext = outFormat === "jpeg" ? "jpg" : outFormat;
    const newName = file.name.replace(/\.[^./\\]+$/, "") + "." + ext;
    const outFile = new File([blob], newName, { type: outType, lastModified: Date.now() });

    return {
      file: outFile,
      originalSize: file.size,
      optimizedSize: outFile.size,
      width: targetW,
      height: targetH,
      skipped: false,
      format: outFormat,
    };
  } finally {
    revoke();
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Human-readable "before → after" label for a processed image, or null if not yet processed. */
export function describeOptimization(info: ImageOptimizeInfo | undefined): string | null {
  if (!info) return null;
  if (info.skipped) {
    return `${formatBytes(info.originalSize)} — ${info.reason ?? "kept original"}`;
  }
  return `${formatBytes(info.originalSize)} → ${formatBytes(info.optimizedSize)} (${info.format.toUpperCase()})`;
}
