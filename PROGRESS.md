# PROGRESS

## Current Phase

Upgrade Phases 0–5 are complete **except Upgrade Phase 5b** (Comp Card data selection, `compCard` schema + builder UI), which is now fully delivered under the richer **Comp Card v2** plan in `COMP_CARD_PLAN.md` (phases C1–C5), which supersedes the "Next Phase Notes — Upgrade Phase 4B" sketch below. **C1** (data contracts/geometry/crop math/reusable sheet renderer), **C2A** (high-resolution PNG exporter), **C3** (the `CropEditor.tsx` deliverable `ImageCropModal.tsx`; the `compCard` schema + `genCompCard()` serialization; and `/builder`'s new `CompCardSection.tsx`), and **C4** (the public, zero-storage `/comp-card/create` authoring page) are all complete. **C5**'s docs/QA closeout (this `HOW_TO_USE.md` update + the checklist below) is done; its other half, a comp-card-aware warning variant in `check-assets.mjs`, is **not** implemented. **C2B is now done** (2027-01-02): `src/components/sections/CompCard.tsx` (rendered by `src/app/comp-card/page.tsx`) was rewired off its own hardcoded first-3-photos/first-5-credits selection onto `resolveCompCardRenderData(siteConfig)` + `CompCardSheet` — the same resolver/renderer `/builder`'s preview and `/comp-card/create` already used — so `compCard` edits saved from `/builder` (template, color mode, slot photo refs, crops, credit picks) now actually appear on `/comp-card`. Upgrade Phase 4A (print layout), Credits `featured`/`usageStatus`, Phase 5a (font pairing presets + contact privacy toggle), and the documentation update (`HOW_TO_USE.md` sections 4, 6, 7, 8–10) are complete.

**Verification run (2027-01-02):** `npm run build` passes cleanly (5 static routes: `/`, `/_not-found`, `/builder`, `/comp-card`, `/comp-card/create`; TypeScript clean). `npm run check:assets` fails, but only on pre-existing unrelated asset issues (missing `public/images/og.jpg`, several oversized/orphaned images under `public/images/albums/`) — no comp-card-related failures. Grepped `src/app/comp-card/create` and `src/components/comp-card` (excluding `builder`) for `localStorage`/`sessionStorage`/`indexedDB`/`fetch(`/`XMLHttpRequest`: zero real usages found (one comment in `CreateClient.tsx` merely *describes* the zero-storage contract) — the zero-persistence guarantee for `/comp-card/create` holds.

## Pre-deploy QA checklist

- [ ] **Mobile** (iOS Safari + Android Chrome): layout, nav, lightbox, Comp Card button on `/`; on `/comp-card/create`, the tab-switcher ("แก้ไขข้อมูล" / "พรีวิว") shows one panel at a time and photo upload/crop works with the on-screen keyboard open.
- [ ] **iPad**: anchor scroll, lightbox gestures, Showreel facade on `/`; confirm `/comp-card/create` switches from the mobile tab-switcher to the side-by-side form+preview layout at the `md` breakpoint.
- [ ] **Desktop**: confirm `/comp-card/create` renders form and live preview side by side (no tab-switcher); verify both templates (Classic, 4:3 Hero+3-sub) and both color modes (Light/Dark) render correctly in the preview.
- [ ] **Print / PDF**: on `/comp-card`, print (or Save as PDF) and confirm exactly one A4 page, no overflow, no `.no-print` elements; on `/comp-card/create`, confirm "พิมพ์ / บันทึกเป็น PDF" forces the preview panel visible via `.print-force-visible` regardless of which mobile tab was active.
- [ ] **PNG export**: on `/comp-card/create`, confirm "ดาวน์โหลด PNG (300 DPI)" produces a correctly cropped, full-resolution PNG for both templates.
- [ ] **LINE preview**: send the deployed URL to yourself in LINE and confirm the `og.jpg` image and title appear.
- [ ] **`/builder` blocked**: on the production domain, `/builder` returns 404 and is disallowed in `robots.txt`.

Also run `npm run check:assets` and `npm run build` before pushing (see `HOW_TO_USE.md` section 10).


## Completed

- [x] **Comp Card v2 — add PNG download button to `/comp-card`** (2027-01-02)
  - `src/components/sections/CompCard.tsx` (edit): added a "ดาวน์โหลดรูปภาพ (PNG)" hairline-outline button next to the existing solid "Print / Save as PDF" button, inside the same `.no-print` action bar (now `flex-wrap` for mobile). Wired to the existing `renderer.ts` exporter (`downloadCompCardPng`) — **reused as-is, nothing new created** — with `exporting`/`exportNotice` state mirroring `/comp-card/create`'s `CreateClient.tsx` pattern: button shows "กำลังสร้างภาพ..." and disables while rendering, a low-memory DPI fallback or a render failure shows an inline `text-muted` notice below the action bar.
  - Active `crop`/theme values reach the PNG export through the same pipeline already driving the on-screen sheet: `resolveCompCardRenderData(siteConfig)` (module-scope `renderData`, already used by `<CompCardSheet data={renderData} />`) is passed straight into `downloadCompCardPng(renderData, { onFallback })`, so the exported PNG always matches the saved crop/template/colorMode/theme shown on the page. `buildExportFilename()` (unmodified, inside `renderer.ts`) already appends `-<template>-<colorMode>`, so the filename requirement needed no renderer change.
  - `npm run build` passes (5 static routes, TypeScript clean). `npm run check:assets` still fails only on the pre-existing unrelated `og.jpg`/oversized/orphaned-image issues — no comp-card-related failures.

- [x] **Comp Card v2 — fix: cropped photos showed uncropped on `/comp-card` after a fresh page load** (2027-01-02)
  - Root cause: `PhotoSlot` in `CompCardSheet.tsx` only set its `dims` state (needed to compute the crop's draw rect) from the `<img>`'s `onLoad` handler. Under static export, the `<img>` ships with its real `src` already in the server-rendered HTML, so on a hard navigation the browser can finish loading it (HTML parse or cache) before React hydrates and attaches that listener — `onLoad` then never fires, `dims` stays `null` forever, and every slot is stuck on the (uncropped) `object-fit: cover` fallback regardless of its saved `crop`. Reproduced live: after hydration `img.complete` was `true` but the inline style never left the fallback; confirmed the saved config already had real non-default `crop` values (e.g. `zoom: 1.64`), so this was purely a render-side bug, not a serialization one.
  - Fix (`src/components/comp-card/CompCardSheet.tsx`): added an `imgRef` + a `useEffect` (keyed on `src`) that checks `imgRef.current.complete`/`naturalWidth` on mount and applies `dims` immediately if the image is already loaded; `onLoad` is kept as-is for a genuinely fresh load. Verified by reverting the fix, reloading `/comp-card`, and seeing every slot stuck on the fallback style (`img.complete: true`, style never updated) — then restoring it and seeing all four slots immediately render with their correct crop-positioned inline styles (matching each slot's saved `zoom`/`offsetX`/`offsetY`) on a fresh navigation.
  - Confirmed out of scope / not broken: `crop` is intentionally `compCard.slots`-only — `Hero.tsx`/`Lookbook.tsx` have no `crop` field and `/builder` exposes crop editing only via `CompCardSection.tsx`'s `ImageCropModal`, never for the avatar/lookbook images on `/`. The canvas PNG exporter (`renderer.ts`) is unaffected — it always loads images on-demand via `createImageBitmap`/`new Image().onload`, never from pre-hydrated SSR HTML, so it was already correct.
  - `npm run build` passes (5 static routes, TypeScript clean). `npm run check:assets` still fails only on the pre-existing unrelated `og.jpg`/oversized/orphaned-image issues — no comp-card-related failures.

- [x] **Comp Card v2 — Phase C2B: wire `/comp-card` onto the new renderer + home page visitor CTA** (2027-01-02)
  - Root cause: `src/components/sections/CompCard.tsx` computed its own photo/credit selection (`albums.flatMap(...).slice(0, 3)`, `credits.slice(0, 5)`) straight off `siteConfig`, never reading `siteConfig.compCard` at all — so `/builder` saves (which correctly serialize `compCard` via `genCompCard()`) had nothing on the display side to consume them. `resolveCompCardRenderData()`/`CompCardSheet` existed since Phase C1/C3 but had no call site on `/comp-card`.
  - `src/components/sections/CompCard.tsx` (edit): replaced the hardcoded selection with `resolveCompCardRenderData(siteConfig)` feeding `<CompCardSheet>`; kept the existing back-link/"Print / Save as PDF" chrome unchanged.
  - `src/components/sections/CompCardCreateCta.tsx` (new): minimalist, semantic-token-only secondary link section ("สร้าง Comp Card ของคุณ" → `/comp-card/create`), `print:hidden`, hairline border, no gradients/shadows.
  - `src/app/page.tsx` (edit): mounted `CompCardCreateCta` between `Lookbook` and `ContactFooter`, leaving `Hero`'s own "Comp Card / Print PDF" link (the owner's read-only sheet) untouched and clearly distinct in label and placement.
  - `npm run build` passes (5 static routes, TypeScript clean). `npm run check:assets` still fails only on the pre-existing unrelated `og.jpg`/oversized/orphaned-image issues noted in the verification run below — no comp-card-related failures.

- [x] **Comp Card v2 — Phase C4: public `/comp-card/create` authoring page** (2027-01-02)
  - `src/app/comp-card/create/page.tsx` (new) — public route (no dev-gate, unlike `/builder`), `noindex` metadata matching `/comp-card`'s own.
  - `src/components/comp-card/CreateClient.tsx` (new) — 100% client-side, in-memory-only Comp Card creator. Hard zero-storage: every photo pick becomes a `File` + `URL.createObjectURL()` pair tracked in a ref and revoked on replace/remove/template-switch-trim/clear-all/unmount — no localStorage/sessionStorage/IndexedDB/cookies/network uploads anywhere in the file.
    - Template toggle (Classic / "4:3 Hero + 3 รูปย่อย") and color-mode toggle (สีขาว/Light, สีดำ/Dark) drive a live `CompCardRenderData` object, previewed via the existing `CompCardSheet`.
    - Profile form (Name/Stage Name/Tagline, Height/Weight/Languages/Location/Availability stats — each emitted only when non-blank, same "omit when unset" convention as `Contact.hidePhone`), up to 5 Credits (title/role/category/year, add/remove), Contact (Email/Phone/LINE/Instagram — auto-hidden when blank).
    - Photo slots: add/remove/reorder (up/down) beyond the fixed first slot (avatar/hero), replace or remove per slot, each gated to the template's max slot count (`layouts.ts`'s `MAX_CLASSIC_PHOTOS`/`MAX_HERO_3SUB_PHOTOS`) and auto-trimmed (with revoke) on template switch.
    - Crop: reuses `ImageCropModal.tsx` unmodified, computing each slot's exact aspect ratio from the same `classicLayout()`/`hero3SubLayout()` geometry the live preview and exporter use, so the crop frame matches both pixel-for-pixel.
    - Export: "ดาวน์โหลด PNG (300 DPI)" calls `renderer.ts`'s `downloadCompCardPng()` unmodified (DPI-fallback notice surfaced inline on failure); "พิมพ์ / บันทึกเป็น PDF" calls `window.print()`, relying on the existing `.comp-card-sheet` `@media print` rule.
    - Responsive layout: side-by-side form + live preview on desktop; a `no-print` mobile tab switcher ("แก้ไขข้อมูล" / "พรีวิว") below `md`, with a new `.print-force-visible` CSS utility (`globals.css`) forcing the preview panel visible when printing regardless of which tab is active.
    - "ล้างข้อมูลทั้งหมด" revokes every outstanding object URL and resets all form state back to one empty avatar slot, gated behind a `window.confirm()`.
    - Privacy line always visible: "รูปภาพและข้อมูลทั้งหมดประมวลผลบนเครื่องของคุณเท่านั้น ไม่มีการอัปโหลดหรือจัดเก็บไว้บนเซิร์ฟเวอร์"; discreet back link to `/comp-card`.
    - Deliberately independent of `/builder`'s `draft-store.ts`/`PortfolioConfig` — no persistence layer of any kind, by design.
  - Fixed one import mismatch against the installed `lucide-react` version while wiring this up: that package ships `Trash` (not `Trash2`) as a directly-importable named export.
  - `npm run build` passes (5 static routes: `/`, `/_not-found`, `/builder`, `/comp-card`, `/comp-card/create`; TypeScript clean); confirmed the static export emits `out/comp-card/create.html` (this project's Next 16 export convention — sibling `<route>.html`, matching `out/builder.html`/`out/comp-card.html`, not `<route>/index.html`).

- [x] **Comp Card v2 — Phase C3 (builder UI): `/builder`'s Comp Card section** (2027-01-02)
  - `src/lib/comp-card/resolve.ts` (new): `resolveCompCardRenderData()` — `compCard` unset on `PortfolioConfig` falls back to reproducing the old v1 selection exactly (avatar + first 3 album photos, first 5 credits, classic/light); `compCard` set resolves the configured slot/credit selection instead. Helpers: `resolveConfiguredRenderData`, `resolveLegacyRenderData`, `buildStats`, `buildContact`, `toCreditRow`, `resolveSource`.
  - `src/components/dev/builder/sections/CompCardSection.tsx` (new): full inline slot picker (not a thin deep-link to `/comp-card/create`, which the plan had floated as an alternative) — template/color-mode pickers, a slot picker grouped by album, per-slot "Edit Crop" via `ImageCropModal.tsx`, an "Original Quality" upload path that bypasses `image-optimizer.ts` structurally, credit checkboxes, and a `TEMPLATE_MAX_EXTRA_SLOTS` clamp applied on template switch.
  - `src/components/dev/builder/BuilderClient.tsx` (edit): wired in the new section (rendered between Albums and Contact); added `COMP_CARD_UPLOAD_PREFIX`, `handleSlotUploadFile`/`handleSlotUploadRemove`/`buildCompCardUploadPath`/`slotUploadPreviews` — Comp Card uploads are unconditionally treated as "optimization off" regardless of the builder's global toggle, per the plan's §4 bypass strategy.
  - `npm run build` passes cleanly (4 static routes at the time: `/`, `/_not-found`, `/builder`, `/comp-card`; TypeScript clean).

- [x] **Comp Card v2 — Phase C3 (schema & serialization)** (2027-01-02)
  - `src/types/portfolio.ts` (edit): `CompCardSlotSelection`/`CompCardConfig` added, reusing the render-layer's `CompCardTemplate`/`CompCardColorMode`/`CropState` from `src/lib/comp-card/types.ts` rather than redefining them; new optional `compCard?: CompCardConfig` field on `PortfolioConfig`. `CompCardPhotoRef`/`CompCardSlotSelection` key on a photo's `src` (its only unique field — `Photo` has no `id`).
  - `src/lib/config-generator.ts` (edit): `genCompCard()` added and wired in, following the "only emit when set" convention already used for `Contact.hidePhone` (placed between `genAlbums`/`genContact`).
  - `npm run build` passes (TypeScript clean).

- [x] **Comp Card v2 — `ImageCropModal.tsx` (plan's C3 `CropEditor.tsx` deliverable)** (2027-01-02)
  - `src/components/comp-card/ImageCropModal.tsx` (new) — standalone drag-to-pan/zoom crop editor, zero external crop libraries:
    - Renders the source `<img>` at an aspect-ratio-locked frame (`aspectRatio` prop — e.g. `4/3` hero, `4/5`/`3/4` subs, or any `classic` tile ratio the caller passes), positioned with `left/top/width/height` from `computeImageDrawRect()` (`crop-math.ts`, reused verbatim) — identical geometry to `CompCardSheet`'s preview/print path and the Canvas exporter, so the crop previewed here matches the final output 1:1 in relative framing.
    - Pan: Pointer Events (`onPointerDown`/`onPointerMove`/`onPointerUp`/`onPointerCancel` with `setPointerCapture`) convert screen-pixel drag deltas into normalized `offsetX`/`offsetY` via the pan-slack relationship documented in `computeImageDrawRect` (`maxOffX`/`maxOffY` derived from the same function's `drawW`/`drawH` at offset 0), then clamped with `clampCropOffset()`. `touch-action: none` on the frame keeps this smooth on touch without interfering with page scroll.
    - Zoom: range slider, `1.0x`–`3.0x`, writes directly to `crop.zoom`.
    - "Reset Frame / รีเซ็ตกรอบ" calls `resetCrop()`; Cancel discards local state; Apply is the only path that hands `{ zoom, offsetX, offsetY }` back to the caller — the source image itself is never written to or re-encoded.
    - Styling: `role="dialog"`/`aria-modal`, semantic tokens only (`border-line`, `bg-surface`, `bg-accent`, `rounded-theme`), responsive (`max-w-md` + `sm:` padding step) for desktop/iPad/mobile.
    - Accessibility: Escape key closes, `document.body.style.overflow` locked while open, bilingual (English/Thai) labels on every control.
  - `npm run build` passes (TypeScript clean, static routes unchanged — the component has no call sites yet, same "built but unreferenced" status C2A's `renderer.ts` had before C3/C4 wired it in).
  - **Not done in this pass:** the plan's actual C2B scope — `CompCard.tsx` rework, the `compCard` schema field, and `genCompCard()` — see note in Current Phase above.

- [x] **Comp Card v2 — Phase C2A: high-resolution PNG exporter** (2027-01-02)
  - `src/lib/comp-card/renderer.ts` (new) — offscreen-canvas exporter, zero new dependencies (no `html2canvas`):
    - `loadImageSource()` decodes each photo at full source resolution via `createImageBitmap(blob, { imageOrientation: 'from-image' })` (falls back to a plain `<img>` for older browsers) so EXIF-rotated phone photos never render sideways; each decoded image is disposed (`ImageBitmap.close()`) immediately after it's drawn, one slot at a time, to keep peak memory to a single full-res decode rather than all 4–7 at once.
    - `resolveFontFamilies()` awaits `document.fonts.ready` and reads the live computed `font-family` of a throwaway probe element styled with `font-family: var(--font-sans)`, so the exporter always uses whatever Thai/English font pairing is actually active rather than a hardcoded guess.
    - Text sizing converts CompCardSheet's Tailwind rem classes into the canvas's literal 2480px page width via a derived `CSS_PX_TO_VPX` constant (documented in-file), so exported type sizes visually agree with the printed DOM version.
    - Credit-title wrapping uses `Intl.Segmenter('th', { granularity: 'word' })` when available (Thai has no spaces between words) with a character-safe fallback, and clamps/ellipsizes via grapheme-safe trimming so a long title can't collide with its category/year label or overflow its zone.
    - `renderCompCardPng()` draws onto a `2480x3508`-at-300-DPI canvas (scaled via `ctx.scale` so all drawing code stays in one fixed coordinate space); on an allocation failure (`canvas`/`toBlob` throwing or returning null) it retries once at 200 DPI and reports the fallback via `onFallback`, but does not retry non-allocation failures (e.g. a decode error). The canvas backing store is freed (`width = height = 0`) immediately after every attempt, success or failure.
    - `downloadCompCardPng()` triggers the browser download (`CompCard-<safe-name>-<template>-<colorMode>.png`) and revokes its object URL shortly after.
  - Consumes C1's `layouts.ts` (`classicLayout`/`hero3SubLayout`), `palettes.ts` (`getPalette`), and `crop-math.ts` (`computeImageDrawRect`) verbatim — same geometry and crop framing as `CompCardSheet.tsx`'s HTML preview/print path.
  - Not yet wired into any UI (no call sites exist yet — that's Phase C3/C4); `npm run build` passes with the new file compiled but unreferenced.

- [x] **Comp Card v2 — Phase C1: data contracts & reusable sheet renderer** (2027-01-02)
  - `src/lib/comp-card/types.ts` (new): `CompCardTemplate` (`classic` | `hero-3sub`), `CompCardColorMode` (`light` | `dark`), `CropState` (`zoom`/`offsetX`/`offsetY`), `CompCardSlot`, `CompCardRenderData` and its sub-types (`CompCardStat`, `CompCardCreditRow`, `CompCardContactItem`, `CompCardPhoto`) — the shared contract consumed by both the DOM renderer and the Canvas exporter.
  - `src/lib/comp-card/palettes.ts` (new): Studio White / Studio Black `PALETTES`, deliberately independent of the site's six theme tokens; `paletteToCssVars()` for the `--cc-*` custom properties `CompCardSheet` sets.
  - `src/lib/comp-card/layouts.ts` (new): single source of truth for the virtual A4 300-DPI grid (`PAGE_W`/`PAGE_H` = `2480x3508`, `MARGIN`/`GAP_LG`/`GAP_SM` cross-checked against the shipped `.comp-card` mm values); `classicLayout(photoCount, creditCount)` (1–6 photo tiles, formula-driven) and `hero3SubLayout(photoCount)` (4:3 hero + up to 3 4:5 subs + info zone); `toPercent()` converts any rect to CSS percentages for the DOM renderer.
  - `src/lib/comp-card/crop-math.ts` (new): `computeImageDrawRect()` — pure clamped cover-crop math (zoom ≥ 1, pan clamped to ±0.5 per axis) guaranteeing zero blank gaps in any slot regardless of image/slot aspect ratio; verified with a throwaway Node sanity script (portrait-in-landscape-hero, ultrawide-in-portrait-sub, zoom 1–3 pan limits, degenerate inputs) — all checks passed, script removed afterward.
  - `src/components/comp-card/CompCardSheet.tsx` (new): renders either template from `CompCardRenderData` using the above three modules; hides stats/credits/contact zones gracefully when empty; sets `print-color-adjust: exact` for dark-mode print fidelity.
  - `src/app/globals.css` (edit, additive): `.comp-card-sheet` rule (sized `210mm` / `2480x3508` aspect-ratio on screen, exactly `210mm x 297mm` in `@media print`) — does not touch the existing `.comp-card` rule used by the current `CompCard.tsx`.
  - `npm run build`: TypeScript passes; no existing route or component was edited, so there is no behavioral change yet (`CompCardSheet` has no call site until Phase C2B).

- [x] **Documentation update — `HOW_TO_USE.md`** (2027-01-01)
  - Thai sections added/updated: Cloudflare Pages deploy settings (section 6), font pairing in Theme Studio (section 4), auto WebP resize + draft auto-save + hide-phone toggle in Builder (section 7), Credits Featured/Usage status (section 8), Comp Card PDF (section 9), pre-deploy steps including `npm run check:assets`, `og:image` setup, and LINE link preview check (section 10).

- [x] **Upgrade Phase 5 - Font pairing presets + Contact privacy toggle** (2027-01-01)
  - `src/types/portfolio.ts`: `FontPreset = "modern-sans" | "editorial-serif" | "clean-grotesk"`, `ThemeConfig.fontPreset?: FontPreset`; `Contact.hidePhone?: boolean`.
  - `src/config/themes.ts`: `FONT_PRESETS: Record<FontPreset, FontPresetDef>` — `modern-sans` (Inter / IBM Plex Sans Thai, reproduces today's pairing exactly), `editorial-serif` (Playfair Display / Noto Serif Thai), `clean-grotesk` (Plus Jakarta Sans / Anuphan); `resolveThemeVars()` now also emits `--font-sans`/`--font-thai` from the resolved preset (default `modern-sans` when `fontPreset` is absent — zero visual change for existing configs, same as the color/radius override mechanism).
  - `src/app/layout.tsx`: added the four new `next/font/google` loaders (`Noto_Serif_Thai`, `Playfair_Display`, `Anuphan`, `Plus_Jakarta_Sans`) as variable fonts with minimal subsets (only the locales each family actually ships — no `thai` subset requested for `Playfair_Display`/`Plus_Jakarta_Sans`, which don't have one), loaded unconditionally at module scope (required by `next/font`) and their `.variable` classes applied to `<html>` alongside the existing two; `resolveThemeVars()`'s `--font-sans`/`--font-thai` (set via inline `style` on `<html>`) select which pairing's CSS variables are actually used, overriding the static fallback in `globals.css`'s `@theme inline` block via normal CSS specificity (inline style beats `:root`) — same mechanism already used for theme colors.
  - `src/components/dev/ThemeStudio.tsx`: added a "Font pairing" button-grid section (same pattern as Radius) calling `setFontPreset`; color-preset selection now preserves `fontPreset` across preset switches; `buildSnippet()` includes `fontPreset` only when set.
  - `src/components/sections/ContactFooter.tsx`: `buildChannels()` now skips the phone channel when `contact.hidePhone` is true (value stays in config, just omitted from the public list); `allEmpty()` intentionally left unchanged per `UPGRADE_PLAN.md` Phase 5 spec.
  - `src/components/dev/builder/sections/ContactSection.tsx`: added a "Hide phone from public contact list" checkbox bound to `hidePhone`.
  - `src/lib/config-generator.ts`: `genContact()` emits `hidePhone: true,` only when true (never for `false`/absent).
  - `npm run build`: clean, 4 static routes (`/`, `/_not-found`, `/builder`, `/comp-card`), TypeScript passes.
  - `npm run lint`: 0 errors (pre-existing unrelated `Lookbook.tsx` `<img>` warning remains).
  - Zero new dependencies; zero API routes; stays fully client-side per static export constraint.

- [x] **Credits `featured` / `usageStatus`** (2027-01-01)
  - `src/types/portfolio.ts`: `Credit.featured?: boolean` and `Credit.usageStatus?: 'active' | 'expired'`, both optional and additive.
  - `src/components/sections/Credits.tsx`: `visible` list is stable-sorted so `featured === true` credits render first (within the active category tab too, since the sort runs after the category filter); unfeatured credits keep their original relative order. `CreditRow` renders a minimal accent "Featured" label next to the title (desktop and mobile) when `featured` is set, and a muted `StatusLabel` ("Active"/"Expired") next to `mediaUsage` on desktop and beneath it on mobile when `usageStatus` is set — no badges, no layout change when both fields are absent.
  - `src/components/dev/builder/sections/CreditsSection.tsx`: added a "Featured" checkbox and a "Usage status" select (`—` / `active` / `expired`) per credit row, next to the existing `watchUrl` input.
  - `src/lib/config-generator.ts`: `genCredits()` emits `featured: true,` and `usageStatus: "...",` lines only when set, matching the existing conditional `watchUrl`/`thumbnail` pattern.
  - `npm run build`: clean, 4 static routes (`/`, `/_not-found`, `/builder`, `/comp-card`), TypeScript passes.
  - `npm run lint`: 0 errors (pre-existing unrelated `Lookbook.tsx` `<img>` warning remains).
  - `npm run check:assets`: fails on pre-existing, unrelated issues only (missing `/images/og.jpg`, 31 placeholder images >500KB) — already tracked in Manual QA below; no new failures from this change.
  - Existing `site.config.ts` has no credit with `featured`/`usageStatus` set, so today's rendering and generated output are unchanged (acceptance check satisfied).

- [x] **Upgrade Phase 4A - Comp Card print layout** (2027-01-01)
  - `src/components/sections/CompCard.tsx`: client component rendering a single printable A4 comp card — header (avatar, name/stage name, tagline, stats via `dl`), photo grid (first 3 photos flattened across `albums` in config order), "Selected Credits" list (first 5 `credits` in config order: title/role/category/year), contact line; includes a `.no-print` fixed top bar ("← Back to portfolio" link + "Print / Save as PDF" button calling `window.print()`); all sections use `break-inside-avoid`.
  - `src/app/comp-card/page.tsx`: new public static route (not dev-gated, unlike `/builder`) rendering `<CompCard />`, with `metadata.robots = { index: false, follow: true }`.
  - `src/app/globals.css`: `.comp-card` (210mm × min-height 297mm, 12mm padding), `.comp-card-photo` (55mm×70mm), `.comp-card-photo-tile` (50mm height) for screen preview; full `@media print` block — `@page { size: A4 portrait; margin: 0; }`, hides `.no-print` (nav/buttons/ThemeStudio), forces all comp-card text/borders to `#000` and `.text-muted` to `#404040` (overrides theme CSS vars so printing stays ink-safe regardless of active theme preset), `print-color-adjust: exact`.
  - `src/components/sections/Hero.tsx`: added third CTA button "Comp Card / Print PDF" (`href="/comp-card"`) to the existing button row; removed the stale conditional wrapper around the row since this button is now unconditional.
  - `src/components/dev/ThemeStudio.tsx`: added `no-print` class to the fixed panel div so it's hidden in printed/print-preview output.
  - Selection logic ships without the full schema from `UPGRADE_PLAN.md` Phase 5b — first `MAX_PHOTOS=3` / first `MAX_CREDITS=5` in config order, hardcoded in `CompCard.tsx`. See Phase 4B below for the explicit pick-and-reorder schema that replaces this.
  - `npm run build`: clean, 4 static routes (`/`, `/_not-found`, `/builder`, `/comp-card`), TypeScript passes.
  - `npm run lint`: 0 errors (fixed one `<a>` → `next/link` `<Link>` in `CompCard.tsx`; pre-existing unrelated `Lookbook.tsx` `<img>` warning remains untouched).
  - Verified visually via local dev server screenshots of `/comp-card`: avatar, name, stats, 3-photo grid, 5 credits, contact line all render correctly. True print-media (`@media print`) rendering was reviewed by CSS/mm-unit inspection only — the available browser automation tools (`tabs.open`, `screenshot`, `evaluate`, `lighthouse`, `console`, `network.list`, `wait`, `back`) exposed no print-emulation or PDF-export capability, so an actual paginated-print screenshot (e.g. Chrome's "Print" preview / `page.pdf()`) was not taken. **Manual QA action**: open `/comp-card` and use the browser's Print dialog (or the page's own "Print / Save as PDF" button) to confirm it is exactly one A4 page with no overflow before shipping.
  - Zero new dependencies; zero API routes; stays fully client-side per static export constraint.

- [x] **Upgrade Phase 3 - Builder hardening: image optimizer + auto-save draft** (2027-01-01)
  - `src/lib/image-optimizer.ts`: canvas-based resize (max 1600px, aspect preserved) + re-encode to WebP (quality 0.82, strips EXIF); feature-detects WebP encoding and falls back to original format when unsupported; skips SVG/GIF untouched; returns before/after size info.
  - `src/lib/draft-store.ts`: debounced `localStorage` persistence for form state JSON; minimal IndexedDB wrapper (no library) for uploaded `File` objects keyed by target path.
  - `src/components/dev/builder/BuilderClient.tsx`: wires the optimizer into every upload path (avatar, credit thumbnails, album photos) behind an "Optimize uploaded images" toggle (unchecked keeps full resolution); autosaves config to the draft store on change; on mount, detects a leftover draft (via lazy `useState` initializer, not an effect, to avoid a render race) and shows a Restore draft / Discard banner; adds Undo last edit (history stack, capped at 20) and Reset/Clear buttons; clears the draft on successful Save or manual Discard; all object URLs still tracked in `objectUrlsRef` and revoked on replace/remove/unmount.
  - `src/components/dev/builder/ActionBar.tsx`: added `onSaved` callback, invoked after a successful Save to Project Folder, to clear the draft.
  - `src/components/dev/builder/sections/MetaSection.tsx`, `CreditsSection.tsx`, `AlbumsSection.tsx`: added optional size-readout labels ("X MB → Y KB (WEBP)") next to each image upload.
  - `npm run build`: clean, 0 TS/ESLint errors, 3 static routes (/, /_not-found, /builder).
  - Zero new dependencies; zero API routes; stays fully client-side per static export constraint.

- [x] **Upgrade Phase 2 - Showreel poster/facade** (2027-01-01)
  - `scripts/check-assets.mjs` + `npm run check:assets`: verifies image paths in `site.config.ts` with case-sensitive matching; warns on >500KB images, orphans, missing OG image; exits non-zero on failure.
  - `src/app/layout.tsx`: unconditional `metadataBase`, `openGraph.images` (1200x630), `twitter` summary_large_image.
  - `src/types/portfolio.ts`: `Showreel.posterImage?` (optional).
  - `src/lib/media.ts`: `getVideoThumbnailUrl` (YouTube `hqdefault.jpg`, null for Vimeo).
  - `src/components/sections/Showreel.tsx`: client-side video facade; iframe mounts only on click.
  - `src/app/builder/page.tsx`: `BuilderClient` lazy-loaded via `next/dynamic`; `robots: noindex, nofollow`.
  - `public/_headers`: immutable caching for `/_next/static/*`, `/images/*`; revalidate for HTML; basic security headers (no CSP, Permissions-Policy leaves autoplay/fullscreen delegation intact for embeds).
  - `public/robots.txt`: allow public pages, disallow `/builder`.
  - `npm run build`: clean, 3 static routes (/, /_not-found, /builder).
  - `npm run check:assets`: fails on `/images/og.jpg` missing and 31 images >500KB (content work pending).

- [x] **Phase 6 - /builder Dev-Only Form** (2026-12-31)
  - `jszip` installed (ships own types).
  - `src/lib/config-generator.ts`: `toSafeFilename`, `checkImageSizeWarning`, `generateSiteConfigCode`.
  - `src/components/dev/builder/sections/`: ThemeSection, MetaSection, ShowreelSection, CreditsSection, AlbumsSection, ContactSection.
  - `src/components/dev/builder/ActionBar.tsx`: Save to Project Folder (FSA), Copy, Download, Download ZIP.
  - `src/components/dev/builder/BuilderClient.tsx`: full form, image state, object URL lifecycle, dev guard, collapsible code preview.
  - `src/app/builder/page.tsx`: Server Component; `notFound()` in production; `/builder` prerendered as 404 in static export.
  - `src/components/dev/ThemeStudio.tsx`: added Open Builder link inside panel.
  - `HOW_TO_USE.md`: added section 7 (Thai) covering Builder workflow.
  - `npm run build`: clean, zero TS/ESLint errors, 3 static routes (/, /_not-found, /builder).

- [x] **Phase 5 - Final polish** (2026-12-31)
  - `src/components/dev/ThemeStudio.tsx`: WCAG 2.1 contrast checker, Contrast readout, ColorRow component, Advanced colors section.
  - `src/app/layout.tsx`: metadataBase, openGraph fields.
  - `src/app/globals.css`: prefers-reduced-motion guard.
  - `src/app/not-found.tsx`: minimal 404 server component.
  - `HOW_TO_USE.md`: created with Thai instructions.
  - `npm run build`: clean, 2 static routes (/, /_not-found).

- [x] **Phase 4 - Lookbook photo albums gallery** (2026-12-31)
  - `yet-another-react-lightbox` v3.33.3 installed.
  - `public/images/` created with 8 monochrome SVG placeholders.
  - `src/components/sections/Lookbook.tsx`: section with responsive grid, album tabs, lightbox.
  - `src/app/page.tsx`: Lookbook wired between Credits and ContactFooter.

- [x] **Phase 3 - Showreel and Credits sections** (2026-12-31)
  - `src/lib/media.ts`: `getVideoEmbedUrl` normalises YouTube/Vimeo URLs.
  - `src/components/sections/Showreel.tsx`: returns null for invalid URL.
  - `src/components/sections/Credits.tsx`: category tabs, responsive grid.

- [x] **Phase 2 - Core layout** (2026-12-31)
  - Header.tsx, Hero.tsx, ContactFooter.tsx, scroll-behavior: smooth.

- [x] **Phase 1 - Project scaffold and design system** (2026-12-31)
  - Next.js 16.5.3, Tailwind 4, TypeScript strict, static export.
  - `src/types/portfolio.ts`, `src/config/themes.ts`, `src/config/site.config.ts`.
  - `src/components/dev/ThemeStudio.tsx` initial version.
  - Four theme presets: Studio White, Warm Sand, Editorial Slate, Pure Dark.

## Manual QA steps before going live

- [ ] **Real photos**: replace all `*.svg` placeholder `src` values in `site.config.ts` with actual `.jpg`/`.webp` paths under `public/images/`.
- [ ] **Mobile Safari / iPad**: test anchor-link smooth scroll, lightbox tap gestures, nav dropdown.
- [ ] **Deploy `out/`**: set build command `npm run build` and publish directory `out`. Update `meta.url` first.
- [ ] **OG image**: add `public/images/og.jpg` (1200x630) and confirm path in `meta.ogImage`.
- [ ] **Comp card print check**: open `/comp-card` and print-preview (or PDF-export) it in an actual browser — confirm exactly one A4 page, no content cut off or pushed to page 2, and that `.no-print` elements (toolbar, nav, ThemeStudio) are absent from the printed output. Not yet verified with a real print-media render (see Phase 4A note above).

## Next Phase Notes — Upgrade Phase 4B (Comp Card data selection schema)

Source of truth: `UPGRADE_PLAN.md` Phase 5b (lines ~132–154), "Comp Card print-view data selection." Phase 4A shipped the print layout/route with a hardcoded first-N selection; 4B replaces that with an explicit, order-preserving schema so the user can choose exactly which photos/credits appear and in what order.

- **Schema** (`src/types/portfolio.ts`):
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
  Absent `compCard` must be a zero-behavior-change state — decide then whether `CompCard.tsx`/`/comp-card` should keep falling back to the current first-3/first-5 selection, or render nothing until a selection exists. `UPGRADE_PLAN.md`'s acceptance check ("`compCard` absent → no print route/section renders") implies the latter; reconcile this against Phase 4A's always-on `/comp-card` route before implementing.
- **`CompCard.tsx` rework**: resolve `photoRefs` against `albums[].photos[].src` and `creditIds` against `credits[].id`; skip any reference that no longer resolves (don't throw) so stale selections degrade gracefully after a photo/credit is deleted elsewhere in config. Replace the current `MAX_PHOTOS`/`MAX_CREDITS` first-N slice logic entirely.
- **Builder UI**: new `src/components/dev/builder/sections/CompCardSection.tsx` — reuses the existing photo/credit lists already held in `AlbumsSection`/`CreditsSection` state; needs a pick (checkbox/toggle) + reorder (drag-and-drop or up/down buttons) UI for both photo and credit lists, writing into `photoRefs`/`creditIds` arrays.
- **Config generator**: `src/lib/config-generator.ts` — add `genCompCard()` that emits the `compCard` block only when `photoRefs.length > 0` (mirrors the existing `hidePhone`-style "omit when falsy/empty" convention used elsewhere in the generator).
- **Acceptance checks to re-verify after implementing** (from `UPGRADE_PLAN.md`):
  - `compCard` absent → today's zero-change behavior (decide exactly what that means per the note above).
  - A `compCard` with N `photoRefs` in a chosen order renders those exact photos in that exact order, ignoring unreferenced photos.
  - A stale `photoRefs` entry (pointing at a deleted photo's `src`) is skipped without throwing.
  - Print view still conforms to the one-page A4 `@media print` rules already in place from Phase 4A — re-run the manual print check above after wiring in variable-length selections (today's layout was only visually tuned for 3 photos / 5 credits).

## Known Issues / Notes

- `Instagram` icon absent from installed lucide-react build; `AtSign` used in its place.
- Placeholder images use `.svg`; `images: { unoptimized: true }` handles them fine.
