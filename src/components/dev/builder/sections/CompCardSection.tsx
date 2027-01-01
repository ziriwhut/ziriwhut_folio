"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { X } from "lucide-react";
import type { Album, Credit, Profile } from "@/types/portfolio";
import type { CompCardConfig, CompCardSlotSelection } from "@/types/portfolio";
import type { CompCardColorMode, CompCardTemplate } from "@/lib/comp-card/types";
import { classicLayout, hero3SubLayout } from "@/lib/comp-card/layouts";
import { ImageCropModal } from "@/components/comp-card/ImageCropModal";

interface Props {
  compCard?: CompCardConfig;
  profile: Profile;
  albums: Album[];
  credits: Credit[];
  avatarPreview: string | null;
  photoPreviews: Record<string, (string | null)[]>;
  slotUploadPreviews: Record<number, string | null>;
  onChange: (compCard: CompCardConfig | undefined) => void;
  onSlotUploadFile: (slotIndex: number, file: File) => void;
  onSlotUploadRemove: (slotIndex: number) => void;
}

const inp = "border border-line bg-bg px-2 py-1.5 text-sm text-ink rounded-theme w-full";
const COMP_CARD_UPLOAD_PREFIX = "/images/comp-card/";

// slots[0] is always the primary slot (avatar/header for classic, hero for
// hero-3sub) and can't be removed; these are the additional slots allowed.
const TEMPLATE_MAX_EXTRA_SLOTS: Record<CompCardTemplate, number> = {
  classic: 6,
  "hero-3sub": 3,
};

function defaultCompCard(): CompCardConfig {
  return { template: "classic", colorMode: "light", slots: [{ source: "avatar" }] };
}

function slotLabel(template: CompCardTemplate, index: number): string {
  if (template === "classic") return index === 0 ? "Avatar / Header portrait" : `Photo ${index}`;
  return index === 0 ? "Hero photo" : `Sub photo ${index}`;
}

function clampSlotsForTemplate(slots: CompCardSlotSelection[], template: CompCardTemplate): CompCardSlotSelection[] {
  const max = 1 + TEMPLATE_MAX_EXTRA_SLOTS[template];
  if (slots.length <= max) return slots;
  return slots.slice(0, max);
}

/** Resolves a slot's `source` to a preview URL, for everything except a
 * standalone Comp Card upload (the caller supplies that via
 * `slotUploadPreviews`, since it may be a draft object URL). */
function resolveExistingPreview(
  source: string,
  profile: Profile,
  albums: Album[],
  avatarPreview: string | null,
  photoPreviews: Record<string, (string | null)[]>
): string | null {
  if (source === "avatar") return avatarPreview ?? profile.avatar ?? null;
  for (const album of albums) {
    const idx = album.photos.findIndex((p) => p.src === source);
    if (idx !== -1) return photoPreviews[album.id]?.[idx] ?? album.photos[idx].src;
  }
  return null;
}

export default function CompCardSection({
  compCard, profile, albums, credits, avatarPreview, photoPreviews, slotUploadPreviews,
  onChange, onSlotUploadFile, onSlotUploadRemove,
}: Props) {
  const [editingSlot, setEditingSlot] = useState<number | null>(null);
  const fileRefs = useRef<Record<number, HTMLInputElement | null>>({});

  const enabled = !!compCard;

  const setEnabled = (next: boolean) => onChange(next ? defaultCompCard() : undefined);

  const updateSlots = (slots: CompCardSlotSelection[]) => {
    if (!compCard) return;
    onChange({ ...compCard, slots });
  };

  const setTemplate = (template: CompCardTemplate) => {
    if (!compCard) return;
    onChange({ ...compCard, template, slots: clampSlotsForTemplate(compCard.slots, template) });
  };

  const setColorMode = (colorMode: CompCardColorMode) => {
    if (!compCard) return;
    onChange({ ...compCard, colorMode });
  };

  const setSlotSource = (index: number, source: string) =>
    updateSlots(compCard!.slots.map((s, i) => (i === index ? { source, crop: undefined } : s)));

  const addSlot = () => {
    if (!compCard) return;
    const max = 1 + TEMPLATE_MAX_EXTRA_SLOTS[compCard.template];
    if (compCard.slots.length >= max) return;
    updateSlots([...compCard.slots, { source: "avatar" }]);
  };

  const removeSlot = (index: number) => {
    if (!compCard || index === 0) return;
    onSlotUploadRemove(index);
    updateSlots(compCard.slots.filter((_, i) => i !== index));
  };

  const handleUploadPick = (index: number, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onSlotUploadFile(index, file);
    e.target.value = "";
  };

  const toggleCredit = (id: string) => {
    if (!compCard) return;
    const current = compCard.creditIds?.length ? compCard.creditIds : credits.map((c) => c.id);
    const next = current.includes(id) ? current.filter((cid) => cid !== id) : [...current, id];
    // All credits selected, in config order → leave creditIds unset (means
    // "all, config order" per the schema's documented default).
    const allSelectedInOrder =
      next.length === credits.length && credits.every((c) => next.includes(c.id));
    onChange({ ...compCard, creditIds: allSelectedInOrder ? undefined : credits.map((c) => c.id).filter((cid) => next.includes(cid)) });
  };

  if (!enabled) {
    return (
      <div className="flex flex-col gap-3">
        <h3 className="text-xs uppercase tracking-wide text-muted">Comp Card</h3>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={false} onChange={(e) => setEnabled(e.target.checked)} />
          Enable Comp Card selection
          <span className="text-xs text-muted">— off uses the legacy automatic selection on /comp-card</span>
        </label>
      </div>
    );
  }

  const selectedCreditIds = new Set(compCard.creditIds?.length ? compCard.creditIds : credits.map((c) => c.id));

  const bodyOrSubCount = compCard.template === "classic" ? compCard.slots.length - 1 : compCard.slots.length;
  const layout =
    compCard.template === "classic"
      ? classicLayout(Math.max(1, bodyOrSubCount), selectedCreditIds.size)
      : hero3SubLayout(Math.max(1, bodyOrSubCount));

  const slotRect = (index: number) => {
    if (compCard.template === "classic") {
      return index === 0 ? (layout as ReturnType<typeof classicLayout>).avatar : (layout as ReturnType<typeof classicLayout>).photoSlots[index - 1];
    }
    return (layout as ReturnType<typeof hero3SubLayout>).photoSlots[index];
  };

  const maxExtraSlots = TEMPLATE_MAX_EXTRA_SLOTS[compCard.template];
  const canAddSlot = compCard.slots.length < 1 + maxExtraSlots;

  const editingRect = editingSlot !== null ? slotRect(editingSlot) : null;
  const editingSlotData = editingSlot !== null ? compCard.slots[editingSlot] : null;
  const editingPreview = editingSlot !== null
    ? slotUploadPreviews[editingSlot] ??
      resolveExistingPreview(editingSlotData!.source, profile, albums, avatarPreview, photoPreviews) ??
      (editingSlotData!.source.startsWith("/") ? editingSlotData!.source : null)
    : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs uppercase tracking-wide text-muted">Comp Card</h3>
        <label className="flex items-center gap-2 text-xs text-muted">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          Enabled
        </label>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted">Template</span>
          <select value={compCard.template} onChange={(e) => setTemplate(e.target.value as CompCardTemplate)} className={inp}>
            <option value="classic">Classic</option>
            <option value="hero-3sub">Hero + 3 subs</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted">Color mode</span>
          <select value={compCard.colorMode} onChange={(e) => setColorMode(e.target.value as CompCardColorMode)} className={inp}>
            <option value="light">Studio White</option>
            <option value="dark">Studio Black</option>
          </select>
        </label>
      </div>

      <div className="flex flex-col gap-2 border-t border-line pt-3">
        <span className="text-xs text-muted">Photo slots</span>
        {compCard.slots.map((slot, i) => {
          const isUpload = slot.source.startsWith(COMP_CARD_UPLOAD_PREFIX);
          const preview = isUpload
            ? slotUploadPreviews[i] ?? slot.source
            : resolveExistingPreview(slot.source, profile, albums, avatarPreview, photoPreviews);
          return (
            <div key={i} className="border border-line rounded-theme p-2 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted">{slotLabel(compCard.template, i)}</span>
                {i > 0 && (
                  <button type="button" onClick={() => removeSlot(i)} aria-label="Remove slot" className="border border-line px-1 py-0.5 rounded-theme text-ink">
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
              <div className="flex gap-3">
                {preview && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={preview} alt="" className="h-16 w-24 object-cover border border-line rounded-theme flex-shrink-0" />
                )}
                <div className="flex flex-col gap-2 flex-1">
                  <select
                    value={isUpload ? "__upload__" : slot.source}
                    onChange={(e) => e.target.value !== "__upload__" && setSlotSource(i, e.target.value)}
                    className={inp}
                  >
                    <option value="avatar">— Avatar —</option>
                    {albums.map((al) => (
                      <optgroup key={al.id} label={al.title || al.id}>
                        {al.photos.map((ph, j) => (
                          <option key={ph.src} value={ph.src}>{al.title || al.id} #{j + 1}</option>
                        ))}
                      </optgroup>
                    ))}
                    {isUpload && <option value="__upload__">Custom upload (original quality)</option>}
                  </select>
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" onClick={() => fileRefs.current[i]?.click()} className="border border-line px-2 py-1 text-xs text-ink rounded-theme">
                      {isUpload ? "Replace upload" : "Upload dedicated photo"}
                    </button>
                    <input
                      ref={(el) => { fileRefs.current[i] = el; }}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleUploadPick(i, e)}
                    />
                    <button
                      type="button"
                      onClick={() => setEditingSlot(i)}
                      disabled={!preview}
                      className="border border-line px-2 py-1 text-xs text-ink rounded-theme disabled:opacity-30"
                    >
                      Edit crop
                    </button>
                    {isUpload && (
                      <button type="button" onClick={() => { onSlotUploadRemove(i); setSlotSource(i, "avatar"); }} className="text-xs text-muted hover:text-ink">
                        Remove upload
                      </button>
                    )}
                  </div>
                  <span className="text-xs text-muted">Original quality — never resized or converted to WebP</span>
                </div>
              </div>
            </div>
          );
        })}
        <button type="button" onClick={addSlot} disabled={!canAddSlot} className="border border-line px-3 py-1.5 text-sm text-ink rounded-theme self-start disabled:opacity-30">
          + Add slot
        </button>
      </div>

      <div className="flex flex-col gap-2 border-t border-line pt-3">
        <span className="text-xs text-muted">Credits to include</span>
        {credits.length === 0 && <span className="text-xs text-muted">No credits yet.</span>}
        {credits.map((cr) => (
          <label key={cr.id} className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={selectedCreditIds.has(cr.id)} onChange={() => toggleCredit(cr.id)} />
            {cr.title || cr.id}
          </label>
        ))}
      </div>

      {editingSlot !== null && editingRect && editingSlotData && (
        <ImageCropModal
          open
          aspectRatio={editingRect.w / editingRect.h}
          imageSrc={editingPreview ?? ""}
          initialCrop={editingSlotData.crop ?? { zoom: 1, offsetX: 0, offsetY: 0 }}
          title={`${slotLabel(compCard.template, editingSlot)} / ครอปรูป`}
          onApply={(crop) => {
            updateSlots(compCard.slots.map((s, i) => (i === editingSlot ? { ...s, crop } : s)));
            setEditingSlot(null);
          }}
          onCancel={() => setEditingSlot(null)}
        />
      )}
    </div>
  );
}
