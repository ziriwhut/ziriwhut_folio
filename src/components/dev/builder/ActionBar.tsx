"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Download, FolderOpen, Archive } from "lucide-react";
import type { PortfolioConfig } from "@/types/portfolio";
import { generateSiteConfigCode, toSafeFilename } from "@/lib/config-generator";

interface Props {
  config: PortfolioConfig;
  imageFiles: Map<string, File>;
  onSaved?: () => void;
}

// Minimal typing for the Chromium File System Access API entry point.
type FsaWindow = Window & {
  showDirectoryPicker?: (options?: {
    mode?: "read" | "readwrite";
  }) => Promise<FileSystemDirectoryHandle>;
};

export default function ActionBar({ config, imageFiles, onSaved }: Props) {
  const [copied, setCopied] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [hasFSA, setHasFSA] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setHasFSA("showDirectoryPicker" in window);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const pickDirectory = () =>
    (window as unknown as FsaWindow).showDirectoryPicker?.({ mode: "readwrite" });

  const code = generateSiteConfigCode(config);
  const hasImages = imageFiles.size > 0;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDownload = () => {
    const blob = new Blob([code], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "site.config.ts";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleZip = async () => {
    const JSZip = (await import("jszip")).default;
    const zip = new JSZip();
    const used = new Set<string>();
    zip.file("site.config.ts", code);
    for (const [, file] of imageFiles) {
      const name = toSafeFilename(file.name, undefined, used);
      zip.file(`images/${name}`, file);
    }
    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "portfolio-export.zip";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSave = async () => {
    setSaveStatus(null);
    try {
      const root = await pickDirectory();
      if (!root) {
        setSaveStatus("Error: directory picker unavailable.");
        return;
      }


      let srcDir: FileSystemDirectoryHandle;
      try {
        srcDir = await root.getDirectoryHandle("src", { create: false });
      } catch {
        setSaveStatus("Error: chosen folder does not contain a 'src' directory. Pick the project root.");
        return;
      }

      let configDir: FileSystemDirectoryHandle;
      try {
        configDir = await srcDir.getDirectoryHandle("config", { create: false });
      } catch {
        setSaveStatus("Error: src/config not found in chosen folder.");
        return;
      }

      const cfgHandle = await configDir.getFileHandle("site.config.ts", { create: true });
      const cfgWriter = await cfgHandle.createWritable();
      await cfgWriter.write(code);
      await cfgWriter.close();

      const written: string[] = ["src/config/site.config.ts"];

      if (imageFiles.size > 0) {
        const publicDir = await root.getDirectoryHandle("public", { create: true });
        const imagesDir = await publicDir.getDirectoryHandle("images", { create: true });
        const used = new Set<string>();
        for (const [, file] of imageFiles) {
          const safeName = toSafeFilename(file.name, undefined, used);
          const imgHandle = await imagesDir.getFileHandle(safeName, { create: true });
          const imgWriter = await imgHandle.createWritable();
          await imgWriter.write(file);
          await imgWriter.close();
          written.push(`public/images/${safeName}`);
        }
      }

      setSaveStatus(`Saved: ${written.join(", ")}`);
      onSaved?.();
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        setSaveStatus("Cancelled.");
      } else {
        setSaveStatus(`Error: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  };

  return (
    <div className="sticky bottom-0 z-10 border-t border-line bg-surface px-4 py-3 flex flex-wrap items-center gap-2">
      {hasFSA ? (
        <button type="button" onClick={handleSave}
          className="flex items-center gap-2 bg-accent px-3 py-2 text-sm text-bg rounded-theme">
          <FolderOpen className="h-4 w-4" aria-hidden="true" />
          Save to Project Folder
        </button>
      ) : (
        <span className="text-xs text-muted">
          Save to folder requires Chrome or Edge (File System Access API unavailable).
        </span>
      )}
      <button type="button" onClick={handleCopy}
        className="flex items-center gap-2 border border-line px-3 py-2 text-sm text-ink rounded-theme">
        {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
        {copied ? "Copied" : "Copy site.config.ts"}
      </button>
      <button type="button" onClick={handleDownload}
        className="flex items-center gap-2 border border-line px-3 py-2 text-sm text-ink rounded-theme">
        <Download className="h-4 w-4" aria-hidden="true" />
        Download site.config.ts
      </button>
      {hasImages && (
        <button type="button" onClick={handleZip}
          className="flex items-center gap-2 border border-line px-3 py-2 text-sm text-ink rounded-theme">
          <Archive className="h-4 w-4" aria-hidden="true" />
          Download images .zip
        </button>
      )}
      {saveStatus && (
        <span className={`text-xs w-full mt-1 ${saveStatus.startsWith("Error") ? "text-[#b94c0a]" : "text-ink"}`}>
          {saveStatus}
        </span>
      )}
    </div>
  );
}
