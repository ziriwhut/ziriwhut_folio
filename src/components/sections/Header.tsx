'use client';

import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { siteConfig } from '@/config/site.config';

const { profile, showreel, credits, albums, contact } = siteConfig;

function hasContact(): boolean {
  return !!(
    contact.email ||
    contact.phone ||
    contact.line ||
    contact.instagram ||
    contact.manager
  );
}

function hasLookbook(): boolean {
  return albums.some((a) => a.photos.length > 0);
}

interface NavLink {
  href: string;
  label: string;
}

function buildNavLinks(): NavLink[] {
  const links: NavLink[] = [];
  if (showreel?.embedUrl) links.push({ href: '#showreel', label: 'Showreel' });
  if (credits.length > 0) links.push({ href: '#credits', label: 'Credits' });
  if (hasLookbook()) links.push({ href: '#lookbook', label: 'Lookbook' });
  if (hasContact()) links.push({ href: '#contact', label: 'Contact' });
  return links;
}

const navLinks = buildNavLinks();
const displayName = profile.stageName || profile.name;

export default function Header() {
  const [open, setOpen] = useState(false);

  return (
    <header
      className="sticky top-0 z-40 border-b border-line"
      style={{ backgroundColor: 'color-mix(in srgb, var(--bg) 95%, transparent)' }}
    >
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-6 sm:px-10">
        <a
          href="#top"
          className="text-sm font-medium text-ink transition-colors hover:text-muted"
          onClick={() => setOpen(false)}
        >
          {displayName}
        </a>

        {navLinks.length > 0 && (
          <nav aria-label="Site sections" className="hidden md:block">
            <ul className="flex items-center gap-6">
              {navLinks.map(({ href, label }) => (
                <li key={href}>
                  <a
                    href={href}
                    className="text-sm text-muted transition-colors hover:text-ink"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {navLinks.length > 0 && (
          <button
            type="button"
            className="flex items-center justify-center rounded-theme p-1.5 text-muted transition-colors hover:text-ink md:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {open && navLinks.length > 0 && (
        <nav id="mobile-nav" aria-label="Site sections">
          <ul className="border-t border-line bg-bg px-6 py-3">
            {navLinks.map(({ href, label }) => (
              <li key={href}>
                <a
                  href={href}
                  className="block py-2.5 text-sm text-muted transition-colors hover:text-ink"
                  onClick={() => setOpen(false)}
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}
