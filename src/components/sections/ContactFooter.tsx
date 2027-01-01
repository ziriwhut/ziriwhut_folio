'use client';

import { useState, useCallback } from 'react';
import { Mail, Phone, AtSign, Copy, Check } from 'lucide-react';
import { siteConfig } from '@/config/site.config';

const { profile, contact } = siteConfig;

const displayName = profile.stageName || profile.name;

async function copyToClipboard(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  // Fallback for non-secure contexts without the async clipboard API.
  const el = document.createElement('textarea');
  el.value = text;
  el.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0';
  document.body.appendChild(el);
  el.select();
  document.execCommand('copy');
  document.body.removeChild(el);
}

// ─── CopyButton ───────────────────────────────────────────────────────────────

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await copyToClipboard(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // silent — clipboard unavailable; user can copy manually
    }
  }, [value]);

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={copied ? 'Copied' : `Copy ${label}`}
      className="ml-2 inline-flex items-center gap-1 rounded-theme border border-line px-2 py-0.5 text-xs text-muted transition-colors hover:border-ink hover:text-ink"
    >
      {copied ? (
        <>
          <Check className="h-3 w-3" aria-hidden="true" />
          <span>Copied</span>
        </>
      ) : (
        <Copy className="h-3 w-3" aria-hidden="true" />
      )}
    </button>
  );
}

// ─── channel rows ─────────────────────────────────────────────────────────────

interface Channel {
  key: string;
  icon: React.ReactNode;
  value: string;
  href: string;
  copyable: boolean;
}

function buildChannels(): Channel[] {
  const channels: Channel[] = [];

  if (contact.email)
    channels.push({
      key: 'email',
      icon: <Mail className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />,
      value: contact.email,
      href: `mailto:${contact.email}`,
      copyable: true,
    });

  if (contact.phone && !contact.hidePhone)
    channels.push({
      key: 'phone',
      icon: <Phone className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />,
      value: contact.phone,
      href: `tel:${contact.phone.replace(/\s/g, '')}`,
      copyable: true,
    });

  if (contact.line)
    channels.push({
      key: 'line',
      icon: <AtSign className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />,
      value: `LINE: ${contact.line}`,
      href: `https://line.me/ti/p/${contact.line.replace(/^@/, '')}`,
      copyable: true,
    });

  if (contact.instagram)
    channels.push({
      key: 'instagram',
      icon: <AtSign className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />,
      value: `Instagram: ${contact.instagram}`,
      href: `https://instagram.com/${contact.instagram.replace(/^@/, '')}`,
      copyable: false,
    });

  return channels;
}

// ─── component ────────────────────────────────────────────────────────────────

function allEmpty(): boolean {
  return !(
    contact.email ||
    contact.phone ||
    contact.line ||
    contact.instagram ||
    contact.manager
  );
}

export default function ContactFooter() {
  if (allEmpty()) return null;

  const channels = buildChannels();

  return (
    <>
      <section
        id="contact"
        aria-labelledby="contact-heading"
        className="scroll-mt-20 border-t border-line py-16"
      >
        <div className="mx-auto w-full max-w-5xl px-6 sm:px-10">
          <h2
            id="contact-heading"
            className="text-xs uppercase tracking-wide text-muted"
          >
            Contact
          </h2>

          <ul className="mt-8 space-y-4">
            {channels.map(({ key, icon, value, href, copyable }) => (
              <li key={key} className="flex items-center gap-3 text-sm text-ink">
                {icon}
                <a
                  href={href}
                  className="transition-colors hover:text-muted"
                  target={key === 'instagram' || key === 'line' ? '_blank' : undefined}
                  rel={key === 'instagram' || key === 'line' ? 'noopener noreferrer' : undefined}
                >
                  {value}
                </a>
                {copyable && (
                  <CopyButton
                    value={
                      key === 'line' ? contact.line : key === 'phone' ? contact.phone : contact.email
                    }
                    label={key}
                  />
                )}
              </li>
            ))}
          </ul>

          {contact.manager && (
            <p className="mt-8 border-l-2 border-accent pl-4 text-sm text-muted">
              {contact.manager}
            </p>
          )}
        </div>
      </section>

      <footer className="border-t border-line py-6">
        <div className="mx-auto w-full max-w-5xl px-6 sm:px-10">
          <p className="text-xs text-muted">{displayName}</p>
        </div>
      </footer>
    </>
  );
}
