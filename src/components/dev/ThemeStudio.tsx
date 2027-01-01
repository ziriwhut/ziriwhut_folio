"use client";

import { useEffect, useState } from "react";
import { Check, ChevronDown, Copy, Palette, RotateCcw } from "lucide-react";
import { siteConfig } from "@/config/site.config";
import {
  COLOR_KEYS,
  FONT_PRESETS,
  RADIUS_VALUES,
  THEME_PRESETS,
  resolveThemeColors,
  resolveThemeVars,
} from "@/config/themes";
import type { FontPreset, Radius, ThemeConfig, ThemePresetName } from "@/types/portfolio";

const studioEnabled =
  process.env.NODE_ENV === "development" ||
  process.env.NEXT_PUBLIC_THEME_STUDIO === "true";

const PICKER_KEYS = ["bg", "surface", "text", "accent"] as const;
type PickerKey = (typeof PICKER_KEYS)[number];

const ADVANCED_KEYS = ["muted", "border"] as const;
type AdvancedKey = (typeof ADVANCED_KEYS)[number];

const PICKER_LABELS: Record<PickerKey, string> = {
  bg: "Background",
  surface: "Surface",
  text: "Text",
  accent: "Accent",
};

const ADVANCED_LABELS: Record<AdvancedKey, string> = {
  muted: "Muted",
  border: "Border",
};

const RADIUS_OPTIONS: Radius[] = ["sharp", "subtle", "soft"];

const FONT_OPTIONS = Object.keys(FONT_PRESETS) as FontPreset[];

/** sRGB channel (0–255) → linear light value. */
function channelLuminance(c: number): number {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/** Parses a 3- or 6-digit hex string to { r, g, b }, or null on bad input. */
function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const h = hex.replace(/^#/, "");
  if (h.length === 3) {
    const r = parseInt(h[0] + h[0], 16);
    const g = parseInt(h[1] + h[1], 16);
    const b = parseInt(h[2] + h[2], 16);
    return isNaN(r) || isNaN(g) || isNaN(b) ? null : { r, g, b };
  }
  if (h.length === 6) {
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return isNaN(r) || isNaN(g) || isNaN(b) ? null : { r, g, b };
  }
  return null;
}

/** WCAG 2.1 relative luminance for a hex color; null for invalid input. */
function relativeLuminance(hex: string): number | null {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  return (
    0.2126 * channelLuminance(rgb.r) +
    0.7152 * channelLuminance(rgb.g) +
    0.0722 * channelLuminance(rgb.b)
  );
}

/** WCAG 2.1 contrast ratio between two hex colors; null for invalid input. */
function contrastRatio(hex1: string, hex2: string): number | null {
  const l1 = relativeLuminance(hex1);
  const l2 = relativeLuminance(hex2);
  if (l1 === null || l2 === null) return null;
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

type ContrastResult = { ratio: number; pass: boolean } | null;

function computeContrast(
  colors: ReturnType<typeof resolveThemeColors>,
  thresholds: { text: number; muted: number }
): { textOnBg: ContrastResult; mutedOnBg: ContrastResult } {
  const tr = contrastRatio(colors.text, colors.bg);
  const mr = contrastRatio(colors.muted, colors.bg);
  return {
    textOnBg: tr !== null ? { ratio: tr, pass: tr >= thresholds.text } : null,
    mutedOnBg: mr !== null ? { ratio: mr, pass: mr >= thresholds.muted } : null,
  };
}

function buildSnippet(theme: ThemeConfig): string {
  const lines = [`  preset: "${theme.preset}",`];
  for (const key of COLOR_KEYS) {
    const override = theme[key];
    if (override) lines.push(`  ${key}: "${override}",`);
  }
  lines.push(`  radius: "${theme.radius}",`);
  if (theme.fontPreset) lines.push(`  fontPreset: "${theme.fontPreset}",`);
  return `theme: {\n${lines.join("\n")}\n}`;
}

function ColorRow({
  label,
  colorKey,
  theme,
  resolved,
  onChange,
}: {
  label: string;
  colorKey: PickerKey | AdvancedKey;
  theme: ThemeConfig;
  resolved: ReturnType<typeof resolveThemeColors>;
  onChange: (key: PickerKey | AdvancedKey, value: string) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 text-ink">
      <span>{label}</span>
      <span className="flex items-center gap-2">
        <input
          type="text"
          value={theme[colorKey] ?? resolved[colorKey]}
          onChange={(e) => onChange(colorKey, e.target.value)}
          aria-label={`${label} hex value`}
          className="w-24 border border-line bg-bg px-1.5 py-1 text-xs rounded-theme"
        />
        <input
          type="color"
          value={resolved[colorKey]}
          onChange={(e) => onChange(colorKey, e.target.value)}
          aria-label={`${label} color picker`}
          className="h-7 w-7 cursor-pointer border border-line bg-bg p-0.5 rounded-theme"
        />
      </span>
    </div>
  );
}

export default function ThemeStudio() {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeConfig>({ ...siteConfig.theme });
  const [copied, setCopied] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    for (const [key, value] of Object.entries(resolveThemeVars(theme))) {
      root.style.setProperty(key, value);
    }
  }, [theme]);

  if (!studioEnabled) return null;

  const resolved = resolveThemeColors(theme);
  const contrast = computeContrast(resolved, { text: 4.5, muted: 3.0 });

  const selectPreset = (preset: ThemePresetName) =>
    setTheme({ preset, radius: theme.radius, fontPreset: theme.fontPreset });

  const setColor = (key: PickerKey | AdvancedKey, value: string) =>
    setTheme({ ...theme, [key]: value });

  const setRadius = (radius: Radius) => setTheme({ ...theme, radius });

  const setFontPreset = (fontPreset: FontPreset) =>
    setTheme({ ...theme, fontPreset });

  const reset = () => setTheme({ ...siteConfig.theme });

  const copySnippet = async () => {
    await navigator.clipboard.writeText(buildSnippet(theme));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="no-print fixed bottom-4 right-4 z-50 w-72 font-sans text-sm">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="theme-studio-panel"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-2 border border-line bg-surface px-3 py-2 text-ink rounded-theme"
      >
        <span className="flex items-center gap-2">
          <Palette className="h-4 w-4" aria-hidden="true" />
          Theme Studio
        </span>
        <ChevronDown
          className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>
      {open ? (
        <div
          id="theme-studio-panel"
          className="mt-2 flex flex-col gap-4 border border-line bg-surface p-3 rounded-theme"
        >
          <section className="flex flex-col gap-2">
            <h2 className="text-xs uppercase tracking-wide text-muted">
              Preset
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(THEME_PRESETS) as ThemePresetName[]).map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => selectPreset(name)}
                  aria-pressed={theme.preset === name}
                  className={`border px-2 py-1.5 text-left rounded-theme ${
                    theme.preset === name
                      ? "border-accent text-accent"
                      : "border-line text-ink"
                  }`}
                >
                  {THEME_PRESETS[name].label}
                </button>
              ))}
            </div>
          </section>



          <section className="flex flex-col gap-2">
            <h2 className="text-xs uppercase tracking-wide text-muted">
              Colors
            </h2>
            {PICKER_KEYS.map((key) => (
              <ColorRow
                key={key}
                label={PICKER_LABELS[key]}
                colorKey={key}
                theme={theme}
                resolved={resolved}
                onChange={setColor}
              />
            ))}
          </section>

          <section className="flex flex-col gap-2">
            <button
              type="button"
              aria-expanded={advancedOpen}
              onClick={() => setAdvancedOpen((v) => !v)}
              className="flex items-center gap-1 text-xs uppercase tracking-wide text-muted"
            >
              <ChevronDown
                className={`h-3 w-3 transition-transform ${advancedOpen ? "rotate-180" : ""}`}
                aria-hidden="true"
              />
              Advanced colors
            </button>
            {advancedOpen ? (
              <div className="flex flex-col gap-2">
                {ADVANCED_KEYS.map((key) => (
                  <ColorRow
                    key={key}
                    label={ADVANCED_LABELS[key]}
                    colorKey={key}
                    theme={theme}
                    resolved={resolved}
                    onChange={setColor}
                  />
                ))}
              </div>
            ) : null}
          </section>

          <section className="flex flex-col gap-1.5 border-t border-line pt-3">
            <h2 className="text-xs uppercase tracking-wide text-muted">
              Contrast
            </h2>
            {contrast.textOnBg !== null ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-ink">Text / BG</span>
                <span
                  className="text-xs font-medium"
                  style={{
                    color: contrast.textOnBg.pass ? "#2d7a2d" : "#b94c0a",
                  }}
                >
                  {contrast.textOnBg.ratio.toFixed(2)}:1
                  {contrast.textOnBg.pass ? " ✓" : " — below 4.5:1"}
                </span>
              </div>
            ) : null}
            {contrast.mutedOnBg !== null ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-ink">Muted / BG</span>
                <span
                  className="text-xs font-medium"
                  style={{
                    color: contrast.mutedOnBg.pass ? "#2d7a2d" : "#b94c0a",
                  }}
                >
                  {contrast.mutedOnBg.ratio.toFixed(2)}:1
                  {contrast.mutedOnBg.pass ? " ✓" : " — below 3.0:1"}
                </span>
              </div>
            ) : null}
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-xs uppercase tracking-wide text-muted">
              Radius
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {RADIUS_OPTIONS.map((radius) => (
                <button
                  key={radius}
                  type="button"
                  onClick={() => setRadius(radius)}
                  aria-pressed={theme.radius === radius}
                  className={`border px-2 py-1.5 rounded-theme ${
                    theme.radius === radius
                      ? "border-accent text-accent"
                      : "border-line text-ink"
                  }`}
                  style={{ borderRadius: RADIUS_VALUES[radius] }}
                >
                  {radius}
                </button>
              ))}
            </div>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-xs uppercase tracking-wide text-muted">
              Font pairing
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {FONT_OPTIONS.map((preset) => {
                const active = (theme.fontPreset ?? "modern-sans") === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setFontPreset(preset)}
                    aria-pressed={active}
                    className={`border px-2 py-1.5 text-xs leading-tight rounded-theme ${
                      active
                        ? "border-accent text-accent"
                        : "border-line text-ink"
                    }`}
                  >
                    {FONT_PRESETS[preset].label}
                  </button>
                );
              })}
            </div>
          </section>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={copySnippet}
              className="flex flex-1 items-center justify-center gap-2 bg-accent px-2 py-1.5 text-bg rounded-theme"
            >
              {copied ? (
                <Check className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              {copied ? "Copied" : "Copy Theme Config"}
            </button>
            <button
              type="button"
              onClick={reset}
              aria-label="Reset theme to site config"
              className="flex items-center justify-center border border-line px-2 py-1.5 text-ink rounded-theme"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <a
            href="/builder"
            className="flex w-full items-center justify-center border border-line px-2 py-1.5 text-sm text-ink rounded-theme"
          >
            Open Builder
          </a>
        </div>
      ) : null}
    </div>
  );
}
