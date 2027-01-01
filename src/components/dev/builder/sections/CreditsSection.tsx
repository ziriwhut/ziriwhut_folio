"use client";

import { useRef } from "react";
import { X, ChevronUp, ChevronDown } from "lucide-react";
import type { Credit } from "@/types/portfolio";
import { checkImageSizeWarning } from "@/lib/config-generator";

interface Props {
  credits: Credit[];
  thumbnailPreviews: Record<string, string | null>;
  thumbnailSizeLabels?: Record<string, string | null>;
  onChange: (credits: Credit[]) => void;
  onThumbnailFile: (creditId: string, file: File) => void;
  onThumbnailRemove: (creditId: string) => void;
}

const inp = "border border-line bg-bg px-2 py-1.5 text-sm text-ink rounded-theme w-full";

function newCredit(): Credit {
  return {
    id: `credit-${Date.now()}`,
    title: "", role: "", category: "",
    year: String(new Date().getFullYear()),
    clientOrProduction: "", mediaUsage: "",
  };
}

export default function CreditsSection({
  credits, thumbnailPreviews, thumbnailSizeLabels, onChange, onThumbnailFile, onThumbnailRemove,
}: Props) {
  const fileRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const update = (i: number, patch: Partial<Credit>) =>
    onChange(credits.map((c, j) => (j === i ? { ...c, ...patch } : c)));

  const remove = (i: number) => onChange(credits.filter((_, j) => j !== i));

  const moveUp = (i: number) => {
    if (i === 0) return;
    const next = [...credits];
    [next[i - 1], next[i]] = [next[i], next[i - 1]];
    onChange(next);
  };

  const moveDown = (i: number) => {
    if (i === credits.length - 1) return;
    const next = [...credits];
    [next[i], next[i + 1]] = [next[i + 1], next[i]];
    onChange(next);
  };

  const handleThumbPick = (id: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const warn = checkImageSizeWarning(file);
      if (warn) alert(warn);
      onThumbnailFile(id, file);
    }
    e.target.value = "";
  };

  return (
    <div className="flex flex-col gap-4">
      <h3 className="text-xs uppercase tracking-wide text-muted">Credits</h3>
      {credits.map((cr, i) => (
        <div key={cr.id} className="border border-line rounded-theme p-3 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-ink truncate">{cr.title || `Credit ${i + 1}`}</span>
            <span className="flex gap-1">
              <button type="button" onClick={() => moveUp(i)} disabled={i === 0} aria-label="Move up" className="border border-line px-1.5 py-1 rounded-theme text-ink disabled:opacity-30"><ChevronUp className="h-3.5 w-3.5" /></button>
              <button type="button" onClick={() => moveDown(i)} disabled={i === credits.length - 1} aria-label="Move down" className="border border-line px-1.5 py-1 rounded-theme text-ink disabled:opacity-30"><ChevronDown className="h-3.5 w-3.5" /></button>
              <button type="button" onClick={() => remove(i)} aria-label="Remove credit" className="border border-line px-1.5 py-1 rounded-theme text-ink"><X className="h-3.5 w-3.5" /></button>
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 col-span-2"><span className="text-xs text-muted">Title</span>
              <input type="text" value={cr.title} onChange={(e) => update(i, { title: e.target.value })} className={inp} /></label>
            <label className="flex flex-col gap-1"><span className="text-xs text-muted">Role</span>
              <input type="text" value={cr.role} onChange={(e) => update(i, { role: e.target.value })} className={inp} /></label>
            <label className="flex flex-col gap-1"><span className="text-xs text-muted">Category</span>
              <input type="text" value={cr.category} onChange={(e) => update(i, { category: e.target.value })} className={inp} placeholder="Feature Film" /></label>
            <label className="flex flex-col gap-1"><span className="text-xs text-muted">Year</span>
              <input type="text" value={cr.year} onChange={(e) => update(i, { year: e.target.value })} className={inp} /></label>
            <label className="flex flex-col gap-1"><span className="text-xs text-muted">Client / Production</span>
              <input type="text" value={cr.clientOrProduction} onChange={(e) => update(i, { clientOrProduction: e.target.value })} className={inp} /></label>
            <label className="flex flex-col gap-1 col-span-2"><span className="text-xs text-muted">Media usage</span>
              <input type="text" value={cr.mediaUsage} onChange={(e) => update(i, { mediaUsage: e.target.value })} className={inp} /></label>
            <label className="flex flex-col gap-1 col-span-2"><span className="text-xs text-muted">Watch URL (optional)</span>
              <input type="url" value={cr.watchUrl ?? ""} onChange={(e) => update(i, { watchUrl: e.target.value || undefined })} className={inp} /></label>
            <label className="flex items-center gap-2"><span className="text-xs text-muted">Featured</span>
              <input type="checkbox" checked={cr.featured ?? false} onChange={(e) => update(i, { featured: e.target.checked || undefined })} /></label>
            <label className="flex flex-col gap-1"><span className="text-xs text-muted">Usage status</span>
              <select
                value={cr.usageStatus ?? ""}
                onChange={(e) => update(i, { usageStatus: (e.target.value || undefined) as Credit["usageStatus"] })}
                className={inp}
              >
                <option value="">—</option>
                <option value="active">Active</option>
                <option value="expired">Expired</option>
              </select></label>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-xs text-muted">Thumbnail (optional)</span>
            <div className="flex items-center gap-3">
              {thumbnailPreviews[cr.id] && (
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumbnailPreviews[cr.id]!} alt="" className="h-14 w-20 object-cover border border-line rounded-theme" />
                  <button type="button" onClick={() => onThumbnailRemove(cr.id)} aria-label="Remove thumbnail" className="absolute -top-1.5 -right-1.5 border border-line bg-surface text-ink rounded-full p-0.5"><X className="h-3 w-3" /></button>
                </div>
              )}
              <button type="button" onClick={() => fileRefs.current[cr.id]?.click()} className="border border-line px-3 py-1.5 text-sm text-ink rounded-theme">
                {thumbnailPreviews[cr.id] ? "Replace" : "Choose image"}
              </button>
              <input ref={(el) => { fileRefs.current[cr.id] = el; }} type="file" accept="image/*" className="hidden" onChange={(e) => handleThumbPick(cr.id, e)} />
            </div>
            {cr.thumbnail && !thumbnailPreviews[cr.id] && (
              <span className="text-xs text-muted">Current: <code className="text-ink">{cr.thumbnail}</code></span>
            )}
            {thumbnailSizeLabels?.[cr.id] && (
              <span className="text-xs text-muted">{thumbnailSizeLabels[cr.id]}</span>
            )}
          </div>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...credits, newCredit()])} className="border border-line px-3 py-2 text-sm text-ink rounded-theme self-start">
        + Add credit
      </button>
    </div>
  );
}
