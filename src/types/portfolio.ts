import type { CompCardTemplate, CompCardColorMode, CropState } from "@/lib/comp-card/types";

export type ThemePresetName =
  | "studio-white"
  | "warm-sand"
  | "editorial-slate"
  | "pure-dark";

export type Radius = "sharp" | "subtle" | "soft";

export type FontPreset = "modern-sans" | "editorial-serif" | "clean-grotesk";

export interface ThemeColors {
  bg: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  border: string;
}

export interface ThemeConfig {
  preset: ThemePresetName;
  bg?: string;
  surface?: string;
  text?: string;
  muted?: string;
  accent?: string;
  border?: string;
  radius: Radius;
  fontPreset?: FontPreset;
}

export interface SiteMeta {
  title: string;
  description: string;
  url?: string;
  ogImage?: string;
}

export interface ProfileStats {
  height?: string;
  weight?: string;
  languages: string[];
  location: string;
  availability: string;
}

export interface Profile {
  name: string;
  stageName: string;
  tagline: string;
  bio: string;
  avatar: string;
  stats: ProfileStats;
}

export interface Showreel {
  embedUrl: string;
  posterImage?: string;
}

export interface Credit {
  id: string;
  title: string;
  role: string;
  category: string;
  year: string;
  clientOrProduction: string;
  mediaUsage: string;
  watchUrl?: string;
  thumbnail?: string;
  featured?: boolean;
  usageStatus?: "active" | "expired";
}

export interface Photo {
  src: string;
  alt: string;
  caption?: string;
}

export interface Album {
  id: string;
  title: string;
  description: string;
  photos: Photo[];
}

export interface Contact {
  email: string;
  phone: string;
  line: string;
  instagram: string;
  manager?: string;
  hidePhone?: boolean;
}

// Comp Card v2 (see COMP_CARD_PLAN.md). Slots reference existing images —
// "avatar" for the profile photo, or an album photo's `src` — rather than
// duplicating image data into the schema. CropState is the same normalized
// { zoom, offsetX, offsetY } shared by CompCardSheet, ImageCropModal, and the
// Canvas PNG exporter, so a crop saved here reproduces identically in all three.
export interface CompCardSlotSelection {
  /** "avatar", or an album photo's `src` path. A stale reference (the
   * avatar/photo no longer exists) is skipped at render time, never thrown. */
  source: string;
  crop?: CropState;
}

export interface CompCardConfig {
  template: CompCardTemplate;
  colorMode: CompCardColorMode;
  /** Positional: slots[0] is the avatar/header portrait (`classic`) or hero
   * photo (`hero-3sub`); slots[1..] fill the photo row / sub row. */
  slots: CompCardSlotSelection[];
  /** Ordered credit ids to display. Omitted/empty = all credits, config order. */
  creditIds?: string[];
}

export interface PortfolioConfig {
  theme: ThemeConfig;
  meta: SiteMeta;
  profile: Profile;
  showreel?: Showreel;
  credits: Credit[];
  albums: Album[];
  /** Optional — absent means /comp-card falls back to the legacy v1 selection
   * (first photos/credits in config order). See resolveCompCardRenderData(). */
  compCard?: CompCardConfig;
  contact: Contact;
}
