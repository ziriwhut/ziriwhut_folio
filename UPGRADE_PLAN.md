# UPGRADE_PLAN

Audit-based implementation spec. Builds on Phases 1–6 in `PROGRESS.md` (all complete). All schema changes below are additive/optional only — no existing field is renamed, removed, or made required, so the current `site.config.ts` keeps compiling and rendering unchanged with no edits.

## Findings (read-only audit, no code changed)

**1. Exact field names / exports**

`src/types/portfolio.ts` exports: `ThemePresetName`, `Radius`, `ThemeColors {bg,surface,text,muted,accent,border}`, `ThemeConfig {preset,bg?,surface?,text?,muted?,accent?,border?,radius}`, `SiteMeta {title,description,url?,ogImage?}`, `ProfileStats {height?,weight?,languages,location,availability}`, `Profile {name,stageName,tagline,bio,avatar,stats}`, `Showreel {embedUrl}`, `Credit {id,title,role,category,year,clientOrProduction,mediaUsage,watchUrl?,thumbnail?}`, `Photo {src,alt,caption?}`, `Album {id,title,description,photos}`, `Contact {email,phone,line,instagram,manager?}`, `PortfolioConfig {theme,meta,profile,showreel?,credits,albums,contact}`.

`src/config/site.config.ts` exports one symbol: `siteConfig: PortfolioConfig`. Current data has no `meta.url`, no `contact.manager`, and no fields outside the interface — all optional slots are genuinely empty right now, not just unused.

**2. Production static-export gaps**

- **`metadataBase`/OG for LINE previews — not configured.** `layout.tsx` only sets `metadataBase` and `openGraph.url` when `siteConfig.meta.url` is truthy (lines 23–24, 30). `site.config.ts.meta` has no `url`. So today `metadataBase` is **absent** and `openGraph.images` resolves `"/images/og.jpg"` as a relative path with nothing to anchor it — LINE's crawler (and most OG scrapers) needs an absolute `og:image` URL and will not render a preview. `PROGRESS.md`'s own QA checklist still lists "Update `meta.url` first" as unchecked, confirming this is open, not fixed.
- **`out/builder/index.html` still gets emitted.** `PROGRESS.md` itself says `/builder` is "prerendered as 404 in static export" — that phrasing means the route IS built and written to `out/`, just with 404-page content. Calling `notFound()` inside a statically-exported page does not delete the route; it bakes the not-found UI into that route's static HTML file. A static host (no Next server) will serve that file with **HTTP 200**, not a real 404 — so `/builder` stays a live, potentially-indexable URL showing "not found" copy rather than truly disappearing.
- **`BuilderClient` import is unconditional.** `src/app/builder/page.tsx` imports `BuilderClient` at module scope before the `notFound()` check runs. ES imports execute regardless of the runtime branch, and `BuilderClient` is a `'use client'` boundary, so its chunk (and `jszip`) is very likely still emitted to the static JS assets even though no reachable production page renders it — worth confirming with an actual build + asset grep before assuming the builder code is excluded from the public bundle.
- **Case-sensitivity / missing-asset risk.** All image paths in `site.config.ts` are lowercase (`/images/credits/vaseline.png`, `/images/og.jpg`, etc.). Development is on Windows (case-insensitive FS); most static hosts (Linux-based) are case-sensitive. Any mismatch between the path string and the actual committed filename will work locally and 404 in production. `meta.ogImage` points at `/images/og.jpg`, which `PROGRESS.md`'s QA list still shows as a pending "add" item.

**3. `/builder` real risks**

- **Unoptimized large images.** `next.config.ts` sets `images: { unoptimized: true }` globally — there is no resize/compress step anywhere, including inside the builder. A photographer uploading full-resolution originals through the builder's file inputs gets no downscaling before they're staged as object URLs or written into the generated config, risking multi-MB images shipping straight to the site.
- **Data loss on refresh.** Per `PROGRESS.md`, `BuilderClient` holds form + image state in component state with manual object-URL lifecycle management — no mention of `localStorage`/`sessionStorage`/IndexedDB persistence. A refresh, accidental navigation, or crash loses the whole in-progress form (profile, credits, multiple albums of photos).
- **Browser compatibility.** "Save to Project Folder (FSA)" in `ActionBar.tsx` is the File System Access API, Chromium-only (no Safari/Firefox support). Copy/Download/Download ZIP presumably cover the fallback, but that needs confirming as a graceful degradation rather than a silent dead button on unsupported browsers.

**4. Schema changes** — see Phase 2–5 tasks below.

---

## Phase 2 — Showreel poster/facade

**Goal:** don't load the YouTube/Vimeo iframe until the user opts in; show a static poster with a play affordance first.

**Files to touch:**
- `src/types/portfolio.ts` — extend `Showreel`:
  ```ts
  export interface Showreel {
    embedUrl: string;
    posterImage?: string; // optional static thumbnail shown before the iframe loads
  }
  ```
- `src/lib/media.ts` — add an exported helper to get a provider-hosted thumbnail when `posterImage` is absent, since `getVideoEmbedUrl` currently returns only the final embed URL, not the raw id:
  ```ts
  export function getVideoThumbnailUrl(url?: string): string | null
  ```
  (derive `https://i.ytimg.com/vi/{id}/hqdefault.jpg` for YouTube; return `null` for Vimeo — Vimeo thumbnails need an oEmbed call, out of scope, so Vimeo sources rely on `posterImage`).
- `src/components/sections/Showreel.tsx` — add `'use client'`, a `useState` for "activated", render a `<button>` over `<Image>` (poster, from `posterImage ?? getVideoThumbnailUrl(embedUrl)`) until clicked, then swap to the existing iframe markup. Falls back to current always-iframe behavior if no poster can be resolved.
- `src/config/site.config.ts` — no required change (field is optional); may add `posterImage` once a real asset exists.

**Acceptance checks:**
- `npm run build` stays clean (0 TS/ESLint errors), same static route count as today.
- With `showreel.posterImage` absent and a YouTube `embedUrl`, the facade renders the derived `hqdefault.jpg` thumbnail; clicking it swaps in the same iframe markup that exists today (no regression for current config).
- With `showreel` entirely absent from config, `Showreel.tsx` still returns `null` (unchanged behavior).
- No iframe network request fires before the poster is clicked (verify via browser network tab).

---

## Phase 3 — Credits `featured` / `usageStatus`

**Goal:** let a credit be pinned as a highlight and/or marked as having an expired usage window, without breaking any credit that omits both.

**Files to touch:**
- `src/types/portfolio.ts` — extend `Credit`:
  ```ts
  export interface Credit {
    // ...existing fields unchanged
    featured?: boolean;
    usageStatus?: 'active' | 'expired';
  }
  ```
- `src/components/sections/Credits.tsx`:
  - Sort `visible` so `featured === true` credits render first (stable sort, keep relative order otherwise).
  - In `CreditRow`, when `usageStatus === 'expired'`, render a small muted "Usage expired" pill next to `mediaUsage` (desktop row) and under it (mobile stack); when `featured`, render an accent "Featured" pill near `title`. Both are no-ops (render nothing extra) when the field is absent.
- `src/components/dev/builder/sections/CreditsSection.tsx` — add a `featured` checkbox and a `usageStatus` select (`""` / `active` / `expired`) per credit row, alongside the existing `category`/`mediaUsage`/`watchUrl` inputs (same file/pattern seen at lines ~80–88).
- `src/lib/config-generator.ts` — `genCredits()` must emit `featured:` / `usageStatus:` lines when present, matching how it currently emits `watchUrl`/`thumbnail` conditionally.

**Acceptance checks:**
- Existing `site.config.ts` (no credit has `featured`/`usageStatus`) renders pixel-identical to today — no pills, no reorder.
- A credit with `featured: true` sorts to the top of the unfiltered list and within its category tab.
- A credit with `usageStatus: 'expired'` shows the pill and is otherwise fully interactive (watch link still works).
- Builder: toggling the new controls and using "Copy"/"Download" reproduces the exact `featured`/`usageStatus` lines in generated code; leaving them unset emits no extra lines (config-generator output unchanged for untouched rows).

---

## Phase 4 — `ThemeConfig.fontPreset`

**Goal:** add an optional named font preset without touching the existing color/radius override mechanism.

**Files to touch:**
- `src/types/portfolio.ts`:
  ```ts
  export type FontPreset = "sans" | "serif" | "mono";
  export interface ThemeConfig {
    // ...existing fields unchanged
    fontPreset?: FontPreset;
  }
  ```
- `src/config/themes.ts` *(not in the read-only set above but required for this phase — inspect before editing)* — add a `FONT_PRESETS: Record<FontPreset, string>` (CSS variable name or font-family string) and fold it into `resolveThemeVars()`'s output, mirroring how `radius`/`COLOR_KEYS` are resolved today. Default (`fontPreset` absent) must resolve to the current `Inter`/`IBM_Plex_Sans_Thai` pairing — zero visual change for existing configs.
- `src/components/dev/ThemeStudio.tsx` — add a `FONT_OPTIONS` row (same button-grid pattern as `RADIUS_OPTIONS`, lines ~304–326) calling a new `setFontPreset`; include `fontPreset` in `buildSnippet()` only when set (mirrors the existing `theme[key]` override loop, line ~100).
- `src/app/layout.tsx` — if the preset maps to an additional Google font, it must be loaded via `next/font/google` at module scope (fonts can't be loaded conditionally at runtime) — likely needs 1–2 more font instances gated by presence in `FONT_PRESETS`, applied as extra `variable` classes on `<html>`.

**Acceptance checks:**
- `theme.fontPreset` absent (today's only state) → identical fonts/classNames on `<html>` as current build.
- Each of the three preset values resolves to a distinct, correctly-loaded font without layout shift beyond expected font-swap (`display: "swap"` already in place).
- ThemeStudio's "Copy Theme Config" snippet omits `fontPreset` entirely when unset, and includes it verbatim when set.
- `npm run build` stays clean; no new fonts loaded unless referenced by a preset (keeps static export payload minimal).

---

## Phase 5 — Contact privacy toggle + Comp Card print-view data selection

**Goal (a): Contact privacy.** Let phone be hidden from the public contact list without deleting the value (so it can still be used elsewhere, e.g. print).

**Files to touch:**
- `src/types/portfolio.ts`:
  ```ts
  export interface Contact {
    // ...existing fields unchanged
    hidePhone?: boolean; // when true, the public Contact section omits the phone channel
  }
  ```
  (Single boolean is the minimal backward-compatible change — `phone` stays required, so nothing upstream breaks; `showDirectContact` was considered but rejected as it would invert/duplicate the existing per-field truthiness gating already in `buildChannels()`.)
- `src/components/sections/ContactFooter.tsx` — in `buildChannels()`, change `if (contact.phone)` to `if (contact.phone && !contact.hidePhone)`. `allEmpty()` stays as-is (still correct: if phone is the only non-empty field and it's hidden, the other checks already decide whether the whole section renders — no change needed there since `allEmpty` governs section visibility, not channel visibility, and a hidden-but-present phone shouldn't by itself hide the section if other contact now empty — confirm this is the desired product behavior before implementing).
- `src/components/dev/builder/sections/ContactSection.tsx` — add a "Hide phone from public contact list" checkbox bound to `hidePhone`.
- `src/lib/config-generator.ts` — `genContact()` emits `hidePhone: true,` only when `true` (never emit when `false`/absent).

**Acceptance checks:**
- Current config (`hidePhone` absent) → contact list unchanged, phone still shown.
- `hidePhone: true` with `phone` set → phone channel disappears from `buildChannels()` output; email/line/instagram still render normally.
- Builder round-trip: checking the box and exporting produces `hidePhone: true,` in generated code; unchecking produces no line.

**Goal (b): Comp Card print-view data selection.** A printable comp card (per the `print-comp-card` skill's one-page A4 layout) needs a small, explicitly-ordered subset of photos/credits — not "all photos matching a flag," since print layout is order-sensitive and flags on `Photo`/`Credit` would lose that ordering.

**Files to touch:**
- `src/types/portfolio.ts`:
  ```ts
  export interface CompCardSelection {
    photoRefs: string[];   // Photo.src values, in the exact print order
    creditIds?: string[];  // Credit.id values, in the exact print order
  }
  export interface PortfolioConfig {
    // ...existing fields unchanged
    compCard?: CompCardSelection;
  }
  ```
- New `src/components/sections/CompCard.tsx` (or wherever the print-comp-card skill's template lands) — resolves `photoRefs`/`creditIds` against `albums`/`credits` by matching `src`/`id`, skipping any reference that no longer resolves (handles stale selections gracefully after a photo/credit is deleted elsewhere in config).
- `src/components/dev/builder/sections/` — new `CompCardSection.tsx` for picking + ordering photos/credits (reuses existing photo/credit lists from `AlbumsSection`/`CreditsSection` state).
- `src/lib/config-generator.ts` — new `genCompCard()` emitting the `compCard` block only when `photoRefs.length > 0`.

**Acceptance checks:**
- `compCard` absent from config (today's state) → no print route/section renders, zero behavior change.
- A `compCard` with 4 `photoRefs` (in a chosen order) renders those exact photos in that exact order on the print view, ignoring any photos not referenced.
- A stale `photoRefs` entry (pointing at a `src` no longer present in `albums`) is skipped without throwing.
- Print view conforms to the one-page A4 `@media print` rules in `print-comp-card`.

---

## Other gaps worth fixing alongside this work (not schema changes, no dedicated phase requested)

- Set `meta.url` in `site.config.ts` before going live so `metadataBase` activates and `og:image` resolves to an absolute URL (required for LINE previews to render at all).
- Confirm with a real `npm run build` + `out/` inspection whether `BuilderClient`/`jszip` leak into production static assets despite `/builder` 404'ing, and whether `out/builder` is `builder.html` or `builder/index.html` (depends on `trailingSlash`) — decide if an extra safeguard (e.g. `robots` meta / excluding the route from the sitemap) is warranted.
- Audit every `site.config.ts` image path against the actual committed filename casing before deploying to a case-sensitive host.
