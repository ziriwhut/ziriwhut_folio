"use client";

import { useRef } from "react";
import { X } from "lucide-react";
import type { SiteMeta, Profile } from "@/types/portfolio";
import { checkImageSizeWarning } from "@/lib/config-generator";

interface Props {
  meta: SiteMeta;
  profile: Profile;
  avatarPreview: string | null;
  avatarSizeLabel?: string | null;
  onMetaChange: (meta: SiteMeta) => void;
  onProfileChange: (profile: Profile) => void;
  onAvatarFile: (file: File) => void;
  onAvatarRemove: () => void;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-muted">{label}</span>
      {children}
    </label>
  );
}

const inp = "border border-line bg-bg px-2 py-1.5 text-sm text-ink rounded-theme w-full";
const ta = "border border-line bg-bg px-2 py-1.5 text-sm text-ink rounded-theme w-full resize-y min-h-20";

export default function MetaSection({
  meta, profile, avatarPreview, avatarSizeLabel,
  onMetaChange, onProfileChange, onAvatarFile, onAvatarRemove,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file?.type.startsWith("image/")) {
      const warn = checkImageSizeWarning(file);
      if (warn) alert(warn);
      onAvatarFile(file);
    }
  };

  const handlePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const warn = checkImageSizeWarning(file);
      if (warn) alert(warn);
      onAvatarFile(file);
    }
    e.target.value = "";
  };

  const updateLang = (i: number, v: string) => {
    const langs = [...profile.stats.languages];
    langs[i] = v;
    onProfileChange({ ...profile, stats: { ...profile.stats, languages: langs } });
  };
  const addLang = () =>
    onProfileChange({ ...profile, stats: { ...profile.stats, languages: [...profile.stats.languages, ""] } });
  const removeLang = (i: number) =>
    onProfileChange({ ...profile, stats: { ...profile.stats, languages: profile.stats.languages.filter((_, j) => j !== i) } });

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-3">
        <h3 className="text-xs uppercase tracking-wide text-muted">SEO Meta</h3>
        <Field label="Page title">
          <input type="text" value={meta.title} onChange={(e) => onMetaChange({ ...meta, title: e.target.value })} className={inp} />
        </Field>
        <Field label="Description">
          <textarea value={meta.description} onChange={(e) => onMetaChange({ ...meta, description: e.target.value })} className={ta} />
        </Field>
        <Field label="Site URL (optional)">
          <input type="url" value={meta.url ?? ""} onChange={(e) => onMetaChange({ ...meta, url: e.target.value || undefined })} className={inp} />
        </Field>
        <Field label="OG image path (optional)">
          <input type="text" value={meta.ogImage ?? ""} onChange={(e) => onMetaChange({ ...meta, ogImage: e.target.value || undefined })} className={inp} placeholder="/images/og.jpg" />
        </Field>
      </section>

      <section className="flex flex-col gap-3 border-t border-line pt-4">
        <h3 className="text-xs uppercase tracking-wide text-muted">Profile</h3>
        <Field label="Full name">
          <input type="text" value={profile.name} onChange={(e) => onProfileChange({ ...profile, name: e.target.value })} className={inp} />
        </Field>
        <Field label="Stage name">
          <input type="text" value={profile.stageName} onChange={(e) => onProfileChange({ ...profile, stageName: e.target.value })} className={inp} />
        </Field>
        <Field label="Tagline">
          <input type="text" value={profile.tagline} onChange={(e) => onProfileChange({ ...profile, tagline: e.target.value })} className={inp} />
        </Field>
        <Field label="Bio">
          <textarea value={profile.bio} onChange={(e) => onProfileChange({ ...profile, bio: e.target.value })} className={ta} />
        </Field>
      </section>

      <section className="flex flex-col gap-3 border-t border-line pt-4">
        <h3 className="text-xs uppercase tracking-wide text-muted">Avatar</h3>
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          className="border border-dashed border-line rounded-theme p-4 flex flex-col items-center gap-3 text-center"
        >
          {avatarPreview ? (
            <div className="relative w-24 h-28">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={avatarPreview} alt="Avatar preview" className="w-24 h-28 object-cover border border-line rounded-theme" />
              <button type="button" onClick={onAvatarRemove} aria-label="Remove avatar"
                className="absolute -top-2 -right-2 border border-line bg-surface text-ink rounded-full p-0.5">
                <X className="h-3 w-3" />
              </button>
            </div>
          ) : (
            <span className="text-sm text-muted">Drag & drop or pick an image</span>
          )}
          <button type="button" onClick={() => fileRef.current?.click()}
            className="border border-line px-3 py-1.5 text-sm text-ink rounded-theme">
            {avatarPreview ? "Replace" : "Choose file"}
          </button>
        </div>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePick} />
        <span className="text-xs text-muted">Current path: <code className="text-ink">{profile.avatar}</code></span>
        {avatarSizeLabel && <span className="text-xs text-muted">{avatarSizeLabel}</span>}
      </section>

      <section className="flex flex-col gap-3 border-t border-line pt-4">
        <h3 className="text-xs uppercase tracking-wide text-muted">Stats</h3>
        <Field label="Height (optional)">
          <input type="text" value={profile.stats.height ?? ""} onChange={(e) => onProfileChange({ ...profile, stats: { ...profile.stats, height: e.target.value || undefined } })} className={inp} placeholder="174 cm" />
        </Field>
        <Field label="Weight (optional)">
          <input type="text" value={profile.stats.weight ?? ""} onChange={(e) => onProfileChange({ ...profile, stats: { ...profile.stats, weight: e.target.value || undefined } })} className={inp} placeholder="62 kg" />
        </Field>
        <Field label="Location">
          <input type="text" value={profile.stats.location} onChange={(e) => onProfileChange({ ...profile, stats: { ...profile.stats, location: e.target.value } })} className={inp} />
        </Field>
        <Field label="Availability">
          <input type="text" value={profile.stats.availability} onChange={(e) => onProfileChange({ ...profile, stats: { ...profile.stats, availability: e.target.value } })} className={inp} />
        </Field>
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted">Languages</span>
          {profile.stats.languages.map((lang, i) => (
            <div key={i} className="flex gap-2">
              <input type="text" value={lang} onChange={(e) => updateLang(i, e.target.value)} className={`${inp} flex-1`} placeholder="Language" />
              <button type="button" onClick={() => removeLang(i)} aria-label="Remove language"
                className="border border-line px-2 py-1.5 text-sm text-ink rounded-theme">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          <button type="button" onClick={addLang}
            className="mt-1 border border-line px-3 py-1.5 text-sm text-ink rounded-theme self-start">
            + Add language
          </button>
        </div>
      </section>
    </div>
  );
}
