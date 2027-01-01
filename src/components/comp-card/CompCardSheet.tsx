"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { CompCardRenderData, CropState } from "@/lib/comp-card/types";
import { DEFAULT_CROP } from "@/lib/comp-card/types";
import { paletteToCssVars } from "@/lib/comp-card/palettes";
import { classicLayout, hero3SubLayout, toPercent, type Rect } from "@/lib/comp-card/layouts";
import { computeImageDrawRect } from "@/lib/comp-card/crop-math";

interface Props {
  data: CompCardRenderData;
  className?: string;
}

type Stats = CompCardRenderData["stats"];
type Credits = CompCardRenderData["credits"];
type Contact = CompCardRenderData["contact"];

interface PhotoSlotProps {
  rect: Rect;
  src?: string;
  alt?: string;
  crop?: CropState;
}

/**
 * One photo slot. Positioned as a percentage of the full page (via
 * `toPercent`), then the <img> inside it is positioned as a percentage of
 * the slot itself, driven by `computeImageDrawRect` — both are ratios, so
 * they hold at any actual render size (on-screen preview or printed mm).
 */
function PhotoSlot({ rect, src, alt, crop = DEFAULT_CROP }: PhotoSlotProps) {
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  // Static export pre-renders this <img> with its final `src` already in the
  // initial HTML, so the browser can finish loading it (from the HTML parse,
  // or cache) before React hydrates and attaches `onLoad` — which then never
  // fires, leaving `dims` null forever and the slot stuck on the uncropped
  // cover fallback below. `.complete` catches that case on mount/src change;
  // `onLoad` still covers a genuinely fresh (not-yet-loaded) image.
  useEffect(() => {
    setDims(null);
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setDims({ w: img.naturalWidth, h: img.naturalHeight });
    }
  }, [src]);

  const draw = dims ? computeImageDrawRect(rect.w, rect.h, dims.w, dims.h, crop) : null;

  return (
    <div
      style={{
        position: "absolute",
        ...toPercent(rect),
        overflow: "hidden",
        border: "1px solid var(--cc-line)",
        background: "var(--cc-bg)",
      }}
    >
      {src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={imgRef}
          src={src}
          alt={alt ?? ""}
          onLoad={(e) =>
            setDims({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })
          }
          style={
            draw
              ? {
                  position: "absolute",
                  left: `${(draw.left / rect.w) * 100}%`,
                  top: `${(draw.top / rect.h) * 100}%`,
                  width: `${(draw.drawW / rect.w) * 100}%`,
                  height: `${(draw.drawH / rect.h) * 100}%`,
                  maxWidth: "none",
                }
              : { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }
          }
        />
      )}
    </div>
  );
}

function StatsBlock({ stats }: { stats: Stats }) {
  if (stats.length === 0) return null;
  return (
    <dl
      className="mt-1 grid grid-cols-2 gap-x-5 gap-y-3 border-t pt-4 text-xs leading-relaxed"
      style={{ borderColor: "var(--cc-line)" }}
    >
      {stats.map(({ label, value }) => (
        <div key={label}>
          <dt style={{ color: "var(--cc-muted)" }}>{label}</dt>
          <dd style={{ color: "var(--cc-ink)" }}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function CreditsBlock({ credits }: { credits: Credits }) {
  if (credits.length === 0) return null;
  return (
    <div className="flex flex-col gap-2.5 min-h-0">
      <h2 className="text-xs font-medium uppercase tracking-wide" style={{ color: "var(--cc-muted)" }}>
        Selected Credits
      </h2>
      <ul className="flex flex-col gap-2.5 text-xs leading-relaxed">
        {credits.map((credit) => (
          <li
            key={credit.id}
            className="flex items-baseline justify-between gap-3 border-b pb-2"
            style={{ borderColor: "var(--cc-line)" }}
          >
            <span style={{ color: "var(--cc-ink)" }}>
              {credit.title}
              {credit.role && <span style={{ color: "var(--cc-muted)" }}> — {credit.role}</span>}
            </span>
            <span className="shrink-0" style={{ color: "var(--cc-muted)" }}>
              {credit.category} · {credit.year}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ContactBlock({ contact, className }: { contact: Contact; className?: string }) {
  if (contact.length === 0) return null;
  return (
    <div
      className={`flex flex-wrap gap-x-5 gap-y-1 border-t pt-4 text-xs ${className ?? ""}`}
      style={{ borderColor: "var(--cc-line)", color: "var(--cc-muted)" }}
    >
      {contact.map((c) => (
        <span key={c.label}>{c.value}</span>
      ))}
    </div>
  );
}

interface SheetContentProps {
  name: string;
  stageName?: string;
  tagline?: string;
  stats: Stats;
  photos: CompCardRenderData["photos"];
  credits: Credits;
  contact: Contact;
}

function ClassicSheet({ name, stageName, tagline, stats, photos, credits, contact }: SheetContentProps) {
  const allBodyPhotos = photos.slice(1); // photos[0] is the avatar/header portrait
  const layout = classicLayout(Math.max(1, allBodyPhotos.length));
  const bodyPhotos = allBodyPhotos.slice(0, layout.photoSlots.length);

  return (
    <>
      <PhotoSlot rect={layout.avatar} src={photos[0]?.src} alt={photos[0]?.alt} crop={photos[0]?.crop} />
      <div
        style={{ position: "absolute", ...toPercent(layout.header) }}
        className="flex flex-col justify-center gap-1.5"
      >
        <h1 className="text-3xl font-semibold tracking-tight">{name}</h1>
        {stageName && <p className="text-base" style={{ color: "var(--cc-muted)" }}>{stageName}</p>}
        {tagline && <p className="text-sm" style={{ color: "var(--cc-muted)" }}>{tagline}</p>}
        <StatsBlock stats={stats} />
      </div>
      {bodyPhotos.map((photo, i) => (
        <PhotoSlot key={photo.slotId} rect={layout.photoSlots[i]} src={photo.src} alt={photo.alt} crop={photo.crop} />
      ))}
      {(credits.length > 0 || contact.length > 0) && (
        <div
          style={{ position: "absolute", ...toPercent(layout.bottomZone) }}
          className="flex flex-col justify-between gap-4 overflow-hidden"
        >
          <CreditsBlock credits={credits} />
          <ContactBlock contact={contact} className="mt-auto" />
        </div>
      )}
    </>
  );
}

function Hero3SubSheet({ name, stageName, tagline, stats, photos, credits, contact }: SheetContentProps) {
  const layout = hero3SubLayout(photos.length);
  const renderedPhotos = photos.slice(0, layout.photoSlots.length);

  return (
    <>
      {renderedPhotos.map((photo, i) => (
        <PhotoSlot key={photo.slotId} rect={layout.photoSlots[i]} src={photo.src} alt={photo.alt} crop={photo.crop} />
      ))}
      <div
        style={{ position: "absolute", ...toPercent(layout.infoZone) }}
        className="flex flex-col justify-between gap-3 overflow-hidden"
      >
        <div className="flex flex-col gap-1.5">
          <h1 className="text-2xl font-semibold tracking-tight">{name}</h1>
          {stageName && <p className="text-sm" style={{ color: "var(--cc-muted)" }}>{stageName}</p>}
          {tagline && <p className="text-xs" style={{ color: "var(--cc-muted)" }}>{tagline}</p>}
          <StatsBlock stats={stats} />
        </div>
        <CreditsBlock credits={credits} />
        <ContactBlock contact={contact} />
      </div>
    </>
  );
}

/**
 * Reusable Comp Card renderer. Given fully-resolved `CompCardRenderData`,
 * draws either the `classic` or `hero-3sub` template using the shared
 * geometry (layouts.ts), palette (palettes.ts), and crop math (crop-math.ts)
 * — so the print route, a future authoring preview, and any future export
 * path can all mount this same component and stay pixel-identical.
 */
export default function CompCardSheet({ data, className }: Props) {
  const { template, colorMode, name, stageName, tagline, stats, photos, credits, contact } = data;
  const showStageName = !!stageName && stageName !== name;
  const cssVars = paletteToCssVars(colorMode) as CSSProperties;

  const contentProps: SheetContentProps = {
    name,
    stageName: showStageName ? stageName : undefined,
    tagline,
    stats,
    photos,
    credits,
    contact,
  };

  return (
    <div
      className={`comp-card-sheet ${className ?? ""}`}
      style={{ ...cssVars, background: "var(--cc-bg)", color: "var(--cc-ink)" }}
    >
      {template === "classic" ? <ClassicSheet {...contentProps} /> : <Hero3SubSheet {...contentProps} />}
    </div>
  );
}
