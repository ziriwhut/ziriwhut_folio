"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, RotateCcw, Trash2, Undo2 } from "lucide-react";
import { siteConfig } from "@/config/site.config";
import type {
  Album, CompCardConfig, Contact, Credit, PortfolioConfig,
  Profile, Showreel, SiteMeta, ThemeConfig,
} from "@/types/portfolio";
import { generateSiteConfigCode, toSafeFilename } from "@/lib/config-generator";
import { optimizeImage, describeOptimization, type ImageOptimizeInfo } from "@/lib/image-optimizer";
import {
  saveDraftConfig, loadDraftConfig, clearDraftConfig, hasDraft,
  saveDraftImage, deleteDraftImage, clearDraftImages, loadDraftImages,
} from "@/lib/draft-store";
import ThemeSection from "./sections/ThemeSection";
import MetaSection from "./sections/MetaSection";
import ShowreelSection from "./sections/ShowreelSection";
import CreditsSection from "./sections/CreditsSection";
import AlbumsSection from "./sections/AlbumsSection";
import CompCardSection from "./sections/CompCardSection";
import ContactSection from "./sections/ContactSection";
import ActionBar from "./ActionBar";

const COMP_CARD_UPLOAD_PREFIX = "/images/comp-card/";

const studioEnabled =
  process.env.NODE_ENV === "development" ||
  process.env.NEXT_PUBLIC_THEME_STUDIO === "true";

const MAX_HISTORY = 20;
const AUTOSAVE_DEBOUNCE_MS = 800;

type ImageMap = Map<string, File>;
type ImageEntry = { file: File; objectUrl: string };
type ImageEntries = Map<string, ImageEntry>;

function blankConfig(): PortfolioConfig {
  return {
    theme: { preset: "studio-white", radius: "subtle" },
    meta: { title: "", description: "" },
    profile: {
      name: "", stageName: "", tagline: "", bio: "",
      avatar: "/images/avatar.jpg",
      stats: { languages: [], location: "", availability: "" },
    },
    credits: [],
    albums: [],
    contact: { email: "", phone: "", line: "", instagram: "" },
  };
}

function buildTargetPath(albumId: string, idx: number): string {
  return `/images/albums/${albumId}-${String(idx + 1).padStart(2, "0")}.jpg`;
}

function buildCreditThumbPath(creditId: string): string {
  return `/images/credits/${creditId.replace(/^credit-/, "")}.jpg`;
}

export default function BuilderClient() {
  const [config, setConfig] = useState<PortfolioConfig>(() => structuredClone(siteConfig));
  const [previewOpen, setPreviewOpen] = useState(false);
  const [images, setImages] = useState<ImageEntries>(() => new Map());
  const [history, setHistory] = useState<PortfolioConfig[]>([]);
  const [optimizeEnabled, setOptimizeEnabled] = useState(true);
  const [sizeInfo, setSizeInfo] = useState<Map<string, ImageOptimizeInfo>>(() => new Map());
  // Detected synchronously during the initial render (lazy initializer), not
  // in an effect, so a fresh mount never races the autosave effect below
  // into clobbering a draft before the user gets to choose Restore/Discard.
  const [draftAvailable, setDraftAvailable] = useState(() => hasDraft());

  // Every object URL ever issued is tracked here and revoked on unmount.
  const objectUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, []);

  // Debounced autosave of form state.
  useEffect(() => {
    const timer = window.setTimeout(() => saveDraftConfig(config), AUTOSAVE_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [config]);

  if (!studioEnabled) return null;

  // Wraps a config update so it's undoable via history.
  const updateConfig = (updater: (c: PortfolioConfig) => PortfolioConfig) => {
    setHistory((h) => [...h, config].slice(-MAX_HISTORY));
    setConfig(updater);
  };

  const undo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setConfig(prev);
  };

  const setImg = (path: string, file: File) => {
    setImages((prev) => {
      const old = prev.get(path);
      if (old) {
        URL.revokeObjectURL(old.objectUrl);
        objectUrlsRef.current = objectUrlsRef.current.filter((u) => u !== old.objectUrl);
      }
      const objectUrl = URL.createObjectURL(file);
      objectUrlsRef.current.push(objectUrl);
      return new Map(prev).set(path, { file, objectUrl });
    });
    saveDraftImage(path, file).catch(() => {});
  };
  const removeImg = (path: string) => {
    setImages((prev) => {
      const old = prev.get(path);
      if (old) {
        URL.revokeObjectURL(old.objectUrl);
        objectUrlsRef.current = objectUrlsRef.current.filter((u) => u !== old.objectUrl);
      }
      const next = new Map(prev);
      next.delete(path);
      return next;
    });
    setSizeInfo((prev) => {
      if (!prev.has(path)) return prev;
      const next = new Map(prev);
      next.delete(path);
      return next;
    });
    deleteDraftImage(path).catch(() => {});
  };

  /** Runs a freshly-picked file through the optimizer (unless disabled) and records its size info. */
  const processUpload = async (path: string, file: File): Promise<File> => {
    if (!optimizeEnabled) {
      setSizeInfo((prev) => new Map(prev).set(path, {
        originalSize: file.size, optimizedSize: file.size,
        width: 0, height: 0, skipped: true, format: "original",
        reason: "Optimization off — kept full resolution.",
      }));
      return file;
    }
    const result = await optimizeImage(file);
    setSizeInfo((prev) => new Map(prev).set(path, result));
    return result.file;
  };

  const avatarPath = "/images/avatar.jpg";
  const avatarPreview = images.get(avatarPath)?.objectUrl ?? config.profile.avatar ?? null;

  const creditThumbPreviews: Record<string, string | null> = {};
  const creditThumbSizeLabels: Record<string, string | null> = {};
  for (const cr of config.credits) {
    const p = buildCreditThumbPath(cr.id);
    creditThumbPreviews[cr.id] = images.get(p)?.objectUrl ?? cr.thumbnail ?? null;
    creditThumbSizeLabels[cr.id] = describeOptimization(sizeInfo.get(p));
  }

  const photoPreviews: Record<string, (string | null)[]> = {};
  const photoSizeLabels: Record<string, (string | null)[]> = {};
  for (const al of config.albums) {
    photoPreviews[al.id] = al.photos.map((_, j) =>
      images.get(buildTargetPath(al.id, j))?.objectUrl ?? null
    );
    photoSizeLabels[al.id] = al.photos.map((_, j) =>
      describeOptimization(sizeInfo.get(buildTargetPath(al.id, j)))
    );
  }

  const handleAvatarFile = async (file: File) => {
    const outFile = await processUpload(avatarPath, file);
    updateConfig((c) => ({ ...c, profile: { ...c.profile, avatar: avatarPath } }));
    setImg(avatarPath, outFile);
  };
  const handleAvatarRemove = () => {
    removeImg(avatarPath);
    updateConfig((c) => ({ ...c, profile: { ...c.profile, avatar: siteConfig.profile.avatar } }));
  };

  const handleCreditThumbFile = async (id: string, file: File) => {
    const path = buildCreditThumbPath(id);
    const outFile = await processUpload(path, file);
    updateConfig((c) => ({ ...c, credits: c.credits.map((cr) => cr.id === id ? { ...cr, thumbnail: path } : cr) }));
    setImg(path, outFile);
  };
  const handleCreditThumbRemove = (id: string) => {
    removeImg(buildCreditThumbPath(id));
    updateConfig((c) => ({ ...c, credits: c.credits.map((cr) => cr.id === id ? { ...cr, thumbnail: undefined } : cr) }));
  };

  const handlePhotoFiles = async (albumId: string, files: File[]) => {
    const album = config.albums.find((a) => a.id === albumId);
    const startIdx = album ? album.photos.length : 0;
    const outFiles = await Promise.all(
      files.map((file, offset) => processUpload(buildTargetPath(albumId, startIdx + offset), file))
    );
    outFiles.forEach((file, offset) => setImg(buildTargetPath(albumId, startIdx + offset), file));
    updateConfig((c) => ({
      ...c,
      albums: c.albums.map((a) => a.id !== albumId ? a : {
        ...a,
        photos: [...a.photos, ...files.map((_, offset) => ({
          src: buildTargetPath(albumId, startIdx + offset), alt: "",
        }))],
      }),
    }));
  };
  const handlePhotoRemove = (albumId: string, photoIndex: number) =>
    removeImg(buildTargetPath(albumId, photoIndex));

  // Comp Card dedicated uploads are a structural bypass of processUpload/
  // optimizeImage — Comp Card images must stay at original resolution/format
  // (COMP_CARD_PLAN.md "Original Quality" requirement), so these go straight
  // into setImg without touching the optimizer.
  const buildCompCardUploadPath = (index: number, file: File): string => {
    const dot = file.name.lastIndexOf(".");
    const ext = dot !== -1 ? file.name.slice(dot) : ".jpg";
    return `${COMP_CARD_UPLOAD_PREFIX}slot-${index}${ext}`;
  };
  const handleSlotUploadFile = (index: number, file: File) => {
    const prevSlot = config.compCard?.slots[index];
    if (prevSlot?.source.startsWith(COMP_CARD_UPLOAD_PREFIX)) {
      removeImg(prevSlot.source);
    }
    const path = buildCompCardUploadPath(index, file);
    setImg(path, file);
    updateConfig((c) => {
      if (!c.compCard) return c;
      return {
        ...c,
        compCard: {
          ...c.compCard,
          slots: c.compCard.slots.map((s, i) => (i === index ? { source: path, crop: undefined } : s)),
        },
      };
    });
  };
  const handleSlotUploadRemove = (index: number) => {
    const slot = config.compCard?.slots[index];
    if (slot?.source.startsWith(COMP_CARD_UPLOAD_PREFIX)) {
      removeImg(slot.source);
    }
  };

  const slotUploadPreviews: Record<number, string | null> = {};
  if (config.compCard) {
    config.compCard.slots.forEach((slot, i) => {
      if (slot.source.startsWith(COMP_CARD_UPLOAD_PREFIX)) {
        slotUploadPreviews[i] = images.get(slot.source)?.objectUrl ?? slot.source;
      }
    });
  }

  const exportImageFiles: ImageMap = new Map();
  const usedNames = new Set<string>();
  for (const [, { file }] of images) {
    exportImageFiles.set(toSafeFilename(file.name, undefined, usedNames), file);
  }

  const code = generateSiteConfigCode(config);

  const discardDraft = () => {
    clearDraftConfig();
    clearDraftImages().catch(() => {});
    setDraftAvailable(false);
  };

  const restoreDraft = async () => {
    const draftConfig = loadDraftConfig();
    const draftImages = await loadDraftImages();
    if (draftConfig) {
      setHistory([]);
      setConfig(draftConfig);
    }
    if (draftImages.size > 0) {
      setImages((prev) => {
        const next = new Map(prev);
        for (const [path, file] of draftImages) {
          const old = next.get(path);
          if (old) URL.revokeObjectURL(old.objectUrl);
          const objectUrl = URL.createObjectURL(file);
          objectUrlsRef.current.push(objectUrl);
          next.set(path, { file, objectUrl });
        }
        return next;
      });
    }
    setDraftAvailable(false);
  };

  const reset = () => {
    for (const url of objectUrlsRef.current) URL.revokeObjectURL(url);
    objectUrlsRef.current = [];
    setImages(new Map());
    setSizeInfo(new Map());
    setHistory([]);
    setConfig(structuredClone(siteConfig));
  };

  const clear = () => {
    for (const url of objectUrlsRef.current) URL.revokeObjectURL(url);
    objectUrlsRef.current = [];
    setImages(new Map());
    setSizeInfo(new Map());
    setHistory([]);
    setConfig(blankConfig());
  };

  const handleSaved = () => {
    clearDraftConfig();
    clearDraftImages().catch(() => {});
    setDraftAvailable(false);
  };

  const sectionCls = "border border-line rounded-theme p-4 flex flex-col gap-4";

  return (
    <div className="min-h-screen bg-bg text-ink font-sans">
      <div className="mx-auto max-w-2xl px-4 pb-32 pt-10 flex flex-col gap-6">
        {draftAvailable && (
          <div className="flex flex-wrap items-center justify-between gap-3 border border-line bg-surface rounded-theme px-4 py-3">
            <span className="text-sm text-ink">A draft from a previous session is available.</span>
            <span className="flex gap-2">
              <button type="button" onClick={restoreDraft}
                className="border border-accent px-3 py-1.5 text-sm text-accent rounded-theme">
                Restore draft
              </button>
              <button type="button" onClick={discardDraft}
                className="border border-line px-3 py-1.5 text-sm text-ink rounded-theme">
                Discard
              </button>
            </span>
          </div>
        )}

        <div className="flex items-center justify-between gap-4">
          <h1 className="text-lg font-medium text-ink">Portfolio Builder</h1>
          <span className="flex gap-2">
            <button type="button" onClick={undo} disabled={history.length === 0} title="Undo last edit"
              className="flex items-center gap-1.5 border border-line px-3 py-1.5 text-sm text-ink rounded-theme disabled:opacity-30">
              <Undo2 className="h-3.5 w-3.5" />
              Undo
            </button>
            <button type="button" onClick={reset} title="Reset to current site.config.ts"
              className="flex items-center gap-1.5 border border-line px-3 py-1.5 text-sm text-ink rounded-theme">
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
            <button type="button" onClick={clear} title="Start blank for a new client"
              className="flex items-center gap-1.5 border border-line px-3 py-1.5 text-sm text-ink rounded-theme">
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          </span>
        </div>

        <label className="flex items-center gap-2 text-sm text-ink -mt-2">
          <input
            type="checkbox"
            checked={optimizeEnabled}
            onChange={(e) => setOptimizeEnabled(e.target.checked)}
          />
          Optimize uploaded images (resize + WebP)
          <span className="text-xs text-muted">— uncheck to keep full resolution</span>
        </label>

        <div className={sectionCls}>
          <ThemeSection theme={config.theme} onChange={(theme: ThemeConfig) => updateConfig((c) => ({ ...c, theme }))} />
        </div>
        <div className={sectionCls}>
          <MetaSection
            meta={config.meta}
            profile={config.profile}
            avatarPreview={avatarPreview}
            avatarSizeLabel={describeOptimization(sizeInfo.get(avatarPath))}
            onMetaChange={(meta: SiteMeta) => updateConfig((c) => ({ ...c, meta }))}
            onProfileChange={(profile: Profile) => updateConfig((c) => ({ ...c, profile }))}
            onAvatarFile={handleAvatarFile}
            onAvatarRemove={handleAvatarRemove}
          />
        </div>
        <div className={sectionCls}>
          <ShowreelSection
            showreel={config.showreel}
            onChange={(showreel: Showreel | undefined) => updateConfig((c) => ({ ...c, showreel }))}
          />
        </div>
        <div className={sectionCls}>
          <CreditsSection
            credits={config.credits}
            thumbnailPreviews={creditThumbPreviews}
            thumbnailSizeLabels={creditThumbSizeLabels}
            onChange={(credits: Credit[]) => updateConfig((c) => ({ ...c, credits }))}
            onThumbnailFile={handleCreditThumbFile}
            onThumbnailRemove={handleCreditThumbRemove}
          />
        </div>
        <div className={sectionCls}>
          <AlbumsSection
            albums={config.albums}
            photoPreviews={photoPreviews}
            photoSizeLabels={photoSizeLabels}
            onChange={(albums: Album[]) => updateConfig((c) => ({ ...c, albums }))}
            onPhotoFiles={handlePhotoFiles}
            onPhotoRemove={handlePhotoRemove}
          />
        </div>
        <div className={sectionCls}>
          <CompCardSection
            compCard={config.compCard}
            profile={config.profile}
            albums={config.albums}
            credits={config.credits}
            avatarPreview={avatarPreview}
            photoPreviews={photoPreviews}
            slotUploadPreviews={slotUploadPreviews}
            onChange={(compCard: CompCardConfig | undefined) => updateConfig((c) => ({ ...c, compCard }))}
            onSlotUploadFile={handleSlotUploadFile}
            onSlotUploadRemove={handleSlotUploadRemove}
          />
        </div>
        <div className={sectionCls}>
          <ContactSection
            contact={config.contact}
            onChange={(contact: Contact) => updateConfig((c) => ({ ...c, contact }))}
          />
        </div>

        <div className="border border-line rounded-theme overflow-hidden">
          <button type="button" onClick={() => setPreviewOpen((v) => !v)} aria-expanded={previewOpen}
            className="flex w-full items-center justify-between gap-2 px-4 py-3 text-sm text-ink bg-surface">
            <span>Preview generated <code>site.config.ts</code></span>
            <ChevronDown className={`h-4 w-4 transition-transform ${previewOpen ? "rotate-180" : ""}`} aria-hidden="true" />
          </button>
          {previewOpen && (
            <pre className="overflow-x-auto bg-bg p-4 text-xs text-ink leading-relaxed">
              <code>{code}</code>
            </pre>
          )}
        </div>
      </div>

      <ActionBar config={config} imageFiles={exportImageFiles} onSaved={handleSaved} />
    </div>
  );
}
