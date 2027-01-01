import type { Metadata } from "next";
import { siteConfig } from "@/config/site.config";
import CompCard from "@/components/sections/CompCard";

// Printable utility page, not meant to rank in search — same spirit as the
// /builder route's noindex, for a different reason (thin/duplicate content).
export const metadata: Metadata = {
  title: `Comp Card — ${siteConfig.profile.stageName || siteConfig.profile.name}`,
  robots: { index: false, follow: true },
};

export default function CompCardPage() {
  return <CompCard />;
}
