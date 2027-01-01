// Shared render-time types for the Comp Card v2 renderer (CompCardSheet) and
// its supporting geometry/crop math. These describe what CompCardSheet draws,
// not the portfolio config schema — resolving a PortfolioConfig + a user's
// photo/credit selection into CompCardRenderData is a later phase (see
// COMP_CARD_PLAN.md, Phase C2B).

export type CompCardTemplate = "classic" | "hero-3sub";

/** Studio White (light) / Studio Black (dark) — see palettes.ts. */
export type CompCardColorMode = "light" | "dark";

/**
 * Normalized pan/zoom state for one photo slot. Shared verbatim by the
 * on-screen preview, @media print, and any future Canvas 2D exporter so
 * framing is guaranteed pixel-identical across all three.
 */
export interface CropState {
  /** >=1. 1 = the minimum "cover" scale — fills the slot, no zoom, no blank gaps. */
  zoom: number;
  /** -0.5..0.5, 0 = centered. Clamped so the image never under-fills the slot. */
  offsetX: number;
  /** -0.5..0.5, 0 = centered. */
  offsetY: number;
}

export const DEFAULT_CROP: CropState = { zoom: 1, offsetX: 0, offsetY: 0 };

export type CompCardSlotRole = "avatar" | "hero" | "sub" | "photo";

/** One photo slot's rect in the 2480x3508 virtual A4 grid (see layouts.ts). */
export interface CompCardSlot {
  id: string;
  role: CompCardSlotRole;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CompCardStat {
  label: string;
  value: string;
}

export interface CompCardCreditRow {
  id: string;
  title: string;
  role: string;
  category: string;
  year: string;
}

export interface CompCardContactItem {
  label: string;
  value: string;
}

export interface CompCardPhoto {
  /** Informational key for list rendering; slot assignment is positional (see CompCardSheet). */
  slotId: string;
  src: string;
  alt: string;
  crop: CropState;
}

/**
 * Fully-resolved data for one sheet. Optional/empty fields (stats, credits,
 * contact) must already be filtered by the caller — CompCardSheet decides
 * whether to render a zone purely from array length, never by re-deriving
 * emptiness from raw config.
 *
 * Photo order is positional: for `template: "classic"`, photos[0] is the
 * avatar/header portrait and photos[1..] fill the photo row (up to 6). For
 * `template: "hero-3sub"`, photos[0] is the hero and photos[1..3] are the
 * subs row (up to 3).
 */
export interface CompCardRenderData {
  template: CompCardTemplate;
  colorMode: CompCardColorMode;
  name: string;
  stageName?: string;
  tagline?: string;
  stats: CompCardStat[];
  photos: CompCardPhoto[];
  credits: CompCardCreditRow[];
  contact: CompCardContactItem[];
}
