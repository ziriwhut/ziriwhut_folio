'use client';

import { useState } from 'react';
import Lightbox from 'yet-another-react-lightbox';
import Captions from 'yet-another-react-lightbox/plugins/captions';
import 'yet-another-react-lightbox/styles.css';
import 'yet-another-react-lightbox/plugins/captions.css';
import { siteConfig } from '@/config/site.config';

const albums = siteConfig.albums.filter((album) => album.photos.length > 0);

export default function Lookbook() {
  const [activeAlbum, setActiveAlbum] = useState(0);
  const [openAt, setOpenAt] = useState(-1);

  if (albums.length === 0) return null;

  const album = albums[activeAlbum];
  const slides = album.photos.map((photo) => ({
    src: photo.src,
    alt: photo.alt,
    description: photo.caption,
  }));

  return (
    <section
      id="lookbook"
      aria-label="Lookbook"
      className="scroll-mt-20 border-t border-line py-16"
    >
      <h2 className="text-xs uppercase tracking-wide text-muted">Lookbook</h2>

      {albums.length > 1 && (
        <div
          role="tablist"
          aria-label="Photo albums"
          className="mt-6 flex flex-wrap gap-x-6"
        >
          {albums.map((a, i) => (
            <button
              key={a.id}
              type="button"
              role="tab"
              aria-selected={i === activeAlbum}
              onClick={() => {
                setActiveAlbum(i);
                setOpenAt(-1);
              }}
              className={`border-b-2 pb-2 text-sm transition-colors ${
                i === activeAlbum
                  ? 'border-accent text-ink'
                  : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              {a.title}
            </button>
          ))}
        </div>
      )}

      {album.description && (
        <p className="mt-4 text-sm text-muted">{album.description}</p>
      )}

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {album.photos.map((photo, i) => (
          <button
            key={photo.src}
            type="button"
            aria-label={`Open photo: ${photo.alt}`}
            onClick={() => setOpenAt(i)}
            className="group rounded-theme text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
          >
            <span className="block aspect-[4/5] overflow-hidden rounded-theme border border-line transition-colors group-hover:border-accent group-focus-visible:border-accent">
              <img
                src={photo.src}
                alt={photo.alt}
                loading="lazy"
                className="h-full w-full object-cover object-top"
              />
            </span>
            {photo.caption && (
              <span className="mt-1 block truncate text-xs text-muted">
                {photo.caption}
              </span>
            )}
          </button>
        ))}
      </div>

      <Lightbox
        open={openAt >= 0}
        close={() => setOpenAt(-1)}
        index={openAt}
        slides={slides}
        plugins={[Captions]}
      />
    </section>
  );
}
