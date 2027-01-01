'use client';

import { useState } from 'react';
import Image from 'next/image';
import { ExternalLink } from 'lucide-react';
import { siteConfig } from '@/config/site.config';
import type { Credit } from '@/types/portfolio';

const { credits } = siteConfig;

const categories = [...new Set(credits.map((c) => c.category))];
const hasThumbnails = credits.some((c) => c.thumbnail);

function StatusLabel({ usageStatus }: { usageStatus: Credit["usageStatus"] }) {
  if (!usageStatus) return null;
  return (
    <span className="text-[11px] uppercase tracking-wide text-muted/70">
      {usageStatus === "active" ? "Active" : "Expired"}
    </span>
  );
}

function CreditRow({ credit }: { credit: Credit }) {
  const {
    title,
    role,
    year,
    clientOrProduction,
    mediaUsage,
    watchUrl,
    thumbnail,
    featured,
    usageStatus,
  } = credit;

  return (
    <li className="border-b border-line py-5">
      {/* Desktop / iPad: aligned columns shared with every other row. */}
      <div className="hidden items-start gap-6 md:grid md:grid-cols-[auto_3.5rem_minmax(0,3fr)_minmax(0,2fr)_minmax(0,1.5fr)_2rem]">
        {hasThumbnails ? (
          thumbnail ? (
            <div className="relative h-16 w-16 overflow-hidden rounded-theme border border-line">
              <Image
                src={thumbnail}
                alt=""
                fill
                className="object-cover"
                sizes="64px"
              />
            </div>
          ) : (
            <span aria-hidden="true" />
          )
        ) : null}

        <span className="pt-0.5 text-sm tabular-nums text-muted">{year}</span>

        <span className="min-w-0">
          <span className="flex items-center gap-1.5">
            <span className="block text-sm font-medium text-ink">{title}</span>
            {featured ? (
              <span className="shrink-0 text-[10px] font-medium uppercase tracking-wide text-accent">
                Featured
              </span>
            ) : null}
          </span>
          {clientOrProduction ? (
            <span className="mt-0.5 block text-xs text-muted">
              {clientOrProduction}
            </span>
          ) : null}
        </span>

        <span className="pt-0.5 text-sm text-ink">{role}</span>
        <span className="pt-0.5 flex flex-wrap items-baseline gap-x-2 text-sm text-muted">
          {mediaUsage}
          <StatusLabel usageStatus={usageStatus} />
        </span>

        {watchUrl ? (
          <a
            href={watchUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Watch ${title}`}
            className="mt-0.5 inline-flex text-muted transition-colors hover:text-ink"
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        ) : null}
      </div>

      {/* Mobile: stacked with micro-labels, zero horizontal overflow. */}
      <div className="md:hidden">
        <div className="flex items-baseline justify-between gap-4">
          <span className="flex items-center gap-1.5">
            <h3 className="text-sm font-medium text-ink">{title}</h3>
            {featured ? (
              <span className="shrink-0 text-[10px] font-medium uppercase tracking-wide text-accent">
                Featured
              </span>
            ) : null}
          </span>
          <span className="shrink-0 text-xs tabular-nums text-muted">
            {year}
          </span>
        </div>
        {clientOrProduction ? (
          <p className="mt-0.5 text-xs text-muted">{clientOrProduction}</p>
        ) : null}
        <p className="mt-2 text-xs text-muted">
          <span className="text-muted">Role — </span>
          <span className="text-ink">{role}</span>
        </p>
        {mediaUsage ? (
          <p className="mt-1 text-xs text-muted">{mediaUsage}</p>
        ) : null}
        {usageStatus ? (
          <p className="mt-0.5">
            <StatusLabel usageStatus={usageStatus} />
          </p>
        ) : null}
        {thumbnail ? (
          <div className="relative mt-3 aspect-video max-w-[10rem] overflow-hidden rounded-theme border border-line">
            <Image
              src={thumbnail}
              alt=""
              fill
              className="object-cover"
              sizes="160px"
            />
          </div>
        ) : null}
        {watchUrl ? (
          <a
            href={watchUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Watch ${title}`}
            className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-ink"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Watch
          </a>
        ) : null}
      </div>
    </li>
  );
}

export default function Credits() {
  const [active, setActive] = useState<string | null>(null);

  if (credits.length === 0) return null;

  const visible = (
    active === null ? credits : credits.filter((c) => c.category === active)
  )
    .slice()
    .sort((a, b) => Number(b.featured ?? false) - Number(a.featured ?? false));

  return (
    <section
      id="credits"
      aria-label="Acting credits"
      className="scroll-mt-20 border-t border-line py-16"
    >
      <h2 className="text-xs uppercase tracking-wide text-muted">Credits</h2>

      {categories.length > 1 ? (
        <div
          role="tablist"
          aria-label="Filter credits by category"
          className="mt-6 flex flex-wrap gap-x-6"
        >
          {[null, ...categories].map((category) => {
            const isActive = active === category;
            return (
              <button
                key={category ?? 'all'}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActive(category)}
                className={`border-b-2 pb-2 text-sm transition-colors ${
                  isActive
                    ? 'border-accent text-ink'
                    : 'border-transparent text-muted hover:text-ink'
                }`}
              >
                {category ?? 'All'}
              </button>
            );
          })}
        </div>
      ) : null}

      <ul className="mt-6 border-t border-line">
        {visible.map((credit) => (
          <CreditRow key={credit.id} credit={credit} />
        ))}
      </ul>
    </section>
  );
}
