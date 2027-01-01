import Image from 'next/image';
import { siteConfig } from '@/config/site.config';

const { profile, showreel, contact } = siteConfig;

function hasContact(): boolean {
  return !!(
    contact.email ||
    contact.phone ||
    contact.line ||
    contact.instagram ||
    contact.manager
  );
}

interface StatRow {
  label: string;
  value: string;
}

function buildStats(): StatRow[] {
  const { stats } = profile;
  const rows: StatRow[] = [];
  if (stats.height) rows.push({ label: 'Height', value: stats.height });
  if (stats.weight) rows.push({ label: 'Weight', value: stats.weight });
  if (stats.languages.length > 0)
    rows.push({ label: 'Languages', value: stats.languages.join(', ') });
  if (stats.location) rows.push({ label: 'Location', value: stats.location });
  if (stats.availability)
    rows.push({ label: 'Availability', value: stats.availability });
  return rows;
}

const stats = buildStats();
const displayName = profile.stageName || profile.name;
const showStageName =
  profile.stageName && profile.stageName !== profile.name;

export default function Hero() {
  return (
    <section
      id="top"
      aria-label="Profile"
      className="scroll-mt-20 py-16 md:py-24"
    >
      <div className="grid gap-10 md:grid-cols-[2fr_3fr] md:gap-16 lg:gap-20">
        {profile.avatar ? (
          <div className="mx-auto w-full max-w-xs md:mx-0 md:max-w-none">
            <div className="relative aspect-[4/5] overflow-hidden rounded-theme border border-line">
              <Image
                src={profile.avatar}
                alt={`Portrait of ${displayName}`}
                fill
                className="object-cover object-top"
                sizes="(max-width: 768px) 320px, (max-width: 1024px) 40vw, 480px"
                priority
              />
            </div>
          </div>
        ) : null}

        {/* Spans both columns when no avatar is set. */}
        <div
          className={
            profile.avatar
              ? 'flex flex-col justify-center'
              : 'flex flex-col justify-center md:col-span-2'
          }
        >
          <h1 className="text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
            {profile.name}
          </h1>
          {showStageName && (
            <p className="mt-1 text-lg text-muted">{profile.stageName}</p>
          )}

          {profile.tagline && (
            <p className="mt-4 text-base text-muted">{profile.tagline}</p>
          )}

          {profile.bio && (
            <p className="mt-5 max-w-prose text-sm leading-relaxed text-ink">
              {profile.bio}
            </p>
          )}

          {stats.length > 0 && (
            <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-2 border-t border-line pt-6 sm:grid-cols-3">
              {stats.map(({ label, value }) => (
                <div key={label}>
                  <dt className="text-xs text-muted">{label}</dt>
                  <dd className="mt-0.5 text-sm text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-3">
            {hasContact() && (
              <a
                href="#contact"
                className="rounded-theme bg-accent px-5 py-2.5 text-sm font-medium text-bg transition-opacity hover:opacity-80"
              >
                Get in touch
              </a>
            )}
            {showreel?.embedUrl && (
              <a
                href="#showreel"
                className="rounded-theme border border-line px-5 py-2.5 text-sm text-ink transition-colors hover:bg-surface"
              >
                Watch showreel
              </a>
            )}
            <a
              href="/comp-card"
              className="rounded-theme border border-line px-5 py-2.5 text-sm text-ink transition-colors hover:bg-surface"
            >
              Comp Card / Print PDF
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
