// Lossless high-resolution PNG exporter for the Comp Card (Phase C2A).
//
// Draws directly onto an offscreen <canvas> at A4 300 DPI (2480x3508 px)
// using the exact same geometry (layouts.ts), palette (palettes.ts), and
// crop math (crop-math.ts) that CompCardSheet.tsx uses for the HTML
// preview/print path, so the exported PNG matches it 1:1. No html2canvas,
// no new dependencies — plain Canvas 2D + the Fonts/Intl/ImageBitmap Web
// APIs already available in evergreen browsers.

import type {
  CompCardCreditRow,
  CompCardContactItem,
  CompCardPhoto,
  CompCardRenderData,
  CompCardStat,
} from "./types";
import { getPalette, type CompCardPalette } from "./palettes";
import { classicLayout, hero3SubLayout, PAGE_H, PAGE_W, type Rect } from "./layouts";
import { computeImageDrawRect } from "./crop-math";

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

export type CompCardRenderErrorCode = "unsupported" | "alloc-failed" | "decode-failed";

export class CompCardRenderError extends Error {
  readonly code: CompCardRenderErrorCode;
  constructor(code: CompCardRenderErrorCode, message: string) {
    super(message);
    this.name = "CompCardRenderError";
    this.code = code;
  }
}

function toRenderError(err: unknown): CompCardRenderError {
  if (err instanceof CompCardRenderError) return err;
  return new CompCardRenderError("alloc-failed", err instanceof Error ? err.message : String(err));
}

// ---------------------------------------------------------------------------
// Fonts — resolve the *actual* computed font-family, not a hardcoded guess.
// ---------------------------------------------------------------------------

export interface ResolvedFonts {
  /** The resolved `--font-sans` stack (Inter + IBM Plex Sans Thai + fallbacks
   * per globals.css's `@theme inline` block) — the same family CompCardSheet
   * inherits from `body`. Covers Thai and Latin text in one stack, so a
   * single font string is correct for every text draw below. */
  body: string;
}

/**
 * Waits for webfonts to finish loading, then resolves the live computed
 * value of `--font-sans` via a throwaway probe element (reading a custom
 * property's computed `font-family` directly is the only way to get the
 * fully-resolved family list — `getPropertyValue('--font-sans')` would just
 * return the unresolved `var(--font-inter), ...` literal). This keeps the
 * exporter in sync automatically if the font pairing preset ever changes.
 */
export async function resolveFontFamilies(): Promise<ResolvedFonts> {
  if (typeof document === "undefined") {
    throw new CompCardRenderError("unsupported", "renderer.ts requires a browser DOM (document is undefined)");
  }
  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Proceed with whatever is loaded so far rather than failing the export.
    }
  }
  const probe = document.createElement("span");
  probe.style.cssText = "position:fixed;left:-9999px;top:-9999px;visibility:hidden;";
  probe.style.fontFamily = "var(--font-sans)";
  document.body.appendChild(probe);
  const body = getComputedStyle(probe).fontFamily || "sans-serif";
  probe.remove();
  return { body };
}

// ---------------------------------------------------------------------------
// CSS px <-> virtual page px conversion
// ---------------------------------------------------------------------------
//
// CompCardSheet sizes text with ordinary Tailwind rem classes (text-3xl =
// 30px, etc.) inside an element whose *physical* CSS size is fixed at 210mm
// (see globals.css's `.comp-card-sheet` rule) — the 2480x3508 numbers are
// only used as an `aspect-ratio`, not an actual CSS pixel count. At 96 CSS
// px/inch, 210mm of CSS pixels is 210/25.4*96 ≈ 793.7px, not 2480. So a 30px
// heading occupies 30/793.7 of the page width in the DOM version. This
// constant converts a Tailwind px value into the matching fraction of our
// literal 2480px-wide canvas, so printed and exported type sizes agree.

const CSS_PAGE_WIDTH_PX = (210 / 25.4) * 96; // ≈793.7
const CSS_PX_TO_VPX = PAGE_W / CSS_PAGE_WIDTH_PX; // ≈3.1244

function vpx(cssPx: number): number {
  return cssPx * CSS_PX_TO_VPX;
}

/** Tailwind spacing scale: 1 unit = 4 CSS px. */
function space(units: number): number {
  return vpx(units * 4);
}

const TEXT = { xs: 12, sm: 14, base: 16, xl2: 24, xl3: 30 } as const;
const LINE_HEIGHT_MULT = 1.45;
/** Matches Tailwind's `leading-relaxed` (1.625), applied to the Stats and
 * Selected Credits text in CompCardSheet.tsx for extra breathing room
 * around Thai ascenders/descenders. Kept as its own constant — unlike
 * LINE_HEIGHT_MULT, it must NOT apply to the name/contact text, which
 * stay at the default line-height in both the DOM and this canvas path. */
const LEADING_RELAXED_MULT = 1.625;
const BORDER_VPX = Math.max(1, Math.round(vpx(1)));

function lineHeightVpx(sizeCss: number, mult: number = LINE_HEIGHT_MULT): number {
  return vpx(sizeCss) * mult;
}

// ---------------------------------------------------------------------------
// Thai-aware text segmentation, wrapping, and line-clamping
// ---------------------------------------------------------------------------

type SegmenterLike = {
  segment(input: string): Iterable<{ segment: string }>;
};
type SegmenterCtor = new (
  locale?: string,
  options?: { granularity?: "grapheme" | "word" | "sentence" }
) => SegmenterLike;

const SegmenterImpl: SegmenterCtor | undefined = (Intl as unknown as { Segmenter?: SegmenterCtor }).Segmenter;

const THAI_RANGE = /[\u0E00-\u0E7F]/;

/** Splits text into word-ish units. Uses `Intl.Segmenter('th', { granularity:
 * 'word' })` when available — the only reliable way to find Thai word
 * boundaries, since Thai is written with no spaces between words. Falls
 * back to whitespace splitting, further breaking unspaced Thai runs into
 * individual characters so a narrow column can still wrap them instead of
 * overflowing. */
function segmentWords(text: string): string[] {
  if (SegmenterImpl) {
    try {
      const segmenter = new SegmenterImpl("th", { granularity: "word" });
      return Array.from(segmenter.segment(text), (s) => s.segment);
    } catch {
      // fall through to the manual fallback below
    }
  }
  const words: string[] = [];
  for (const part of text.split(/(\s+)/)) {
    if (part === "") continue;
    if (/\s/.test(part) || !THAI_RANGE.test(part)) {
      words.push(part);
    } else {
      words.push(...Array.from(part));
    }
  }
  return words;
}

/** Splits text into grapheme clusters (combining marks kept with their base
 * character) so ellipsis-trimming never cuts a Thai tone mark or vowel sign
 * in half. Falls back to code-point iteration (still surrogate-pair safe,
 * just not combining-mark aware) when Segmenter is unavailable. */
function graphemes(text: string): string[] {
  if (SegmenterImpl) {
    try {
      const segmenter = new SegmenterImpl(undefined, { granularity: "grapheme" });
      return Array.from(segmenter.segment(text), (s) => s.segment);
    } catch {
      // fall through
    }
  }
  return Array.from(text);
}

/** Wraps `text` to `maxWidth` using the font/size already set on `ctx`. */
function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = segmentWords(text);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current + word;
    if (current !== "" && candidate.trim() !== "" && ctx.measureText(candidate).width > maxWidth) {
      lines.push(current.trimEnd());
      current = word.trimStart();
    } else {
      current = candidate;
    }
  }
  if (current.trim() !== "" || lines.length === 0) lines.push(current.trimEnd());
  return lines;
}

/** Wraps then clamps to `maxLines`, ellipsizing the last line grapheme-by-
 * grapheme so it never collides with neighboring content or overflows its
 * zone. */
function clampLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): { lines: string[]; truncated: boolean } {
  if (maxLines <= 0) return { lines: [], truncated: text.trim() !== "" };
  const all = wrapLines(ctx, text, maxWidth);
  if (all.length <= maxLines) return { lines: all, truncated: false };

  const clamped = all.slice(0, maxLines);
  const ellipsis = "…";
  let lastGraphemes = graphemes(clamped[maxLines - 1]);
  while (lastGraphemes.length > 0 && ctx.measureText(lastGraphemes.join("") + ellipsis).width > maxWidth) {
    lastGraphemes = lastGraphemes.slice(0, -1);
  }
  clamped[maxLines - 1] = lastGraphemes.join("").trimEnd() + ellipsis;
  return { lines: clamped, truncated: true };
}

// ---------------------------------------------------------------------------
// Image loading — full-resolution, EXIF-orientation-safe, memory-conscious
// ---------------------------------------------------------------------------

interface ImageSource {
  source: CanvasImageSource;
  width: number;
  height: number;
  /** Must be called as soon as this image is no longer needed — an
   * `ImageBitmap` holds a full decoded raster (tens of MB for a modern phone
   * photo) until explicitly closed. */
  dispose: () => void;
}

const SUPPORTS_CREATE_IMAGE_BITMAP = typeof createImageBitmap === "function";

/** Loads `src` at its full natural resolution (never downscaled) with EXIF
 * orientation applied, so a portrait iPhone photo never renders sideways.
 * Prefers `createImageBitmap(..., { imageOrientation: 'from-image' })`;
 * falls back to a plain `<img>` for older browsers (which today also apply
 * EXIF orientation to `<img>` by default). */
async function loadImageSource(src: string): Promise<ImageSource> {
  if (SUPPORTS_CREATE_IMAGE_BITMAP) {
    try {
      const response = await fetch(src);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      const bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        dispose: () => bitmap.close(),
      };
    } catch {
      // Fall through to the <img> path below.
    }
  }
  return loadHtmlImageSource(src);
}

function loadHtmlImageSource(src: string): Promise<ImageSource> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth,
        height: img.naturalHeight,
        dispose: () => {
          img.removeAttribute("src");
        },
      });
    };
    img.onerror = () => reject(new CompCardRenderError("decode-failed", `Failed to load image: ${src}`));
    img.src = src;
  });
}

// ---------------------------------------------------------------------------
// Drawing primitives
// ---------------------------------------------------------------------------

function drawBorderTop(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = BORDER_VPX;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + width, y);
  ctx.stroke();
}

interface TextLineOpts {
  size: number; // CSS px, e.g. TEXT.sm
  weight?: string;
  color: string;
  font: string;
  align?: CanvasTextAlign;
  /** Defaults to LINE_HEIGHT_MULT; pass LEADING_RELAXED_MULT for Stats /
   * Selected Credits text so the returned line-box height matches the
   * `leading-relaxed` CSS those blocks use. */
  lineHeightMult?: number;
}

/** Draws one line of text with its top-left at (x, topY) and returns the
 * line-box height, so callers can advance a layout cursor. */
function drawTextLine(ctx: CanvasRenderingContext2D, text: string, x: number, topY: number, opts: TextLineOpts): number {
  if (text === "") return 0;
  const sizeVpx = vpx(opts.size);
  ctx.font = `${opts.weight ?? "400"} ${sizeVpx}px ${opts.font}`;
  ctx.fillStyle = opts.color;
  ctx.textAlign = opts.align ?? "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(text, x, topY + sizeVpx * 0.82);
  return lineHeightVpx(opts.size, opts.lineHeightMult);
}

function drawPhotoSlotRect(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  photo: CompCardPhoto | undefined,
  image: ImageSource | null,
  palette: CompCardPalette
) {
  ctx.save();
  ctx.fillStyle = palette.bg;
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  if (image && photo) {
    ctx.beginPath();
    ctx.rect(rect.x, rect.y, rect.w, rect.h);
    ctx.clip();
    const draw = computeImageDrawRect(rect.w, rect.h, image.width, image.height, photo.crop);
    ctx.drawImage(image.source, rect.x + draw.left, rect.y + draw.top, draw.drawW, draw.drawH);
  }
  ctx.restore();
  ctx.lineWidth = BORDER_VPX;
  ctx.strokeStyle = palette.line;
  ctx.strokeRect(rect.x + BORDER_VPX / 2, rect.y + BORDER_VPX / 2, rect.w - BORDER_VPX, rect.h - BORDER_VPX);
}

/** Loads, draws, and disposes each photo slot one at a time (not all at
 * once) to keep peak memory to a single full-resolution decode — a 6000x4500
 * source is ~100MB decoded, and a classic sheet can have up to 7 slots. A
 * missing/corrupt photo draws an empty bordered frame instead of aborting
 * the whole export. */
async function drawPhotoSlots(
  ctx: CanvasRenderingContext2D,
  entries: Array<{ rect: Rect; photo?: CompCardPhoto }>,
  palette: CompCardPalette
): Promise<void> {
  for (const { rect, photo } of entries) {
    let image: ImageSource | null = null;
    if (photo?.src) {
      try {
        image = await loadImageSource(photo.src);
      } catch {
        image = null;
      }
    }
    try {
      drawPhotoSlotRect(ctx, rect, photo, image, palette);
    } finally {
      image?.dispose();
    }
  }
}

// ---------------------------------------------------------------------------
// Content blocks (stats / credits / contact) — shared by both templates
// ---------------------------------------------------------------------------

function drawStatsBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  topY: number,
  width: number,
  stats: CompCardStat[],
  fonts: ResolvedFonts,
  palette: CompCardPalette
): number {
  if (stats.length === 0) return 0;
  let y = topY + space(1); // mt-1
  drawBorderTop(ctx, x, y, width, palette.line);
  y += space(4); // pt-4

  const colGap = space(5); // gap-x-5
  const rowGap = space(3); // gap-y-3
  const colW = (width - colGap) / 2;
  const rows = Math.ceil(stats.length / 2);

  for (let r = 0; r < rows; r++) {
    let rowH = 0;
    for (let c = 0; c < 2; c++) {
      const stat = stats[r * 2 + c];
      if (!stat) continue;
      const colX = x + c * (colW + colGap);
      let cellY = y;
      cellY += drawTextLine(ctx, stat.label, colX, cellY, {
        size: TEXT.xs,
        color: palette.muted,
        font: fonts.body,
        lineHeightMult: LEADING_RELAXED_MULT,
      });
      cellY += drawTextLine(ctx, stat.value, colX, cellY, {
        size: TEXT.xs,
        color: palette.ink,
        font: fonts.body,
        lineHeightMult: LEADING_RELAXED_MULT,
      });
      rowH = Math.max(rowH, cellY - y);
    }
    y += rowH + (r < rows - 1 ? rowGap : 0);
  }
  return y - topY;
}

function drawCreditsBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  topY: number,
  width: number,
  maxHeight: number,
  credits: CompCardCreditRow[],
  fonts: ResolvedFonts,
  palette: CompCardPalette
): number {
  if (credits.length === 0 || maxHeight <= 0) return 0;
  const zoneBottom = topY + maxHeight;
  let y = topY;
  y += drawTextLine(ctx, "SELECTED CREDITS", x, y, { size: TEXT.xs, weight: "500", color: palette.muted, font: fonts.body });
  y += space(2.5); // gap-2.5

  const rowGap = space(2.5); // gap-2.5 between rows
  const dividerPad = space(2); // pb-2 before the divider
  const labelGap = space(3); // gap-3 between title and right-aligned meta

  for (const credit of credits) {
    if (y >= zoneBottom) break; // never overflow the info zone

    ctx.font = `400 ${vpx(TEXT.xs)}px ${fonts.body}`;
    const rightLabel = [credit.category, credit.year].filter(Boolean).join(" · ");
    const rightWidth = rightLabel ? ctx.measureText(rightLabel).width : 0;
    const leftMaxWidth = Math.max(0, width - rightWidth - (rightLabel ? labelGap : 0));

    const titleText = credit.role ? `${credit.title} — ${credit.role}` : credit.title;
    const maxLinesForRow = Math.max(1, Math.floor((zoneBottom - y) / lineHeightVpx(TEXT.xs, LEADING_RELAXED_MULT)));
    const { lines } = clampLines(ctx, titleText, leftMaxWidth, Math.min(2, maxLinesForRow));

    const rowTop = y;
    let lineY = y;
    for (const line of lines) {
      lineY += drawTextLine(ctx, line, x, lineY, {
        size: TEXT.xs,
        color: palette.ink,
        font: fonts.body,
        lineHeightMult: LEADING_RELAXED_MULT,
      });
    }
    if (rightLabel) {
      drawTextLine(ctx, rightLabel, x + width, rowTop, { size: TEXT.xs, color: palette.muted, font: fonts.body, align: "right" });
    }

    y = lineY + dividerPad;
    if (y > zoneBottom) break;
    drawBorderTop(ctx, x, y, width, palette.line);
    y += rowGap;
  }
  return Math.min(y, zoneBottom) - topY;
}

function drawContactBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  topY: number,
  width: number,
  contact: CompCardContactItem[],
  fonts: ResolvedFonts,
  palette: CompCardPalette
): number {
  if (contact.length === 0) return 0;
  drawBorderTop(ctx, x, topY, width, palette.line);
  const gapX = space(5); // gap-x-5
  const gapY = space(1); // gap-y-1
  ctx.font = `400 ${vpx(TEXT.xs)}px ${fonts.body}`;

  let cursorX = x;
  let rowTopY = topY + space(4); // pt-4
  let rowH = 0;
  for (const item of contact) {
    const w = ctx.measureText(item.value).width;
    if (cursorX !== x && cursorX + w > x + width) {
      rowTopY += rowH + gapY;
      cursorX = x;
      rowH = 0;
    }
    const h = drawTextLine(ctx, item.value, cursorX, rowTopY, { size: TEXT.xs, color: palette.muted, font: fonts.body });
    rowH = Math.max(rowH, h);
    cursorX += w + gapX;
  }
  return rowTopY + rowH - topY;
}

interface HeaderInfo {
  name: string;
  stageName?: string;
  tagline?: string;
  stats: CompCardStat[];
}

function drawHeaderInfo(
  ctx: CanvasRenderingContext2D,
  rect: Rect,
  info: HeaderInfo,
  fonts: ResolvedFonts,
  palette: CompCardPalette,
  nameSize: number,
  stageSize: number,
  taglineSize: number
): number {
  let y = rect.y;
  y += drawTextLine(ctx, info.name, rect.x, y, { size: nameSize, weight: "600", color: palette.ink, font: fonts.body });
  if (info.stageName) {
    y += space(1.5);
    y += drawTextLine(ctx, info.stageName, rect.x, y, { size: stageSize, color: palette.muted, font: fonts.body });
  }
  if (info.tagline) {
    y += space(1.5);
    y += drawTextLine(ctx, info.tagline, rect.x, y, { size: taglineSize, color: palette.muted, font: fonts.body });
  }
  y += drawStatsBlock(ctx, rect.x, y, rect.w, info.stats, fonts, palette);
  return y - rect.y;
}

// ---------------------------------------------------------------------------
// Template renderers
// ---------------------------------------------------------------------------

function headerInfoFrom(data: CompCardRenderData): HeaderInfo {
  return {
    name: data.name,
    stageName: data.stageName && data.stageName !== data.name ? data.stageName : undefined,
    tagline: data.tagline,
    stats: data.stats,
  };
}

async function renderClassicTemplate(
  ctx: CanvasRenderingContext2D,
  data: CompCardRenderData,
  fonts: ResolvedFonts,
  palette: CompCardPalette
): Promise<void> {
  const bodyPhotos = data.photos.slice(1); // photos[0] is the avatar/header portrait
  const layout = classicLayout(Math.max(1, bodyPhotos.length));
  const visibleBodyPhotos = bodyPhotos.slice(0, layout.photoSlots.length);

  await drawPhotoSlots(
    ctx,
    [
      { rect: layout.avatar, photo: data.photos[0] },
      ...visibleBodyPhotos.map((photo, i) => ({ rect: layout.photoSlots[i], photo })),
    ],
    palette
  );

  drawHeaderInfo(ctx, layout.header, headerInfoFrom(data), fonts, palette, TEXT.xl3, TEXT.base, TEXT.sm);

  // Credits + contact share `bottomZone` in sequential top-to-bottom flow —
  // the canvas counterpart of CompCardSheet's flex column — rather than the
  // two independently-positioned rects the DOM used to overlap. Contact
  // reserves space up front (mirroring its CSS `mt-auto`, which pins it to
  // the zone's bottom edge) so a long credit list never draws over it.
  const zone = layout.bottomZone;
  const zoneBottom = zone.y + zone.h;
  let y = zone.y;
  const contactReserve = data.contact.length > 0 ? space(18) : 0;
  if (data.credits.length > 0) {
    const creditsMaxHeight = Math.max(0, zoneBottom - y - (data.credits.length > 0 ? space(4) : 0) - contactReserve);
    y += drawCreditsBlock(ctx, zone.x, y, zone.w, creditsMaxHeight, data.credits, fonts, palette);
    y += space(4); // gap-4 before the contact footer
  }
  if (data.contact.length > 0) {
    drawContactBlock(ctx, zone.x, y, zone.w, data.contact, fonts, palette);
  }
}

async function renderHero3SubTemplate(
  ctx: CanvasRenderingContext2D,
  data: CompCardRenderData,
  fonts: ResolvedFonts,
  palette: CompCardPalette
): Promise<void> {
  const layout = hero3SubLayout(data.photos.length);
  const renderedPhotos = data.photos.slice(0, layout.photoSlots.length);

  await drawPhotoSlots(
    ctx,
    renderedPhotos.map((photo, i) => ({ rect: layout.photoSlots[i], photo })),
    palette
  );

  const info = layout.infoZone;
  let y = info.y;
  y += drawHeaderInfo(
    ctx,
    { x: info.x, y, w: info.w, h: info.h },
    headerInfoFrom(data),
    fonts,
    palette,
    TEXT.xl2,
    TEXT.sm,
    TEXT.xs
  );

  // Credits and contact split whatever remains of the info zone, mirroring
  // Hero3SubSheet's `justify-between` flow closely enough for an exported
  // raster: credits gets first claim on the space since a long credit list
  // is the more common overflow risk (see COMP_CARD_PLAN.md's open decision
  // on hero-3sub credit overflow — both paths clamp via drawCreditsBlock's
  // `maxHeight`, so neither can overflow the zone regardless).
  const contactReserve = data.contact.length > 0 ? space(18) : 0;
  const creditsMaxHeight = Math.max(0, info.y + info.h - y - space(3) - contactReserve);
  if (data.credits.length > 0) {
    y += space(3);
    y += drawCreditsBlock(ctx, info.x, y, info.w, creditsMaxHeight, data.credits, fonts, palette);
  }
  if (data.contact.length > 0) {
    y += space(3);
    drawContactBlock(ctx, info.x, y, info.w, data.contact, fonts, palette);
  }
}

async function drawCompCard(ctx: CanvasRenderingContext2D, data: CompCardRenderData, fonts: ResolvedFonts): Promise<void> {
  const palette = getPalette(data.colorMode);
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  if (data.template === "classic") {
    await renderClassicTemplate(ctx, data, fonts, palette);
  } else {
    await renderHero3SubTemplate(ctx, data, fonts, palette);
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

const BASE_DPI = 300;

/** Renders `data` onto a caller-supplied canvas, whatever its pixel size —
 * the canvas's own width/height set the DPI; drawing happens in the fixed
 * 2480x3508 logical page space via `ctx.scale`. Useful for a live preview
 * canvas in addition to the export path below. */
export async function renderCompCardToCanvas(
  canvas: HTMLCanvasElement,
  data: CompCardRenderData,
  fonts?: ResolvedFonts
): Promise<void> {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new CompCardRenderError("alloc-failed", "Could not acquire a 2D canvas context");
  const resolvedFonts = fonts ?? (await resolveFontFamilies());
  ctx.save();
  ctx.scale(canvas.width / PAGE_W, canvas.height / PAGE_H);
  try {
    await drawCompCard(ctx, data, resolvedFonts);
  } finally {
    ctx.restore();
  }
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new CompCardRenderError("alloc-failed", "canvas.toBlob returned no data (likely a memory/size limit)"));
      }, "image/png");
    } catch (err) {
      reject(new CompCardRenderError("alloc-failed", `canvas.toBlob threw: ${String(err)}`));
    }
  });
}

/** Frees the canvas's backing bitmap immediately rather than waiting for GC
 * — a 300 DPI A4 canvas is ~34MB of RGBA, and an authoring session may
 * export repeatedly. */
function destroyCanvas(canvas: HTMLCanvasElement) {
  canvas.width = 0;
  canvas.height = 0;
}

function createExportCanvas(dpi: number): HTMLCanvasElement {
  const scale = dpi / BASE_DPI;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(PAGE_W * scale);
    canvas.height = Math.round(PAGE_H * scale);
    return canvas;
  } catch (err) {
    throw new CompCardRenderError("alloc-failed", `Could not allocate a ${dpi} DPI canvas: ${String(err)}`);
  }
}

export interface RenderOptions {
  /** Defaults to 300 (true print resolution). */
  preferredDpi?: number;
  /** Defaults to 200. Only used if the preferred DPI fails to allocate. */
  fallbackDpi?: number;
  /** Pass a previously-resolved result to skip re-resolving (e.g. across a
   * fallback retry, or repeated exports in one authoring session). */
  fonts?: ResolvedFonts;
  /** Called once, synchronously, if the preferred DPI failed and a
   * lower-DPI retry is starting — lets the caller show a clear "reduced
   * quality" notice instead of the export silently changing size. */
  onFallback?: (dpi: number) => void;
}

export interface RenderResult {
  blob: Blob;
  dpi: number;
}

/**
 * Renders `data` to a lossless PNG blob at `preferredDpi` (default 300).
 * If the canvas/blob allocation itself fails — the signal that the device
 * is out of graphics memory for a buffer this large — retries once at
 * `fallbackDpi` (default 200) and reports that via `onFallback`. Any other
 * failure (e.g. a font/document environment problem) is not retried at a
 * lower DPI, since lowering DPI wouldn't fix it.
 */
export async function renderCompCardPng(data: CompCardRenderData, options: RenderOptions = {}): Promise<RenderResult> {
  const preferredDpi = options.preferredDpi ?? BASE_DPI;
  const fallbackDpi = options.fallbackDpi ?? 200;
  const fonts = options.fonts ?? (await resolveFontFamilies());

  const attempt = async (dpi: number): Promise<RenderResult> => {
    const canvas = createExportCanvas(dpi);
    try {
      await renderCompCardToCanvas(canvas, data, fonts);
      const blob = await canvasToPngBlob(canvas);
      return { blob, dpi };
    } finally {
      destroyCanvas(canvas);
    }
  };

  try {
    return await attempt(preferredDpi);
  } catch (err) {
    const renderErr = toRenderError(err);
    if (renderErr.code !== "alloc-failed" || fallbackDpi >= preferredDpi) {
      throw renderErr;
    }
    options.onFallback?.(fallbackDpi);
    try {
      return await attempt(fallbackDpi);
    } catch (err2) {
      throw toRenderError(err2);
    }
  }
}

/** Builds `CompCard-<safe-name>-<template>-<colorMode>.png`. Non-Latin
 * names (e.g. Thai-only) collapse to `comp-card` — the filename just needs
 * to be filesystem/URL-safe, not a faithful transliteration. */
export function buildExportFilename(data: CompCardRenderData): string {
  const source = data.stageName || data.name;
  const ascii = source
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  const safeName = ascii || "comp-card";
  return `CompCard-${safeName}-${data.template}-${data.colorMode}.png`;
}

/** Renders and immediately triggers a browser download of the PNG. The
 * object URL is revoked shortly after the click so nothing from the export
 * outlives this call, matching the strict revoke lifecycle required for the
 * zero-storage `/comp-card/create` contract (COMP_CARD_PLAN.md §5). */
export async function downloadCompCardPng(data: CompCardRenderData, options: RenderOptions = {}): Promise<RenderResult> {
  const result = await renderCompCardPng(data, options);
  const url = URL.createObjectURL(result.blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = buildExportFilename(data);
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return result;
}
