import type { CompCardSlot } from "./types";

// Virtual A4 page at 300 DPI: 210mm x 297mm -> 2480 x 3508 px (11.811 px/mm).
// Every constant below is derived at that same px/mm rate so this grid maps
// 1:1 onto the existing mm-based `.comp-card` print CSS (142px <-> 12mm,
// 650x827px <-> 55x70mm avatar, 591px <-> 50mm photo row) — see
// COMP_CARD_PLAN.md § Coordinate system.
export const PAGE_W = 2480;
export const PAGE_H = 3508;
export const MARGIN = 142; // 12mm
export const GAP_LG = 71; // 6mm — section gaps
export const GAP_SM = 36; // 3mm — intra-section gaps (photo gutters)

export const CONTENT_W = PAGE_W - MARGIN * 2; // 2196
export const CONTENT_H = PAGE_H - MARGIN * 2; // 3224

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PercentRect {
  left: string;
  top: string;
  width: string;
  height: string;
}

/** Converts a px rect on the virtual page into CSS percentages of that page,
 * so the same markup scales losslessly for any container width on screen and
 * maps 1:1 to physical mm when the container is sized at 210mm for print. */
export function toPercent(rect: Rect, pageW = PAGE_W, pageH = PAGE_H): PercentRect {
  return {
    left: `${(rect.x / pageW) * 100}%`,
    top: `${(rect.y / pageH) * 100}%`,
    width: `${(rect.w / pageW) * 100}%`,
    height: `${(rect.h / pageH) * 100}%`,
  };
}

// ---------------------------------------------------------------------------
// classic — header portrait + name/tagline/stats column, a variable-width
// photo row (1-6 tiles), a credits list, and a contact line. Matches the
// shipped Upgrade Phase 4A layout pixel-for-pixel at 3 photos / 5 credits.
// ---------------------------------------------------------------------------

const AVATAR_W = 650; // 55mm
const AVATAR_H = 827; // 70mm
const PHOTO_ROW_H = 591; // 50mm
export const MAX_CLASSIC_PHOTOS = 6;
export const MAX_CLASSIC_CREDIT_ROWS = 6;

export interface ClassicLayout {
  avatar: Rect;
  header: Rect;
  photoSlots: CompCardSlot[];
  /**
   * Everything below the photo row — credits list + contact footer —
   * flows top-to-bottom (flex column) inside this single rect instead of
   * being split into two independently-positioned `creditsZone` /
   * `contactZone` rects. A fixed per-row height budget could never match
   * the DOM's actual rendered text height (line-height, Thai glyph
   * metrics, wrapping), so two separately-positioned absolute siblings
   * would overlap instead of pushing each other down once real content
   * exceeded the guess. One flowed zone can only overflow its own bottom
   * edge — it can't collide with a sibling that no longer exists.
   */
  bottomZone: Rect;
}

export function classicLayout(photoCount: number, _creditCount?: number): ClassicLayout {
  void _creditCount; // kept for call-site compatibility; row budgeting now lives in CSS flow (see bottomZone), not precomputed geometry.
  const n = Math.max(1, Math.min(MAX_CLASSIC_PHOTOS, photoCount));

  const avatar: Rect = { x: MARGIN, y: MARGIN, w: AVATAR_W, h: AVATAR_H };
  const header: Rect = {
    x: MARGIN + AVATAR_W + GAP_LG,
    y: MARGIN,
    w: CONTENT_W - AVATAR_W - GAP_LG,
    h: AVATAR_H,
  };

  const photoRowY = MARGIN + AVATAR_H + GAP_LG;
  const tileW = (CONTENT_W - (n - 1) * GAP_SM) / n;
  const photoSlots: CompCardSlot[] = Array.from({ length: n }, (_, i) => ({
    id: `classic-photo-${i}`,
    role: "photo",
    x: MARGIN + i * (tileW + GAP_SM),
    y: photoRowY,
    w: tileW,
    h: PHOTO_ROW_H,
  }));

  const bottomY = photoRowY + PHOTO_ROW_H + GAP_LG;
  const bottomZone: Rect = { x: MARGIN, y: bottomY, w: CONTENT_W, h: PAGE_H - MARGIN - bottomY };

  return { avatar, header, photoSlots, bottomZone };
}

// ---------------------------------------------------------------------------
// hero-3sub — 1 dominant 4:3 landscape hero + a 3-up 4:5 sub-photo row +
// a bottom info block (name/tagline/stats/credits/contact). Sub-photo aspect
// is 4:5, not 3:4 — see COMP_CARD_PLAN.md § 2.2 for the worked budget that
// picked 4:5 (it leaves exactly enough info-block height for 5 Thai credits
// without crowding; 3:4 comes up short).
// ---------------------------------------------------------------------------

const HERO_W = CONTENT_W; // 2196
const HERO_H = Math.round((HERO_W * 3) / 4); // 1647 — 4:3 landscape
const SUB_COLS = 3;
const SUB_W = Math.round((CONTENT_W - (SUB_COLS - 1) * GAP_SM) / SUB_COLS); // 708
const SUB_H = Math.round((SUB_W * 5) / 4); // 885 — 4:5 portrait
export const MAX_HERO_3SUB_PHOTOS = 1 + SUB_COLS; // hero + 3 subs

export interface Hero3SubLayout {
  /** [0] = hero, [1..3] = subs, in that order. Only as many slots as photoCount allows. */
  photoSlots: CompCardSlot[];
  infoZone: Rect;
}

export function hero3SubLayout(photoCount: number): Hero3SubLayout {
  const n = Math.max(0, Math.min(MAX_HERO_3SUB_PHOTOS, photoCount));
  const slots: CompCardSlot[] = [];

  if (n >= 1) {
    slots.push({ id: "hero3sub-hero", role: "hero", x: MARGIN, y: MARGIN, w: HERO_W, h: HERO_H });
  }
  const subY = MARGIN + HERO_H + GAP_LG;
  const subCount = Math.max(0, n - 1);
  for (let i = 0; i < subCount; i++) {
    slots.push({
      id: `hero3sub-sub-${i}`,
      role: "sub",
      x: MARGIN + i * (SUB_W + GAP_SM),
      y: subY,
      w: SUB_W,
      h: SUB_H,
    });
  }

  // Info block fills whatever remains, compressing upward when fewer than 4
  // photos are selected (hero-only, or hero + fewer than 3 subs).
  const photosBottom = n >= 2 ? subY + SUB_H : n === 1 ? MARGIN + HERO_H : MARGIN;
  const infoY = photosBottom + (n > 0 ? GAP_LG : 0);
  const infoZone: Rect = { x: MARGIN, y: infoY, w: CONTENT_W, h: PAGE_H - MARGIN - infoY };

  return { photoSlots: slots, infoZone };
}
