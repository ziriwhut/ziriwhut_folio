"use client";

import type { ThemeConfig, ThemePresetName, Radius } from "@/types/portfolio";
import {
  COLOR_KEYS,
  RADIUS_VALUES,
  THEME_PRESETS,
  resolveThemeColors,
} from "@/config/themes";

type ColorKey = (typeof COLOR_KEYS)[number];
const RADIUS_OPTIONS: Radius[] = ["sharp", "subtle", "soft"];

const COLOR_LABELS: Record<ColorKey, string> = {
  bg: "Background",
  surface: "Surface",
  text: "Text",
  muted: "Muted",
  accent: "Accent",
  border: "Border",
};

interface Props {
  theme: ThemeConfig;
  onChange: (theme: ThemeConfig) => void;
}

export default function ThemeSection({ theme, onChange }: Props) {
  const resolved = resolveThemeColors(theme);

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-2">
        <h3 className="text-xs uppercase tracking-wide text-muted">Preset</h3>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(THEME_PRESETS) as ThemePresetName[]).map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => onChange({ ...theme, preset: name })}
              aria-pressed={theme.preset === name}
              className={`border px-2 py-1.5 text-left text-sm rounded-theme ${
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
        <h3 className="text-xs uppercase tracking-wide text-muted">
          Color overrides
        </h3>
        <div className="flex gap-2 mb-1">
          {COLOR_KEYS.map((key) => (
            <span
              key={key}
              title={COLOR_LABELS[key]}
              className="h-5 w-5 rounded-full border border-line flex-shrink-0"
              style={{ background: resolved[key] }}
            />
          ))}
        </div>
        {COLOR_KEYS.map((key) => (
          <div key={key} className="flex items-center justify-between gap-2">
            <span className="text-sm text-ink w-24 flex-shrink-0">
              {COLOR_LABELS[key]}
            </span>
            <span className="flex items-center gap-2">
              <input
                type="text"
                value={theme[key] ?? resolved[key]}
                onChange={(e) =>
                  onChange({ ...theme, [key]: e.target.value })
                }
                aria-label={`${COLOR_LABELS[key]} hex`}
                className="w-24 border border-line bg-bg px-1.5 py-1 text-xs rounded-theme"
              />
              <input
                type="color"
                value={resolved[key]}
                onChange={(e) =>
                  onChange({ ...theme, [key]: e.target.value })
                }
                aria-label={`${COLOR_LABELS[key]} picker`}
                className="h-7 w-7 cursor-pointer border border-line bg-bg p-0.5 rounded-theme"
              />
            </span>
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-xs uppercase tracking-wide text-muted">Radius</h3>
        <div className="grid grid-cols-3 gap-2">
          {RADIUS_OPTIONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => onChange({ ...theme, radius: r })}
              aria-pressed={theme.radius === r}
              className={`border px-2 py-1.5 text-sm rounded-theme ${
                theme.radius === r
                  ? "border-accent text-accent"
                  : "border-line text-ink"
              }`}
              style={{ borderRadius: RADIUS_VALUES[r] }}
            >
              {r}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
