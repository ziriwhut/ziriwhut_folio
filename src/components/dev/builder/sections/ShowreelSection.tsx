"use client";

import { useState } from "react";
import type { Showreel } from "@/types/portfolio";
import { getVideoEmbedUrl } from "@/lib/media";

interface Props {
  showreel: Showreel | undefined;
  onChange: (showreel: Showreel | undefined) => void;
}

export default function ShowreelSection({ showreel, onChange }: Props) {
  const [raw, setRaw] = useState(showreel?.embedUrl ?? "");

  const embedUrl = getVideoEmbedUrl(raw);
  const invalid = raw.trim() !== "" && embedUrl === null;

  const handleChange = (val: string) => {
    setRaw(val);
    const url = getVideoEmbedUrl(val);
    if (!val.trim()) {
      onChange(undefined);
    } else if (url) {
      onChange({ embedUrl: url });
    }
    // If invalid, leave showreel unchanged until corrected
  };

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-xs uppercase tracking-wide text-muted">Showreel</h3>
      <label className="flex flex-col gap-1">
        <span className="text-xs text-muted">
          YouTube or Vimeo URL (leave blank to hide section)
        </span>
        <input
          type="url"
          value={raw}
          onChange={(e) => handleChange(e.target.value)}
          className={`border px-2 py-1.5 text-sm rounded-theme w-full bg-bg text-ink ${
            invalid ? "border-[#b94c0a]" : "border-line"
          }`}
          placeholder="https://www.youtube.com/watch?v=..."
        />
        {invalid && (
          <span className="text-xs" style={{ color: "#b94c0a" }}>
            Unrecognised URL — must be a YouTube or Vimeo link
          </span>
        )}
      </label>
      {embedUrl && (
        <div className="border border-line rounded-theme overflow-hidden aspect-video">
          <iframe
            src={embedUrl}
            title="Showreel preview"
            className="w-full h-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      )}
    </div>
  );
}
