import type { Metadata } from "next";
import {
  Anuphan,
  IBM_Plex_Sans_Thai,
  Inter,
  Noto_Serif_Thai,
  Playfair_Display,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { siteConfig } from "@/config/site.config";
import { resolveThemeVars } from "@/config/themes";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const plexThai = IBM_Plex_Sans_Thai({
  weight: ["400", "500", "600", "700"],
  subsets: ["thai", "latin"],
  variable: "--font-plex-thai",
  display: "swap",
});

// Editorial Serif and Clean Grotesk font-pairing presets (Upgrade Phase 5).
// All are variable fonts, so no `weight` is specified — next/font loads a
// single variable-font file covering the full weight range, which is the
// smallest payload for the weights Tailwind utilities (font-medium,
// font-semibold, …) already rely on elsewhere in the app. Fonts must be
// loaded unconditionally at module scope; `resolveThemeVars` selects which
// pairing's CSS variables are actually used via `--font-sans`/`--font-thai`.
const notoSerifThai = Noto_Serif_Thai({
  subsets: ["thai", "latin"],
  variable: "--font-noto-serif-thai",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  display: "swap",
});

const anuphan = Anuphan({
  subsets: ["thai", "latin"],
  variable: "--font-anuphan",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: siteConfig.meta.title,
  description: siteConfig.meta.description,
  metadataBase: new URL(siteConfig.meta.url || "https://example.com"),
  openGraph: {
    title: siteConfig.meta.title,
    description: siteConfig.meta.description,
    type: "website",
    ...(siteConfig.meta.url ? { url: siteConfig.meta.url } : {}),
    ...(siteConfig.meta.ogImage
      ? { images: [{ url: siteConfig.meta.ogImage, width: 1200, height: 630 }] }
      : {}),
  },
  twitter: {
    card: "summary_large_image",
    title: siteConfig.meta.title,
    description: siteConfig.meta.description,
    ...(siteConfig.meta.ogImage ? { images: [siteConfig.meta.ogImage] } : {}),
  },
};

const themeVars = resolveThemeVars(siteConfig.theme);

const showStudio =
  process.env.NODE_ENV === "development" ||
  process.env.NEXT_PUBLIC_THEME_STUDIO === "true";

export default async function RootLayout({
  children,
}: LayoutProps<"/">) {
  let ThemeStudio = null;
  if (showStudio) {
    const mod = await import("@/components/dev/ThemeStudio");
    ThemeStudio = mod.default;
  }
  return (
    <html
      lang="en"
      style={themeVars as React.CSSProperties}
      className={`${inter.variable} ${plexThai.variable} ${notoSerifThai.variable} ${playfair.variable} ${anuphan.variable} ${plusJakarta.variable} h-full antialiased scroll-smooth`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        {ThemeStudio ? <ThemeStudio /> : null}
      </body>
    </html>
  );
}
