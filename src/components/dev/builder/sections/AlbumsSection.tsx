"use client";

import { useRef } from "react";
import { X, ChevronUp, ChevronDown } from "lucide-react";
import type { Album, Photo } from "@/types/portfolio";
import { checkImageSizeWarning } from "@/lib/config-generator";

interface Props {
  albums: Album[];
  photoPreviews: Record<string, (string | null)[]>; // album id → preview URLs per photo index
  photoSizeLabels?: Record<string, (string | null)[]>; // album id → size label per photo index
  onChange: (albums: Album[]) => void;
  onPhotoFiles: (albumId: string, files: File[]) => void;
  onPhotoRemove: (albumId: string, photoIndex: number) => void;
}

const inp = "border border-line bg-bg px-2 py-1.5 text-sm text-ink rounded-theme w-full";

function newAlbum(): Album {
  return { id: `album-${Date.now()}`, title: "", description: "", photos: [] };
}

export default function AlbumsSection({
  albums, photoPreviews, photoSizeLabels, onChange, onPhotoFiles, onPhotoRemove,
}: Props) {
  const fileRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const updateAlbum = (i: number, patch: Partial<Album>) =>
    onChange(albums.map((a, j) => (j === i ? { ...a, ...patch } : a)));

  const removeAlbum = (i: number) => onChange(albums.filter((_, j) => j !== i));

  const moveAlbumUp = (i: number) => {
    if (i === 0) return;
    const next = [...albums];
    [next[i - 1], next[i]] = [next[i], next[i - 1]];
    onChange(next);
  };

  const moveAlbumDown = (i: number) => {
    if (i === albums.length - 1) return;
    const next = [...albums];
    [next[i], next[i + 1]] = [next[i + 1], next[i]];
    onChange(next);
  };

  const updatePhoto = (albumIdx: number, photoIdx: number, patch: Partial<Photo>) => {
    const photos = albums[albumIdx].photos.map((p, j) => (j === photoIdx ? { ...p, ...patch } : p));
    updateAlbum(albumIdx, { photos });
  };

  const movePhotoUp = (albumIdx: number, photoIdx: number) => {
    if (photoIdx === 0) return;
    const photos = [...albums[albumIdx].photos];
    [photos[photoIdx - 1], photos[photoIdx]] = [photos[photoIdx], photos[photoIdx - 1]];
    updateAlbum(albumIdx, { photos });
  };

  const movePhotoDown = (albumIdx: number, photoIdx: number) => {
    const photos = albums[albumIdx].photos;
    if (photoIdx === photos.length - 1) return;
    const next = [...photos];
    [next[photoIdx], next[photoIdx + 1]] = [next[photoIdx + 1], next[photoIdx]];
    updateAlbum(albumIdx, { photos: next });
  };

  const removePhoto = (albumIdx: number, photoIdx: number) => {
    onPhotoRemove(albums[albumIdx].id, photoIdx);
    const photos = albums[albumIdx].photos.filter((_, j) => j !== photoIdx);
    updateAlbum(albumIdx, { photos });
  };

  const handlePhotoDrop = (albumId: string, e: React.DragEvent) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith("image/"));
    if (files.length) handlePhotoFiles(albumId, files);
  };

  const handlePhotoFiles = (albumId: string, files: File[]) => {
    files.forEach((f) => {
      const warn = checkImageSizeWarning(f);
      if (warn) alert(warn);
    });
    onPhotoFiles(albumId, files);
  };

  const handlePhotoFilePick = (albumId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length) handlePhotoFiles(albumId, files);
    e.target.value = "";
  };

  return (
    <div className="flex flex-col gap-4">
      <h3 className="text-xs uppercase tracking-wide text-muted">Albums (Lookbook)</h3>
      {albums.map((al, i) => (
        <div key={al.id} className="border border-line rounded-theme p-3 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-ink truncate">{al.title || `Album ${i + 1}`}</span>
            <span className="flex gap-1">
              <button type="button" onClick={() => moveAlbumUp(i)} disabled={i === 0} aria-label="Move album up" className="border border-line px-1.5 py-1 rounded-theme text-ink disabled:opacity-30"><ChevronUp className="h-3.5 w-3.5" /></button>
              <button type="button" onClick={() => moveAlbumDown(i)} disabled={i === albums.length - 1} aria-label="Move album down" className="border border-line px-1.5 py-1 rounded-theme text-ink disabled:opacity-30"><ChevronDown className="h-3.5 w-3.5" /></button>
              <button type="button" onClick={() => removeAlbum(i)} aria-label="Remove album" className="border border-line px-1.5 py-1 rounded-theme text-ink"><X className="h-3.5 w-3.5" /></button>
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 col-span-2"><span className="text-xs text-muted">Album ID</span>
              <input type="text" value={al.id} onChange={(e) => updateAlbum(i, { id: e.target.value })} className={inp} /></label>
            <label className="flex flex-col gap-1 col-span-2"><span className="text-xs text-muted">Title</span>
              <input type="text" value={al.title} onChange={(e) => updateAlbum(i, { title: e.target.value })} className={inp} /></label>
            <label className="flex flex-col gap-1 col-span-2"><span className="text-xs text-muted">Description</span>
              <input type="text" value={al.description} onChange={(e) => updateAlbum(i, { description: e.target.value })} className={inp} /></label>
          </div>

          <div className="flex flex-col gap-2 border-t border-line pt-3">
            <span className="text-xs text-muted">Photos</span>
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => handlePhotoDrop(al.id, e)}
              className="border border-dashed border-line rounded-theme p-3 flex flex-col gap-2"
            >
              <button type="button" onClick={() => fileRefs.current[al.id]?.click()} className="border border-line px-3 py-1.5 text-sm text-ink rounded-theme self-start">
                + Add photos
              </button>
              <span className="text-xs text-muted">Drag & drop multiple images here</span>
              <input ref={(el) => { fileRefs.current[al.id] = el; }} type="file" accept="image/*" multiple className="hidden" onChange={(e) => handlePhotoFilePick(al.id, e)} />
            </div>
            {al.photos.map((ph, j) => {
              const preview = photoPreviews[al.id]?.[j];
              return (
                <div key={j} className="border border-line rounded-theme p-2 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted">Photo {j + 1}</span>
                    <span className="flex gap-1">
                      <button type="button" onClick={() => movePhotoUp(i, j)} disabled={j === 0} aria-label="Move photo up" className="border border-line px-1 py-0.5 rounded-theme text-ink disabled:opacity-30"><ChevronUp className="h-3 w-3" /></button>
                      <button type="button" onClick={() => movePhotoDown(i, j)} disabled={j === al.photos.length - 1} aria-label="Move photo down" className="border border-line px-1 py-0.5 rounded-theme text-ink disabled:opacity-30"><ChevronDown className="h-3 w-3" /></button>
                      <button type="button" onClick={() => removePhoto(i, j)} aria-label="Remove photo" className="border border-line px-1 py-0.5 rounded-theme text-ink"><X className="h-3 w-3" /></button>
                    </span>
                  </div>
                  <div className="flex gap-3">
                    {(preview || ph.src) && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={(preview ?? ph.src) || ""} alt={ph.alt} className="h-16 w-24 object-cover border border-line rounded-theme flex-shrink-0" />
                    )}
                    <div className="flex flex-col gap-2 flex-1">
                      <label className="flex flex-col gap-1"><span className="text-xs text-muted">Alt text</span>
                        <input type="text" value={ph.alt} onChange={(e) => updatePhoto(i, j, { alt: e.target.value })} className={inp} /></label>
                      <label className="flex flex-col gap-1"><span className="text-xs text-muted">Caption (optional)</span>
                        <input type="text" value={ph.caption ?? ""} onChange={(e) => updatePhoto(i, j, { caption: e.target.value || undefined })} className={inp} /></label>
                      <span className="text-xs text-muted break-all">{ph.src || "—"}</span>
                      {photoSizeLabels?.[al.id]?.[j] && (
                        <span className="text-xs text-muted">{photoSizeLabels[al.id][j]}</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...albums, newAlbum()])} className="border border-line px-3 py-2 text-sm text-ink rounded-theme self-start">
        + Add album
      </button>
    </div>
  );
}
