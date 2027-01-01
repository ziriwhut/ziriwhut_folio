import type { Metadata } from "next";
import CreateClient from "@/components/comp-card/CreateClient";

// Public, zero-storage authoring tool — not meant to rank in search, same
// spirit as /comp-card's own noindex (thin/duplicate content; this page has
// no canonical content of its own, only a UI for building a one-off export).
export const metadata: Metadata = {
  title: "สร้าง Comp Card",
  robots: { index: false, follow: true },
};

export default function CreateCompCardPage() {
  return <CreateClient />;
}
