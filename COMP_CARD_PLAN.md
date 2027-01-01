# Comp Card v2 — Implementation Plan

Status: **planning only** — no application source was changed to produce this
document. Scope covers the existing print route (`/comp-card`), a new
authoring route (`/comp-card/create`), and the `/builder` integration needed
to support both.

## 0. Audit summary (what exists today)

| Area | File | State |
|---|---|---|
| Print route | `src/app/comp-card/page.tsx` | Public static route, `noindex,follow`. Renders `<CompCard />` unconditionally. |
| Print component | `src/components/sections/CompCard.tsx` | Hardcoded `MAX_PHOTOS=3`, `MAX_CREDITS=5`; flattens `albums[].photos` and slices `credits` in config order. No template/colorMode concept. |
| Print CSS | `src/app/globals.css` | `.comp-card` (210mm, 12mm padding), `.comp-card-photo` (55×70mm), `.comp-card-photo-tile` (50mm height), `@media print` forces black-on-white ink-safe colors regardless of active theme. |
| Schema | `src/types/portfolio.ts` | **No `compCard` field yet.** `Photo` has no `id`, only `src`/`alt`/`caption?`. `Credit.id` exists. |
| Config codegen | `src/lib/config-generator.ts` | No `genCompCard()`. Conditional-emit pattern already established (`hidePhone`, `featured`, `watchUrl`, etc. — only emit when truthy). |
| Builder | `src/components/dev/builder/**` | Dev-gated (`studioEnabled`), in-memory `PortfolioConfig` + `Map<path, {file, objectUrl}>`, debounced `localStorage`/IndexedDB draft autosave (`draft-store.ts`), FSA-based "Save to Project Folder", ZIP/download export. No Comp Card section. |
| Image pipeline | `src/lib/image-optimizer.ts` | Canvas resize (max 1600px) + WebP re-encode (q0.82); SVG/GIF pass through untouched; always invoked from `BuilderClient.processUpload`. No bypass flag exists today. |
| Asset check | `scripts/check-assets.mjs` | **Already warn-only on >500 KB** (`console.warn`, does not set `hasError`/exit 1). Only missing files or case-mismatches fail the build. No Comp Card–specific handling exists, but none is needed for the size rule — it already satisfies requirement (3) below. |
| `src/components/comp-card/**` | — | Does not exist. |
| `/comp-card/create` | — | Does not exist. |

Two gaps drive everything below: (1) the Phase 4B schema sketched in
`PROGRESS.md` (`CompCardSelection { photoRefs, creditIds }`) is too thin for
templates/colorMode/crop, so it's superseded by the richer contract in §1;
(2) there is no authoring surface at all — `/comp-card/create` is new.

---

## 1. Data contracts — `src/lib/comp-card/types.ts` (new)

```ts
// src/lib/comp-card/types.ts

export type CompCardTemplate = "classic" | "hero-3sub";
export type CompCardColorMode = "light" | "dark"; // Studio White / Studio Black

/**
 * Normalized pan/zoom state for one photo slot. Shared verbatim by the HTML
 * preview, @media print, and the Canvas 2D exporter — see crop.ts (§ "Crop
 * model") for the single resolver function all three call.
 */
export interface CropState {
  /** >=1. 1 = minimum scale that fully covers the frame ("cover"), no gaps. */
  zoom: number;
  /** -0.5..0.5, 0 = centered. Clamped so the image never under-fills the frame. */
  offsetX: number;
  /** -0.5..0.5, 0 = centered. */
  offsetY: number;
}

export const DEFAULT_CROP: CropState = { zoom: 1, offsetX: 0, offsetY: 0 };

/**
 * References an existing image without copying or mutating it. `avatar`
 * points at `profile.avatar`; `album` points at a `Photo.src` value, which
 * is already the natural/unique key used elsewhere in the config (Photo has
 * no `id` field). Resolution must skip silently (not throw) when a `src` no
 * longer exists, matching the "stale reference degrades gracefully" rule
 * already called out in PROGRESS.md for Phase 4B.
 */
export type CompCardPhotoRef =
  | { kind: "avatar" }
  | { kind: "album"; src: string };

export interface CompCardPhotoSelection {
  ref: CompCardPhotoRef;
  /** Defaults to DEFAULT_CROP (centered, zoom=1) when omitted. */
  crop?: CropState;
}

export interface CompCardSelection {
  template: CompCardTemplate;
  colorMode: CompCardColorMode;
  /** Order-preserving. Count constraints are template-specific — see § Coordinate system. */
  photos: CompCardPhotoSelection[];
  /** Credit.id values, order-preserving. Omitted/empty = no credits block. */
  creditIds?: string[];
}
```

### `src/types/portfolio.ts` (edit)

```ts
import type { CompCardSelection } from "@/lib/comp-card/types";

export interface PortfolioConfig {
  // ...existing fields unchanged
  compCard?: CompCardSelection;
}
```

Purely additive — every existing `site.config.ts` (none currently sets
`compCard`) keeps compiling and rendering unchanged.

### `src/lib/config-generator.ts` (edit)

Add `genCompCard()` following the established "omit when empty" convention
(mirrors `genShowreel`/`hidePhone`):

```ts
function genPhotoRef(r: CompCardPhotoRef): string {
  return r.kind === "avatar" ? `{ kind: "avatar" }` : `{ kind: "album", src: ${s(r.src)} }`;
}

function genCompCard(c: PortfolioConfig): string {
  const cc = c.compCard;
  if (!cc || cc.photos.length === 0) return "";
  const photoLines = cc.photos.map((p) => {
    const crop = p.crop
      ? `, crop: { zoom: ${p.crop.zoom}, offsetX: ${p.crop.offsetX}, offsetY: ${p.crop.offsetY} }`
      : "";
    return `      { ref: ${genPhotoRef(p.ref)}${crop} }`;
  });
  const lines = [
    `    template: ${s(cc.template)},`,
    `    colorMode: ${s(cc.colorMode)},`,
    `    photos: [\n${photoLines.join(",\n")},\n    ],`,
  ];
  if (cc.creditIds?.length) {
    lines.push(`    creditIds: [${cc.creditIds.map(s).join(", ")}],`);
  }
  return `  compCard: {\n${lines.join("\n")}\n  },`;
}
```

Wire into `generateSiteConfigCode()` after `genContact`, pushed only when
non-empty (same pattern as `showreel`).

**Open decision — `compCard` absent fallback.** `PROGRESS.md`'s Phase 4B note
flags this explicitly and it is still unresolved: should `CompCard.tsx`
render nothing when `compCard` is absent, or keep today's implicit
first-3-photos/first-5-credits behavior? Recommendation: **keep the legacy
fallback** (zero regression for the one real deployed config, which has no
`compCard` yet) and only switch to the explicit schema once `compCard` is
present. Needs sign-off before C2B below is implemented — flip the
recommendation if the deployed portfolio should hide `/comp-card` entirely
until a selection is authored.

---

## 2. Coordinate system — virtual A4 @ 300 DPI (2480 × 3508 px)

All constants below are derived at `11.811 px/mm` (300 DPI ÷ 25.4 mm/in),
consistent with the **existing** mm-based `.comp-card` CSS (210mm → 2480px,
12mm padding → 142px, 55×70mm avatar → 650×827px, 50mm photo row → 591px).
Reusing the same px-per-mm constant everywhere is what keeps the legacy
`classic` template pixel-identical to today's design instead of introducing
a parallel layout system.

```ts
// src/lib/comp-card/layout.ts
export const PAGE_W = 2480;
export const PAGE_H = 3508;
export const MARGIN = 142;   // 12mm — matches existing .comp-card padding
export const GAP_LG = 71;    // 6mm — section gaps
export const GAP_SM = 36;    // 3mm — intra-section gaps (photo gutters, etc.)
export const CONTENT_W = PAGE_W - MARGIN * 2; // 2196
export const CONTENT_H = PAGE_H - MARGIN * 2; // 3224

export const PALETTES: Record<CompCardColorMode, { bg: string; ink: string; muted: string; line: string }> = {
  light: { bg: "#ffffff", ink: "#000000", muted: "#404040", line: "#000000" }, // Studio White
  dark:  { bg: "#000000", ink: "#ffffff", muted: "#bfbfbf", line: "#ffffff" }, // Studio Black
};
```

### 2.1 `classic` — matches the existing layout (parametrized, 1–6 photos)

Formula-driven rather than enumerated, because the photo count is
variable-length per the `CompCardSelection` contract (not the old fixed
3-photo slice). Clamp `n = clamp(photos.length, 1, 6)`; selections beyond 6
are truncated at render time with a dev-console warning (never throw).

| Zone | x | y | w | h | Notes |
|---|---|---|---|---|---|
| Avatar | 142 | 142 | 650 | 827 | 55×70mm, fixed regardless of `n` |
| Name/tagline/stats | 863 | 142 | 1475 | 827 | `142+650+GAP_LG` |
| Photo row | 142 | 1040 | 2196 | 591 | `y = 142+827+GAP_LG`; 50mm row height |
| Photo tile *i* (0-indexed) | `142 + i*(tileW+36)` | 1040 | `tileW` | 591 | `tileW = (2196-(n-1)*36)/n` |
| Credits zone | 142 | 1702 | 2196 | `47 + rows*59` | `y = 1040+591+GAP_LG`; header row 47px (4mm) + 59px (5mm) per credit, capped at 6 rows |
| Contact line | 142 | `creditsBottom+71` | 2196 | 47 | 4mm line height |

With the default 5 credits this ends at y≈2162 — well inside `CONTENT_H`
(bottom at 3366), so `classic` has generous slack; it is not the template
under crowding pressure (that's `hero-3sub`, below).

### 2.2 `hero-3sub` — fixed 4-slot layout (1 hero + 3 subs + info block)

Exactly 4 photo slots: index 0 = hero, indices 1–3 = subs, in that order. If
a selection has fewer than 4 photos, render only the available slots
top-down (hero first) and compress the info block upward to fill the gap; if
more than 4, truncate (never throw), matching the same stale-reference
tolerance used elsewhere.

**Sub-photo aspect ratio: 4:5, not 3:4.** Worked backward from the
`CONTENT_H` budget to fit name + tagline + stats + 5 Thai credits + contact
without crowding:

- Hero (4:3 landscape, full content width): `h = 2196 × 3/4 = 1647`
- Sub row at 3 cols, `GAP_SM` gutters: `colW = (2196 − 2×36)/3 = 708`
  - **4:5**: `colH = 708 × 5/4 = 885` → info block gets `3508 − 142 − (142+1647+71+885+71) = 550px`
  - 3:4 (rejected): `colH = 708 × 4/3 = 944` → info block only gets `491px`
- The info block needs ≈550px (see breakdown below) — **4:5 fits exactly,
  3:4 comes up 59px short**, which is the "crowding" the requirement warns
  against. Decision: **sub-photos are 4:5.**

| Zone | x | y | w | h | Notes |
|---|---|---|---|---|---|
| Hero | 142 | 142 | 2196 | 1647 | 4:3 landscape |
| Sub *i* (0,1,2) | `142 + i*(708+36)` | 1860 | 708 | 885 | 4:5 portrait; `y = 142+1647+GAP_LG` |
| Info block | 142 | 2816 | 2196 | 550 | `y = 1860+885+GAP_LG` |

Info block internal budget (sums to exactly 550px):

| Row | h | Content |
|---|---|---|
| Name + stageName/tagline | 130 | name line ~60px, tagline ~40px, padding |
| Stats | 90 | up to 5 stat pairs, 2-col grid |
| Divider + credits header | 30 | hairline + "Selected Credits" label |
| Credits × 5 | 220 | 44px/row — give Thai text (IBM Plex Sans Thai tone marks/vowel stacking) a taller line-height than the Latin-only `classic` rows |
| Divider + contact line | 80 | hairline + contact row |

This is tight by design (the requirement's own framing — "fit comfortably
without crowding" — is satisfied exactly, not with slack). If a selection
has fewer than 5 credits or no tagline, the spared height should be
distributed back into row padding rather than left as dead space; if a
future config needs more than 5 credits in `hero-3sub`, it must either drop
to `classic` or this layout needs revisiting — flag as a known constraint,
not a silent truncation, since credits (unlike photos) are user-meaningful
content.

### 2.3 Color modes

Applied via a `data-comp-card-mode="light"|"dark"` attribute on the
`.comp-card` root; `globals.css`'s existing `@media print` block (currently
hardcoded to `#000`/`#404040`) is parametrized to read `PALETTES[mode]`
instead, keeping `print-color-adjust: exact` so the dark palette's solid
fills still print instead of being optimized away.

---

## 3. Crop model — shared by preview, print, and Canvas 2D

Single resolver in `src/lib/comp-card/crop.ts`, called identically by all
three renderers so framing is guaranteed pixel-identical rather than
independently re-implemented:

```ts
export function resolveCrop(
  frameW: number, frameH: number,
  imgW: number, imgH: number,
  crop: CropState
) {
  const coverScale = Math.max(frameW / imgW, frameH / imgH);
  const scale = coverScale * Math.max(1, crop.zoom);
  const scaledW = imgW * scale, scaledH = imgH * scale;
  const maxOffX = (scaledW - frameW) / 2;
  const maxOffY = (scaledH - frameH) / 2;
  const clamp = (v: number) => Math.max(-0.5, Math.min(0.5, v));
  const left = frameW / 2 - scaledW / 2 - clamp(crop.offsetX) * 2 * maxOffX;
  const top  = frameH / 2 - scaledH / 2 - clamp(crop.offsetY) * 2 * maxOffY;
  return { scale, scaledW, scaledH, left, top };
}
```

**Key implementation technique — one virtual canvas, not two coordinate
systems.** Build the HTML preview and the print DOM at the *literal*
2480×3508 px size (absolute-positioned nodes using the `layout.ts` rects
verbatim), then:
- On screen: wrap it in a container with `transform: scale(containerWidth / 2480)` so it fits the viewport, purely cosmetic.
- In `@media print`: drop the scale wrapper and size the outer element at exactly `210mm` — since `2480px / 210mm = 11.81px/mm`, the browser's print engine maps the same px rects back to the same physical mm with no recalculation.
- In the Canvas 2D exporter (§4): draw directly onto a `2480×3508` canvas using the exact same `layout.ts` rects and `resolveCrop()` output as `drawImage(img, 0,0,imgW,imgH, left, top, scaledW, scaledH)` clipped to the frame rect.

This is what satisfies "HTML preview, `@media print`, and Canvas 2D share
exact 1:1 framing" — there is only one coordinate system, consumed three
ways, never three separately-tuned ones.

---

## 4. High-quality / zero-compression strategy

- **`/builder` (and `/comp-card/create`) bypass for Comp Card images**: Comp
  Card photo uploads must never call `optimizeImage()` from
  `image-optimizer.ts`. The simplest, least-risky approach is structural, not
  a new flag: Comp Card upload call sites pass the raw picked `File` straight
  to the image map / export path, exactly like `BuilderClient.processUpload`
  does today when `optimizeEnabled` is `false` for a given path — i.e. Comp
  Card paths are unconditionally treated as "optimization off" regardless of
  the builder's global toggle. `image-optimizer.ts` itself needs no changes.
- **`check-assets.mjs`**: already warn-only on >500KB today (confirmed in
  the audit — `hasError` is only set for missing/case-mismatched paths, the
  large-file branch only `console.warn`s). No behavior change is required to
  meet "never block build unless missing/case-mismatched." The only addition
  worth making: special-case the warning message when a path matches
  `/images/comp-card/` (the convention new Comp Card uploads should save
  under) to read *"(expected — Comp Card full-resolution original)"* instead
  of the generic large-file warning, so a 3–8MB Comp Card source photo
  doesn't read as an accidental regression in CI logs.

---

## 5. Zero-storage contract — `/comp-card/create`

- Dev-gated the same way as `/builder` (`studioEnabled` check, `notFound()`
  in production so it prerenders as a 404 in the static export) — **open
  decision**: confirm this should be dev-only like `/builder` rather than a
  public authoring tool; everything below assumes dev-only.
- All selection state (template, colorMode, photo picks, crop, credit
  order) lives in React state in `CreateClient.tsx` only. **No** call to
  `localStorage`, `sessionStorage`, or `IndexedDB` anywhere under
  `src/components/comp-card/**` or `src/app/comp-card/create/**` — this is
  a deliberate divergence from `BuilderClient`'s `draft-store.ts` autosave,
  not an oversight, and should be a grep-verifiable acceptance check (see C3).
- **No network uploads** — images referenced from existing
  `albums`/`avatar` are read via their existing local `src`/object URLs;
  newly-picked full-resolution Comp Card photos become `File` objects held
  only in memory (same `Map<path, {file, objectUrl}>` shape as
  `BuilderClient`), never POSTed anywhere (no API routes exist to receive
  them, per the static-export constraint anyway).
- **Strict `URL.revokeObjectURL` lifecycle**: every `URL.createObjectURL`
  call site must have a matching revoke on replace/remove/unmount, mirroring
  `BuilderClient.objectUrlsRef` exactly (track every issued URL in a ref,
  revoke all on unmount; revoke the old URL whenever a slot's file is
  replaced). This is a structural reuse of an existing, already-correct
  pattern, not new design.
- Exiting the tool (navigating away) with unsaved state simply loses it —
  by design, since nothing persists. The export/save action (§C4) is the
  only way selections become durable, and it writes through the existing
  `site.config.ts` codegen + FSA file-write path already proven in
  `ActionBar.tsx`, not a new storage mechanism.

---

## 6. Phases

### C1 — Data contracts & config plumbing
**Files:** `src/lib/comp-card/types.ts` (new) · `src/types/portfolio.ts` (edit) · `src/lib/config-generator.ts` (edit, add `genCompCard`)
**Acceptance:**
- `npm run build` TypeScript passes; existing `site.config.ts` (no `compCard`) compiles and generates byte-identical output to today.
- A hand-constructed `CompCardSelection` round-trips through `generateSiteConfigCode()` into valid, re-parseable TypeScript (manual check).
- No visual/behavioral change — `CompCard.tsx` is untouched in this phase.

### C2A — Coordinate system
**Files:** `src/lib/comp-card/layout.ts` (new)
**Acceptance:**
- `classicLayout(n)` for `n = 1..6` returns non-overlapping tile rects that sum to exactly `CONTENT_W` width (no gaps, no overflow).
- `hero3subLayout()` rects fit within `PAGE_H` with the documented info-block budget (550px), verified against the table in §2.2.
- Constants (`PAGE_W/H`, `MARGIN`, mm conversions) cross-checked against the existing `.comp-card` CSS values (142px↔12mm, 650×827↔55×70mm, 591px↔50mm) — must match what's already shipped.

### C2B — Crop module + `CompCard.tsx` rework
**Files:** `src/lib/comp-card/crop.ts` (new) · `src/components/sections/CompCard.tsx` (edit) · `src/app/globals.css` (edit — parametrize print colors by `colorMode`)
**Acceptance:**
- Existing deployed config (no `compCard`) renders pixel-identical to today (per the fallback decision in §1).
- A `compCard` selection with `template:"classic"` and `n` photos renders exactly `n` tiles sized per `classicLayout(n)`.
- A `compCard` selection with `template:"hero-3sub"` renders hero + up to 3 subs + info block with no overflow, confirmed in print-preview.
- A stale `photoRefs`/`creditIds` entry (pointing at a deleted photo/credit) is skipped without throwing — re-verifies the Phase 4B acceptance check that's been open since `PROGRESS.md`.
- `colorMode:"dark"` prints solid black background with white ink (manual print-preview check, `print-color-adjust: exact` confirmed still effective).

### C3 — `/comp-card/create` authoring UI
**Files:** `src/app/comp-card/create/page.tsx` (new) · `src/components/comp-card/CreateClient.tsx`, `TemplatePicker.tsx`, `ColorModePicker.tsx`, `PhotoPicker.tsx`, `CropEditor.tsx`, `CreditPicker.tsx`, `LivePreview.tsx` (new)
**Acceptance:**
- Route 404s in a production build (`npm run build` + serve `out/`), reachable in `npm run dev`.
- `rg` for `localStorage|sessionStorage|indexedDB` under `src/components/comp-card/**` and `src/app/comp-card/create/**` returns zero matches.
- Every `URL.createObjectURL` call site has a corresponding `revokeObjectURL` on replace/remove/unmount (code-review checklist against the `objectUrlsRef` pattern).
- Changing template/colorMode/photo selection/credit order updates `LivePreview` synchronously with zero entries in the browser Network tab.
- Picking a new full-resolution photo keeps its original byte size (no optimizer pass) — verified in C4 below alongside the export pipeline.

### C4 — High-resolution export & asset pipeline
**Files:** `src/lib/comp-card/raster.ts` (new, Canvas 2D renderer) · `src/components/comp-card/CreateClient.tsx` (edit — add "Export PNG (300 DPI)" and "Save selection to config" actions) · `scripts/check-assets.mjs` (edit — comp-card-aware warning message only)
**Acceptance:**
- A large (e.g. 6000×4500px, 8MB) source photo reaches the Canvas export at full resolution — the crop source is never silently downscaled.
- Exported PNG is exactly `2480×3508` px regardless of source photo resolution or zoom level.
- "Save selection to config" writes a `compCard` block via `genCompCard()` plus any new full-resolution images to `public/images/comp-card/` via the existing FSA write path — `site.config.ts` and the new images land together, matching `ActionBar.handleSave`'s existing multi-file write pattern.
- `npm run check:assets` against a config referencing a deliberately >500KB `/images/comp-card/*.jpg` exits `0` (confirms the warn-only behavior documented in §4, now with the comp-card-specific message).

### C5 — Docs & QA closeout
**Files:** `PROGRESS.md` (edit — close Phase 4B, log Comp Card v2, add print/export checks for both templates × both color modes to Pre-deploy QA) · `src/components/dev/builder/sections/CompCardSection.tsx` (new, optional — a thin deep-link from `/builder` into `/comp-card/create` rather than duplicating picker UI inline; **open decision**, confirm before building) · `HOW_TO_USE.md` — out of scope for this pass (not in the read allow-list); flag as a required follow-up once C1–C4 ship.
**Acceptance:**
- `npm run build` clean; new route count includes `/comp-card/create` (dev-only, 404s in prod, same as `/builder`).
- `npm run lint` 0 new errors.
- Manual print QA: both templates × both color modes, each confirmed as exactly one A4 page, no `.no-print` leakage, dark mode prints ink-safe solid fills.

---

## Open decisions requiring sign-off before implementation

1. **`compCard` absent fallback** (§1): keep legacy first-3/first-5 rendering, or render nothing? Recommendation: keep legacy for zero regression.
2. **`/comp-card/create` gating** (§5): dev-only like `/builder` (assumed throughout), or should it be reachable in production for the site owner to self-serve? Recommendation: dev-only, consistent with `AGENTS.md`'s existing `/builder`/`ThemeStudio` invariant.
3. **`hero-3sub` credit overflow**: if a user selects more than 5 credits for this template, truncate silently or block the selection in the UI with a warning? Recommendation: warn in the UI (`CreditPicker`), don't silently drop user-curated content.
4. **`CompCardSection.tsx` in `/builder`** (§C5): thin deep-link vs. fully inline picker UI. Recommendation: deep-link, to avoid bloating `/builder`'s already-long single-page form with a crop editor.
