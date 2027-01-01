#!/usr/bin/env node
// Verifies image assets referenced by src/config/site.config.ts exist in
// public/ with an exact, case-sensitive filename match. Also warns about
// large files, orphan images, and a missing OG preview image.
//
// Node built-ins only — no new dependencies.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const CONFIG_PATH = join(ROOT, "src", "config", "site.config.ts");
const PUBLIC_DIR = join(ROOT, "public");

const LARGE_FILE_BYTES = 500 * 1024; // 500 KB
const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|svg)$/i;
// Matches quoted local image paths like "/images/foo/bar.jpg" — must start
// with a leading slash so remote URLs (http/https) are never matched.
const PATH_IN_QUOTES_RE = /["'](\/[A-Za-z0-9_\-./]+\.(?:png|jpe?g|webp|gif|svg))["']/gi;

function readConfigSource() {
  try {
    return readFileSync(CONFIG_PATH, "utf8");
  } catch (err) {
    console.error(`✗ Could not read ${relative(ROOT, CONFIG_PATH)}: ${err.message}`);
    process.exit(1);
  }
}

function extractReferencedPaths(source) {
  const paths = new Set();
  let match;
  while ((match = PATH_IN_QUOTES_RE.exec(source)) !== null) {
    paths.add(match[1]);
  }
  return [...paths];
}

/**
 * Case-sensitive existence check: walks the path's directory segments one by
 * one and compares against the real directory listing, so a mismatch like
 * "Vaseline.png" vs "vaseline.png" is caught even on Windows/macOS where the
 * underlying filesystem is case-insensitive.
 */
function resolveCaseSensitive(relPosixPath) {
  const segments = relPosixPath.split("/").filter(Boolean);
  let currentDir = PUBLIC_DIR;
  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];
    let entries;
    try {
      entries = readdirSync(currentDir);
    } catch {
      return { ok: false, reason: "missing-parent-dir" };
    }
    if (!entries.includes(segment)) {
      const caseInsensitiveMatch = entries.find(
        (e) => e.toLowerCase() === segment.toLowerCase()
      );
      return caseInsensitiveMatch
        ? { ok: false, reason: "case-mismatch", actual: caseInsensitiveMatch }
        : { ok: false, reason: "missing" };
    }
    currentDir = join(currentDir, segment);
  }
  return { ok: true, absolutePath: currentDir };
}

function walkImagesDir() {
  const imagesDir = join(PUBLIC_DIR, "images");
  const files = [];
  function walk(dir) {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (IMAGE_EXT_RE.test(entry.name)) {
        files.push(full);
      }
    }
  }
  walk(imagesDir);
  return files;
}

function toPublicUrlPath(absolutePath) {
  return "/" + relative(PUBLIC_DIR, absolutePath).split(sep).join("/");
}

function main() {
  const source = readConfigSource();
  const referenced = extractReferencedPaths(source);

  let hasError = false;
  const missingOrMismatched = [];
  const resolvedReferencedAbsolutePaths = new Set();

  for (const refPath of referenced) {
    const result = resolveCaseSensitive(refPath);
    if (result.ok) {
      resolvedReferencedAbsolutePaths.add(result.absolutePath);
    } else if (result.reason === "case-mismatch") {
      missingOrMismatched.push(
        `  ✗ ${refPath} — case mismatch (actual file: "${result.actual}")`
      );
      hasError = true;
    } else {
      missingOrMismatched.push(`  ✗ ${refPath} — file not found`);
      hasError = true;
    }
  }

  console.log(`Checked ${referenced.length} referenced image path(s).`);

  if (missingOrMismatched.length > 0) {
    console.error("\nMissing or case-mismatched assets:");
    console.error(missingOrMismatched.join("\n"));
  } else {
    console.log("✓ All referenced assets exist with exact case-sensitive paths.");
  }

  // Large-file warning (public/images/** only).
  const allImageFiles = walkImagesDir();
  const large = allImageFiles.filter((f) => statSync(f).size > LARGE_FILE_BYTES);
  if (large.length > 0) {
    console.warn(`\n⚠ ${large.length} file(s) in public/images/ exceed 500 KB:`);
    for (const f of large) {
      const kb = Math.round(statSync(f).size / 1024);
      console.warn(`  - ${toPublicUrlPath(f)} (${kb} KB)`);
    }
  }

  // Orphan images: present on disk under public/images/ but never referenced.
  const orphans = allImageFiles.filter(
    (f) => !resolvedReferencedAbsolutePaths.has(f)
  );
  if (orphans.length > 0) {
    console.warn(`\n⚠ ${orphans.length} orphan image(s) in public/images/ (unreferenced):`);
    for (const f of orphans) {
      console.warn(`  - ${toPublicUrlPath(f)}`);
    }
  }

  // Missing OG preview image: look for an og.* reference in config; flag if
  // absent entirely or unresolved.
  const ogImageMatch = source.match(/ogImage:\s*["'](\/[^"']+)["']/);
  if (!ogImageMatch) {
    console.warn("\n⚠ No meta.ogImage configured in site.config.ts — social link previews will have no image.");
  } else {
    const ogResult = resolveCaseSensitive(ogImageMatch[1]);
    if (!ogResult.ok) {
      console.error(`\n✗ meta.ogImage ("${ogImageMatch[1]}") does not resolve to a real file — social link previews will be broken.`);
      hasError = true;
    } else {
      console.log(`\n✓ OG preview image resolved: ${ogImageMatch[1]}`);
    }
  }

  if (hasError) {
    console.error("\ncheck:assets failed — fix the missing/mismatched paths above.");
    process.exit(1);
  }

  console.log("\ncheck:assets passed.");
}

main();
