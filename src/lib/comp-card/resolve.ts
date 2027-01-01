// Resolves a PortfolioConfig into CompCardRenderData for the public
// /comp-card page. See COMP_CARD_PLAN.md §1 — when `compCard` is unset this
// reproduces the legacy v1 selection (avatar + first 3 album photos in
// config order, first 5 credits) so an existing deployed config with no
// Comp Card configuration keeps rendering exactly as it did before v2.

import type { Contact, PortfolioConfig, Profile } from "@/types/portfolio";
import {
  DEFAULT_CROP,
  type CompCardContactItem,
  type CompCardCreditRow,
  type CompCardPhoto,
  type CompCardRenderData,
  type CompCardStat,
} from "./types";

const LEGACY_MAX_PHOTOS = 3;
const LEGACY_MAX_CREDITS = 5;

function buildStats(profile: Profile): CompCardStat[] {
  const { stats } = profile;
  const rows: CompCardStat[] = [];
  if (stats.height) rows.push({ label: "Height", value: stats.height });
  if (stats.weight) rows.push({ label: "Weight", value: stats.weight });
  if (stats.languages.length > 0) rows.push({ label: "Languages", value: stats.languages.join(", ") });
  if (stats.location) rows.push({ label: "Location", value: stats.location });
  if (stats.availability) rows.push({ label: "Availability", value: stats.availability });
  return rows;
}

function buildContact(contact: Contact): CompCardContactItem[] {
  const items: CompCardContactItem[] = [];
  if (contact.email) items.push({ label: "Email", value: contact.email });
  if (contact.phone && !contact.hidePhone) items.push({ label: "Phone", value: contact.phone });
  if (contact.line) items.push({ label: "LINE", value: `LINE: ${contact.line}` });
  if (contact.instagram) items.push({ label: "Instagram", value: contact.instagram });
  return items;
}

function toCreditRow(credit: PortfolioConfig["credits"][number]): CompCardCreditRow {
  return { id: credit.id, title: credit.title, role: credit.role, category: credit.category, year: credit.year };
}

/**
 * Resolves a slot's `source` ("avatar", an album photo's `src`, or a
 * standalone Comp Card upload path) to a renderable `{ src, alt }`. Returns
 * null for a stale reference — the caller skips it rather than throwing, so
 * a deleted avatar/photo never breaks the public page.
 */
function resolveSource(source: string, config: PortfolioConfig): { src: string; alt: string } | null {
  if (source === "avatar") {
    return config.profile.avatar ? { src: config.profile.avatar, alt: config.profile.name } : null;
  }
  for (const album of config.albums) {
    const photo = album.photos.find((p) => p.src === source);
    if (photo) return { src: photo.src, alt: photo.alt };
  }
  // Not tied to an album/avatar — treat as a direct path (e.g. a dedicated
  // full-resolution Comp Card upload under /images/comp-card/). check:assets
  // still verifies this resolves to a real file on disk.
  if (source.startsWith("/")) return { src: source, alt: "" };
  return null;
}

function resolveConfiguredRenderData(config: PortfolioConfig): CompCardRenderData {
  const { profile, credits, contact } = config;
  const compCard = config.compCard!;

  const photos: CompCardPhoto[] = compCard.slots.reduce<CompCardPhoto[]>((acc, slot, i) => {
    const resolved = resolveSource(slot.source, config);
    if (resolved) {
      acc.push({ slotId: `slot-${i}`, src: resolved.src, alt: resolved.alt, crop: slot.crop ?? DEFAULT_CROP });
    }
    return acc;
  }, []);

  const creditList = compCard.creditIds?.length
    ? compCard.creditIds
        .map((id) => credits.find((c) => c.id === id))
        .filter((c): c is PortfolioConfig["credits"][number] => !!c)
    : credits;

  return {
    template: compCard.template,
    colorMode: compCard.colorMode,
    name: profile.name,
    stageName: profile.stageName,
    tagline: profile.tagline,
    stats: buildStats(profile),
    photos,
    credits: creditList.map(toCreditRow),
    contact: buildContact(contact),
  };
}

function resolveLegacyRenderData(config: PortfolioConfig): CompCardRenderData {
  const { profile, credits, albums, contact } = config;

  const photos: CompCardPhoto[] = [];
  if (profile.avatar) {
    photos.push({ slotId: "legacy-avatar", src: profile.avatar, alt: profile.name, crop: DEFAULT_CROP });
  }
  let bodyCount = 0;
  outer: for (const album of albums) {
    for (const photo of album.photos) {
      if (bodyCount >= LEGACY_MAX_PHOTOS) break outer;
      photos.push({ slotId: `legacy-${photo.src}`, src: photo.src, alt: photo.alt, crop: DEFAULT_CROP });
      bodyCount++;
    }
  }

  return {
    template: "classic",
    colorMode: "light",
    name: profile.name,
    stageName: profile.stageName,
    tagline: profile.tagline,
    stats: buildStats(profile),
    photos,
    credits: credits.slice(0, LEGACY_MAX_CREDITS).map(toCreditRow),
    contact: buildContact(contact),
  };
}

/** Builds `CompCardRenderData` for the public /comp-card page from `site.config.ts`. */
export function resolveCompCardRenderData(config: PortfolioConfig): CompCardRenderData {
  return config.compCard ? resolveConfiguredRenderData(config) : resolveLegacyRenderData(config);
}
