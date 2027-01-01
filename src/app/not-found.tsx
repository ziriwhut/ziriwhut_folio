import Link from "next/link";
import { siteConfig } from "@/config/site.config";

export const metadata = {
  title: "Page Not Found",
};

export default function NotFound() {
  const displayName =
    siteConfig.profile.stageName || siteConfig.profile.name;
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-start justify-center gap-4 px-6 py-24 sm:px-10">
      <p className="text-xs uppercase tracking-wide text-muted">404</p>
      <h1 className="text-3xl font-semibold text-ink break-words">
        Page not found
      </h1>
      <p className="max-w-md text-sm text-muted break-words">
        The page you are looking for does not exist or has been moved.
      </p>
      <Link
        href="/"
        className="border border-accent px-4 py-2 text-sm text-accent rounded-theme transition-colors hover:bg-accent hover:text-bg"
      >
        Back to {displayName}&rsquo;s portfolio
      </Link>
    </main>
  );
}
