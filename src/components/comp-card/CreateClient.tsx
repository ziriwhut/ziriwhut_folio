"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, Download, Printer, Trash, X } from "lucide-react";
import type {
  CompCardColorMode,
  CompCardContactItem,
  CompCardCreditRow,
  CompCardPhoto,
  CompCardRenderData,
  CompCardStat,
  CompCardTemplate,
  CropState,
} from "@/lib/comp-card/types";
import { DEFAULT_CROP } from "@/lib/comp-card/types";
import {
  classicLayout,
  hero3SubLayout,
  MAX_CLASSIC_PHOTOS,
  MAX_HERO_3SUB_PHOTOS,
  type ClassicLayout,
  type Hero3SubLayout,
} from "@/lib/comp-card/layouts";
import CompCardSheet from "./CompCardSheet";
import { ImageCropModal } from "./ImageCropModal";
import { downloadCompCardPng } from "@/lib/comp-card/renderer";

const MAX_CREDITS = 5;

type Tab = "edit" | "preview";

interface SlotState {
  id: string;
  objectUrl: string | null;
  crop: CropState;
}

interface CreditFormRow {
  id: string;
  title: string;
  role: string;
  category: string;
  year: string;
}

function randomId(): string {
  return Math.random().toString(36).slice(2);
}

function newSlot(): SlotState {
  return { id: randomId(), objectUrl: null, crop: DEFAULT_CROP };
}

function newCredit(): CreditFormRow {
  return { id: randomId(), title: "", role: "", category: "", year: "" };
}

function maxSlotsFor(template: CompCardTemplate): number {
  return template === "classic" ? 1 + MAX_CLASSIC_PHOTOS : MAX_HERO_3SUB_PHOTOS;
}

function slotLabel(template: CompCardTemplate, index: number): string {
  if (template === "classic") return index === 0 ? "รูปหลัก (Avatar)" : `รูปที่ ${index}`;
  return index === 0 ? "รูปหลัก (Hero)" : `รูปย่อยที่ ${index}`;
}

const inputCls =
  "w-full rounded-theme border border-line bg-bg px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none";
const labelCls = "text-xs uppercase tracking-wide text-muted";
const btnOutline =
  "flex items-center gap-1.5 rounded-theme border border-line bg-bg px-3 py-1.5 text-sm text-ink transition-colors hover:border-accent disabled:opacity-40 disabled:hover:border-line";
const btnPrimary =
  "flex items-center gap-1.5 rounded-theme bg-accent px-4 py-1.5 text-sm font-medium text-bg transition-opacity hover:opacity-80 disabled:opacity-40";
const iconBtn =
  "rounded-theme border border-line p-1 text-ink transition-colors hover:border-accent disabled:opacity-30 disabled:hover:border-line";

/**
 * Public, 100% client-side Comp Card authoring tool (COMP_CARD_PLAN.md §5/C4).
 * Hard zero-storage contract: no localStorage/sessionStorage/IndexedDB/
 * cookies/network uploads anywhere in this file. Every picked photo becomes
 * an in-memory `File` + `URL.createObjectURL` pair, tracked in
 * `objectUrlsRef` and revoked on replace/remove/clear/unmount — the same
 * pattern BuilderClient uses for drafts, minus the persistence layer.
 */
export default function CreateClient() {
  const [tab, setTab] = useState<Tab>("edit");
  const [template, setTemplate] = useState<CompCardTemplate>("classic");
  const [colorMode, setColorMode] = useState<CompCardColorMode>("light");

  const [name, setName] = useState("");
  const [stageName, setStageName] = useState("");
  const [tagline, setTagline] = useState("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [languages, setLanguages] = useState("");
  const [location, setLocation] = useState("");
  const [availability, setAvailability] = useState("");

  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [line, setLine] = useState("");
  const [instagram, setInstagram] = useState("");

  const [credits, setCredits] = useState<CreditFormRow[]>([]);
  const [slots, setSlots] = useState<SlotState[]>([newSlot()]);
  const [editingSlot, setEditingSlot] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  // Every object URL ever issued is tracked here and revoked on unmount —
  // nothing from an authoring session outlives the tab it was opened in.
  const objectUrlsRef = useRef<string[]>([]);
  const fileInputRefs = useRef<Record<number, HTMLInputElement | null>>({});

  useEffect(() => {
    return () => {
      for (const url of objectUrlsRef.current) URL.revokeObjectURL(url);
      objectUrlsRef.current = [];
    };
  }, []);

  const maxSlots = maxSlotsFor(template);

  // Clamp slot count when switching templates, revoking any trimmed slots'
  // object URLs so nothing outlives the template it was picked for.
  useEffect(() => {
    setSlots((prev) => {
      const max = maxSlotsFor(template);
      if (prev.length <= max) return prev;
      const trimmed = prev.slice(max);
      for (const s of trimmed) {
        if (s.objectUrl) {
          URL.revokeObjectURL(s.objectUrl);
          objectUrlsRef.current = objectUrlsRef.current.filter((u) => u !== s.objectUrl);
        }
      }
      return prev.slice(0, max);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template]);

  const setSlotFile = (index: number, file: File) => {
    setSlots((prev) => {
      const next = [...prev];
      const old = next[index];
      if (old.objectUrl) {
        URL.revokeObjectURL(old.objectUrl);
        objectUrlsRef.current = objectUrlsRef.current.filter((u) => u !== old.objectUrl);
      }
      const objectUrl = URL.createObjectURL(file);
      objectUrlsRef.current.push(objectUrl);
      next[index] = { ...old, objectUrl, crop: DEFAULT_CROP };
      return next;
    });
  };

  const removeSlotPhoto = (index: number) => {
    setSlots((prev) => {
      const next = [...prev];
      const old = next[index];
      if (old.objectUrl) {
        URL.revokeObjectURL(old.objectUrl);
        objectUrlsRef.current = objectUrlsRef.current.filter((u) => u !== old.objectUrl);
      }
      next[index] = { ...old, objectUrl: null, crop: DEFAULT_CROP };
      return next;
    });
  };

  const addSlot = () => setSlots((prev) => (prev.length >= maxSlots ? prev : [...prev, newSlot()]));

  const removeSlot = (index: number) => {
    if (index === 0) return;
    setSlots((prev) => {
      const old = prev[index];
      if (old.objectUrl) {
        URL.revokeObjectURL(old.objectUrl);
        objectUrlsRef.current = objectUrlsRef.current.filter((u) => u !== old.objectUrl);
      }
      return prev.filter((_, i) => i !== index);
    });
  };

  const moveSlot = (index: number, dir: -1 | 1) => {
    if (index === 0) return;
    setSlots((prev) => {
      const target = index + dir;
      if (target < 1 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const handleFilePick = (index: number, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setSlotFile(index, file);
    e.target.value = "";
  };

  const addCredit = () => setCredits((prev) => (prev.length >= MAX_CREDITS ? prev : [...prev, newCredit()]));
  const removeCredit = (id: string) => setCredits((prev) => prev.filter((c) => c.id !== id));
  const updateCredit = (id: string, patch: Partial<CreditFormRow>) =>
    setCredits((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));

  const clearAll = () => {
    for (const s of slots) {
      if (s.objectUrl) URL.revokeObjectURL(s.objectUrl);
    }
    objectUrlsRef.current = [];
    setSlots([newSlot()]);
    setName("");
    setStageName("");
    setTagline("");
    setHeight("");
    setWeight("");
    setLanguages("");
    setLocation("");
    setAvailability("");
    setEmail("");
    setPhone("");
    setLine("");
    setInstagram("");
    setCredits([]);
    setTemplate("classic");
    setColorMode("light");
    setExportNotice(null);
  };

  const handleClearAll = () => {
    if (window.confirm("ยืนยันการล้างข้อมูลทั้งหมด? การดำเนินการนี้ไม่สามารถย้อนกลับได้")) {
      clearAll();
    }
  };

  // ---- Derived render data -------------------------------------------------

  const stats: CompCardStat[] = [];
  if (height.trim()) stats.push({ label: "Height", value: height.trim() });
  if (weight.trim()) stats.push({ label: "Weight", value: weight.trim() });
  if (languages.trim()) stats.push({ label: "Languages", value: languages.trim() });
  if (location.trim()) stats.push({ label: "Location", value: location.trim() });
  if (availability.trim()) stats.push({ label: "Availability", value: availability.trim() });

  const contact: CompCardContactItem[] = [];
  if (email.trim()) contact.push({ label: "Email", value: email.trim() });
  if (phone.trim()) contact.push({ label: "Phone", value: phone.trim() });
  if (line.trim()) contact.push({ label: "LINE", value: `LINE: ${line.trim()}` });
  if (instagram.trim()) contact.push({ label: "Instagram", value: instagram.trim() });

  const creditRows: CompCardCreditRow[] = credits
    .filter((c) => c.title.trim())
    .map((c) => ({
      id: c.id,
      title: c.title.trim(),
      role: c.role.trim(),
      category: c.category.trim(),
      year: c.year.trim(),
    }));

  const photos: CompCardPhoto[] = slots
    .filter((s) => s.objectUrl)
    .map((s) => ({ slotId: s.id, src: s.objectUrl!, alt: "", crop: s.crop }));

  const renderData: CompCardRenderData = {
    template,
    colorMode,
    name: name.trim() || "Your Name / ชื่อของคุณ",
    stageName: stageName.trim() || undefined,
    tagline: tagline.trim() || undefined,
    stats,
    photos,
    credits: creditRows,
    contact,
  };

  // ---- Slot rect / aspect ratio, for the crop modal -------------------------
  // Same geometry (layouts.ts) the live preview and the PNG exporter use, so
  // the crop frame shown here matches both pixel-for-pixel.

  const bodyOrSubCount = template === "classic" ? Math.max(1, slots.length - 1) : Math.max(1, slots.length);
  const layout =
    template === "classic"
      ? classicLayout(bodyOrSubCount, creditRows.length)
      : hero3SubLayout(bodyOrSubCount);

  const slotRect = (index: number) => {
    if (template === "classic") {
      return index === 0
        ? (layout as ClassicLayout).avatar
        : (layout as ClassicLayout).photoSlots[index - 1];
    }
    return (layout as Hero3SubLayout).photoSlots[index];
  };

  // ---- Export actions ---------------------------------------------------

  const handleDownloadPng = async () => {
    setExporting(true);
    setExportNotice(null);
    try {
      await downloadCompCardPng(renderData, {
        onFallback: () => setExportNotice("ลดความละเอียดลงเหลือ 200 DPI เนื่องจากหน่วยความจำไม่พอ"),
      });
    } catch {
      setExportNotice("ไม่สามารถสร้างไฟล์ PNG ได้ ลองอีกครั้ง");
    } finally {
      setExporting(false);
    }
  };

  const handlePrint = () => window.print();

  const editingRect = editingSlot !== null ? slotRect(editingSlot) : null;
  const editingSlotData = editingSlot !== null ? slots[editingSlot] : null;

  return (
    <div className="min-h-screen bg-bg text-ink font-sans">
      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-8 md:py-10">
        <div className="no-print flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="text-lg font-medium text-ink">สร้าง Comp Card ของคุณเอง</h1>
            <p className="max-w-md text-xs text-muted">
              รูปภาพและข้อมูลทั้งหมดประมวลผลบนเครื่องของคุณเท่านั้น ไม่มีการอัปโหลดหรือจัดเก็บไว้บนเซิร์ฟเวอร์
            </p>
          </div>
          <Link href="/comp-card" className="shrink-0 text-xs text-muted transition-colors hover:text-ink">
            ← กลับไปที่ Comp Card
          </Link>
        </div>

        <div className="no-print flex overflow-hidden rounded-theme border border-line text-sm md:hidden">
          <button
            type="button"
            onClick={() => setTab("edit")}
            aria-pressed={tab === "edit"}
            className={`flex-1 px-3 py-2 transition-colors ${tab === "edit" ? "bg-accent text-bg" : "bg-bg text-ink"}`}
          >
            แก้ไขข้อมูล
          </button>
          <button
            type="button"
            onClick={() => setTab("preview")}
            aria-pressed={tab === "preview"}
            className={`flex-1 px-3 py-2 transition-colors ${tab === "preview" ? "bg-accent text-bg" : "bg-bg text-ink"}`}
          >
            พรีวิว
          </button>
        </div>

        <div className="flex flex-col items-start gap-6 md:flex-row">
          {/* Form panel */}
          <div
            className={`no-print flex w-full flex-col gap-5 md:block md:w-[380px] md:shrink-0 ${
              tab === "edit" ? "block" : "hidden"
            }`}
          >
            <section className="flex flex-col gap-3">
              <h2 className={labelCls}>Template</h2>
              <div className="flex overflow-hidden rounded-theme border border-line text-sm">
                <button
                  type="button"
                  onClick={() => setTemplate("classic")}
                  aria-pressed={template === "classic"}
                  className={`flex-1 px-3 py-2 transition-colors ${template === "classic" ? "bg-accent text-bg" : "bg-bg text-ink"}`}
                >
                  Classic
                </button>
                <button
                  type="button"
                  onClick={() => setTemplate("hero-3sub")}
                  aria-pressed={template === "hero-3sub"}
                  className={`flex-1 px-3 py-2 transition-colors ${template === "hero-3sub" ? "bg-accent text-bg" : "bg-bg text-ink"}`}
                >
                  4:3 Hero + 3 รูปย่อย
                </button>
              </div>
            </section>

            <section className="flex flex-col gap-3">
              <h2 className={labelCls}>โทนสี</h2>
              <div className="flex overflow-hidden rounded-theme border border-line text-sm">
                <button
                  type="button"
                  onClick={() => setColorMode("light")}
                  aria-pressed={colorMode === "light"}
                  className={`flex-1 px-3 py-2 transition-colors ${colorMode === "light" ? "bg-accent text-bg" : "bg-bg text-ink"}`}
                >
                  สีขาว (Light)
                </button>
                <button
                  type="button"
                  onClick={() => setColorMode("dark")}
                  aria-pressed={colorMode === "dark"}
                  className={`flex-1 px-3 py-2 transition-colors ${colorMode === "dark" ? "bg-accent text-bg" : "bg-bg text-ink"}`}
                >
                  สีดำ (Dark)
                </button>
              </div>
            </section>

            <section className="flex flex-col gap-3 border-t border-line pt-4">
              <h2 className={labelCls}>ข้อมูลส่วนตัว</h2>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-muted">Name / ชื่อ</span>
                <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-muted">Stage Name / ชื่อในวงการ</span>
                <input className={inputCls} value={stageName} onChange={(e) => setStageName(e.target.value)} />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-muted">Tagline</span>
                <input className={inputCls} value={tagline} onChange={(e) => setTagline(e.target.value)} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-muted">Height</span>
                  <input className={inputCls} value={height} onChange={(e) => setHeight(e.target.value)} placeholder="170 cm" />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-muted">Weight</span>
                  <input className={inputCls} value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="55 kg" />
                </label>
              </div>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-muted">Languages</span>
                <input className={inputCls} value={languages} onChange={(e) => setLanguages(e.target.value)} placeholder="Thai, English" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-muted">Location</span>
                  <input className={inputCls} value={location} onChange={(e) => setLocation(e.target.value)} />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-muted">Availability</span>
                  <input className={inputCls} value={availability} onChange={(e) => setAvailability(e.target.value)} />
                </label>
              </div>
            </section>

            <section className="flex flex-col gap-3 border-t border-line pt-4">
              <h2 className={labelCls}>รูปภาพ</h2>
              {slots.map((slot, i) => (
                <div key={slot.id} className="flex flex-col gap-2 rounded-theme border border-line p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted">{slotLabel(template, i)}</span>
                    {i > 0 && (
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={() => moveSlot(i, -1)} disabled={i === 1} aria-label="เลื่อนขึ้น" className={iconBtn}>
                          <ChevronUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveSlot(i, 1)}
                          disabled={i === slots.length - 1}
                          aria-label="เลื่อนลง"
                          className={iconBtn}
                        >
                          <ChevronDown className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => removeSlot(i)} aria-label="ลบช่องรูป" className={iconBtn}>
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    {slot.objectUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={slot.objectUrl}
                        alt=""
                        className="h-16 w-24 flex-shrink-0 rounded-theme border border-line object-cover"
                      />
                    ) : (
                      <div className="h-16 w-24 flex-shrink-0 rounded-theme border border-dashed border-line" />
                    )}
                    <div className="flex flex-1 flex-col gap-2">
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => fileInputRefs.current[i]?.click()} className={btnOutline}>
                          {slot.objectUrl ? "เปลี่ยนรูป" : "อัปโหลดรูป"}
                        </button>
                        <input
                          ref={(el) => {
                            fileInputRefs.current[i] = el;
                          }}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleFilePick(i, e)}
                        />
                        {slot.objectUrl && (
                          <button type="button" onClick={() => removeSlotPhoto(i)} className={btnOutline}>
                            ลบรูป
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditingSlot(i)}
                          disabled={!slot.objectUrl}
                          className={btnOutline}
                        >
                          ครอปรูป
                        </button>
                      </div>
                      <span className="text-[11px] text-muted">ไฟล์ต้นฉบับ — ไม่มีการลดขนาดหรือแปลงไฟล์</span>
                    </div>
                  </div>
                </div>
              ))}
              <button type="button" onClick={addSlot} disabled={slots.length >= maxSlots} className={`${btnOutline} self-start`}>
                + เพิ่มช่องรูป
              </button>
            </section>

            <section className="flex flex-col gap-3 border-t border-line pt-4">
              <h2 className={labelCls}>ผลงาน (สูงสุด {MAX_CREDITS} รายการ)</h2>
              {credits.map((c) => (
                <div key={c.id} className="flex flex-col gap-2 rounded-theme border border-line p-3">
                  <div className="flex items-center gap-2">
                    <input
                      className={inputCls}
                      placeholder="ชื่อผลงาน / Title"
                      value={c.title}
                      onChange={(e) => updateCredit(c.id, { title: e.target.value })}
                    />
                    <button type="button" onClick={() => removeCredit(c.id)} aria-label="ลบผลงาน" className={`${iconBtn} shrink-0`}>
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      className={inputCls}
                      placeholder="บทบาท"
                      value={c.role}
                      onChange={(e) => updateCredit(c.id, { role: e.target.value })}
                    />
                    <input
                      className={inputCls}
                      placeholder="ประเภท"
                      value={c.category}
                      onChange={(e) => updateCredit(c.id, { category: e.target.value })}
                    />
                    <input
                      className={inputCls}
                      placeholder="ปี"
                      value={c.year}
                      onChange={(e) => updateCredit(c.id, { year: e.target.value })}
                    />
                  </div>
                </div>
              ))}
              <button type="button" onClick={addCredit} disabled={credits.length >= MAX_CREDITS} className={`${btnOutline} self-start`}>
                + เพิ่มผลงาน
              </button>
            </section>

            <section className="flex flex-col gap-3 border-t border-line pt-4">
              <h2 className={labelCls}>ช่องทางติดต่อ</h2>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-muted">Email</span>
                <input className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-muted">Phone</span>
                <input className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-muted">LINE</span>
                <input className={inputCls} value={line} onChange={(e) => setLine(e.target.value)} />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-muted">Instagram</span>
                <input className={inputCls} value={instagram} onChange={(e) => setInstagram(e.target.value)} />
              </label>
            </section>
          </div>

          {/* Preview panel — forced visible during print regardless of the
              mobile tab in view, since it is the only thing print should show. */}
          <div
            className={`print-force-visible w-full min-w-0 flex-1 md:block ${tab === "preview" ? "block" : "hidden"}`}
          >
            <div className="flex justify-center">
              <CompCardSheet data={renderData} />
            </div>
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center justify-center gap-3 border-t border-line pt-4">
          <button type="button" onClick={handleDownloadPng} disabled={exporting} className={btnPrimary}>
            <Download className="h-3.5 w-3.5" />
            {exporting ? "กำลังสร้างไฟล์..." : "ดาวน์โหลด PNG (300 DPI)"}
          </button>
          <button type="button" onClick={handlePrint} className={btnOutline}>
            <Printer className="h-3.5 w-3.5" />
            พิมพ์ / บันทึกเป็น PDF
          </button>
          <button type="button" onClick={handleClearAll} className={btnOutline}>
            <Trash className="h-3.5 w-3.5" />
            ล้างข้อมูลทั้งหมด
          </button>
        </div>
        {exportNotice && <p className="no-print text-center text-xs text-muted">{exportNotice}</p>}
      </div>

      {editingSlot !== null && editingRect && editingSlotData && (
        <ImageCropModal
          open
          aspectRatio={editingRect.w / editingRect.h}
          imageSrc={editingSlotData.objectUrl ?? ""}
          initialCrop={editingSlotData.crop}
          title={`${slotLabel(template, editingSlot)} / ครอปรูป`}
          onApply={(crop) => {
            setSlots((prev) => prev.map((s, i) => (i === editingSlot ? { ...s, crop } : s)));
            setEditingSlot(null);
          }}
          onCancel={() => setEditingSlot(null)}
        />
      )}
    </div>
  );
}
