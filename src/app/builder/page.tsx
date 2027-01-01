import type { Metadata } from "next";
import { notFound } from "next/navigation";
import dynamic from "next/dynamic";

// noindex in case a static host ever serves this route with a 200.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

const isBuilderEnabled =
  process.env.NODE_ENV === "development" ||
  process.env.NEXT_PUBLIC_THEME_STUDIO === "true";

// Lazy-loaded so BuilderClient (and jszip) live in their own chunk,
// never pulled into this route's main bundle when the guard above is false.
const BuilderClient = dynamic(
  () => import("@/components/dev/builder/BuilderClient"),
);

// At build time NODE_ENV === 'production', so notFound() runs and
// BuilderClient is never rendered: the static export emits /builder as 404.
export default function BuilderPage() {
  if (!isBuilderEnabled) {
    notFound();
  }

  return <BuilderClient />;
}
