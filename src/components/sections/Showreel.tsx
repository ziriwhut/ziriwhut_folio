'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Play } from 'lucide-react';
import { siteConfig } from '@/config/site.config';
import { getVideoEmbedUrl, getVideoThumbnailUrl } from '@/lib/media';

const rawEmbedUrl = siteConfig.showreel?.embedUrl;
const embedUrl = getVideoEmbedUrl(rawEmbedUrl);
const posterUrl =
  siteConfig.showreel?.posterImage ?? getVideoThumbnailUrl(rawEmbedUrl);

export default function Showreel() {
  const [activated, setActivated] = useState(false);

  if (!embedUrl) return null;

  return (
    <section
      id="showreel"
      aria-label="Showreel"
      className="scroll-mt-20 border-t border-line py-16"
    >
      <h2 className="text-xs uppercase tracking-wide text-muted">
        Showreel
      </h2>

      <div className="mt-8 aspect-video overflow-hidden rounded-theme border border-line bg-surface">
        {activated ? (
          <iframe
            src={`${embedUrl}${embedUrl.includes('?') ? '&' : '?'}autoplay=1`}
            title="Showreel"
            loading="lazy"
            allowFullScreen
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            className="h-full w-full"
          />
        ) : (
          <button
            type="button"
            onClick={() => setActivated(true)}
            aria-label="Play showreel"
            className="group relative flex h-full w-full items-center justify-center"
          >
            {posterUrl ? (
              <Image
                src={posterUrl}
                alt=""
                fill
                className="object-cover"
                sizes="(min-width: 768px) 56rem, 100vw"
                unoptimized={posterUrl.startsWith('http')}
              />
            ) : null}
            <span
              aria-hidden="true"
              className="relative flex h-14 w-14 items-center justify-center rounded-full border border-line bg-bg/90 text-ink transition-colors group-hover:border-accent group-hover:text-accent"
            >
              <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" />
            </span>
          </button>
        )}
      </div>
    </section>
  );
}
