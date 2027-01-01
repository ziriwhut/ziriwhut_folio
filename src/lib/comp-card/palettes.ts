import type { CompCardColorMode } from "./types";

export interface CompCardPalette {
  bg: string;
  ink: string;
  muted: string;
  line: string;
}

/**
 * Studio White / Studio Black — deliberately independent of the portfolio's
 * six theme tokens (--bg/--surface/--text/--muted/--accent/--border). The
 * Comp Card is a printable artifact that must stay legible regardless of the
 * active site theme, the same precedent as the ink-safe override already
 * shipped for the v1 print CSS in globals.css.
 */
export const PALETTES: Record<CompCardColorMode, CompCardPalette> = {
  light: { bg: "#ffffff", ink: "#000000", muted: "#404040", line: "#000000" },
  dark: { bg: "#000000", ink: "#ffffff", muted: "#bfbfbf", line: "#ffffff" },
};

export function getPalette(mode: CompCardColorMode): CompCardPalette {
  return PALETTES[mode];
}

/**
 * CSS custom-property map for a palette, spread into the sheet root's inline
 * `style`. CompCardSheet's own markup reads these same `--cc-*` variables, so
 * a future Canvas 2D exporter can pull the identical hex values from
 * `getPalette()` without re-deriving anything from computed DOM styles.
 */
export function paletteToCssVars(mode: CompCardColorMode): Record<string, string> {
  const p = getPalette(mode);
  return {
    "--cc-bg": p.bg,
    "--cc-ink": p.ink,
    "--cc-muted": p.muted,
    "--cc-line": p.line,
  };
}
