import type {
  FontPreset,
  Radius,
  ThemeColors,
  ThemeConfig,
  ThemePresetName,
} from "@/types/portfolio";

export const RADIUS_VALUES: Record<Radius, string> = {
  sharp: "0px",
  subtle: "4px",
  soft: "12px",
};

export const COLOR_KEYS = [
  "bg",
  "surface",
  "text",
  "muted",
  "accent",
  "border",
] as const;

export interface FontPresetDef {
  label: string;
  /** `font-family` stack for Latin-first text (e.g. `--font-sans`). */
  sans: string;
  /** `font-family` stack for Thai-first text (e.g. `--font-thai`). */
  thai: string;
}

// Each pairing's font files are loaded unconditionally at module scope in
// `src/app/layout.tsx` (Next.js can't load `next/font/google` fonts
// conditionally at runtime) — these stacks just select which already-loaded
// CSS variable wins. "modern-sans" reproduces today's Inter/IBM Plex Sans
// Thai pairing exactly, so the default (fontPreset absent) is a no-op.
export const FONT_PRESETS: Record<FontPreset, FontPresetDef> = {
  "modern-sans": {
    label: "Modern Sans",
    sans: "var(--font-inter), var(--font-plex-thai), ui-sans-serif, system-ui, sans-serif",
    thai: "var(--font-plex-thai), var(--font-inter), ui-sans-serif, system-ui, sans-serif",
  },
  "editorial-serif": {
    label: "Editorial Serif",
    sans: "var(--font-playfair), var(--font-noto-serif-thai), ui-serif, Georgia, serif",
    thai: "var(--font-noto-serif-thai), var(--font-playfair), ui-serif, Georgia, serif",
  },
  "clean-grotesk": {
    label: "Clean Grotesk",
    sans: "var(--font-plus-jakarta), var(--font-anuphan), ui-sans-serif, system-ui, sans-serif",
    thai: "var(--font-anuphan), var(--font-plus-jakarta), ui-sans-serif, system-ui, sans-serif",
  },
};

export interface ThemePreset {
  label: string;
  colors: ThemeColors;
}

export const THEME_PRESETS: Record<ThemePresetName, ThemePreset> = {
  "studio-white": {
    label: "Studio White",
    colors: {
      bg: "#ffffff",
      surface: "#f6f6f4",
      text: "#1a1a1a",
      muted: "#6f6f6f",
      accent: "#1f1f1f",
      border: "#e4e4e1",
    },
  },
  "warm-sand": {
    label: "Warm Sand",
    colors: {
      bg: "#f5efe4",
      surface: "#faf6ee",
      text: "#2b2419",
      muted: "#8a7c66",
      accent: "#a3542b",
      border: "#e3d9c6",
    },
  },
  "editorial-slate": {
    label: "Editorial Slate",
    colors: {
      bg: "#f3f4f6",
      surface: "#ffffff",
      text: "#1f2937",
      muted: "#6b7280",
      accent: "#2f5d62",
      border: "#d8dde3",
    },
  },
  "pure-dark": {
    label: "Pure Dark",
    colors: {
      bg: "#0e0e0e",
      surface: "#181818",
      text: "#f2f2f2",
      muted: "#9c9c9c",
      accent: "#cfa86b",
      border: "#2a2a2a",
    },
  },
};

export function resolveThemeColors(theme: ThemeConfig): ThemeColors {
  const colors = { ...THEME_PRESETS[theme.preset].colors };
  for (const key of COLOR_KEYS) {
    const override = theme[key];
    if (override) colors[key] = override;
  }
  return colors;
}

export function resolveThemeVars(theme: ThemeConfig): Record<string, string> {
  const colors = resolveThemeColors(theme);
  const fonts = FONT_PRESETS[theme.fontPreset ?? "modern-sans"];
  return {
    "--bg": colors.bg,
    "--surface": colors.surface,
    "--text": colors.text,
    "--muted": colors.muted,
    "--accent": colors.accent,
    "--border": colors.border,
    "--radius": RADIUS_VALUES[theme.radius],
    "--font-sans": fonts.sans,
    "--font-thai": fonts.thai,
  };
}
