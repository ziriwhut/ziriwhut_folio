import type { PortfolioConfig } from "@/types/portfolio";

/** Returns a warning string if the file exceeds 2 MB, otherwise null. */
export function checkImageSizeWarning(file: File): string | null {
  return file.size > 2 * 1024 * 1024
    ? `${file.name} is ${(file.size / (1024 * 1024)).toFixed(1)} MB — files over 2 MB slow page loads.`
    : null;
}

/**
 * Converts an arbitrary filename to a safe lowercase ASCII kebab-case name,
 * preserving extension. Tracks used names in `used` to prevent collisions.
 */
export function toSafeFilename(
  original: string,
  forcedExt?: string,
  used: Set<string> = new Set()
): string {
  const basename = original.replace(/.*[\\/]/, "");
  const dotIdx = basename.lastIndexOf(".");
  const rawName = dotIdx > 0 ? basename.slice(0, dotIdx) : basename;
  const rawExt = dotIdx > 0 ? basename.slice(dotIdx + 1).toLowerCase() : "";
  const ext = forcedExt ? forcedExt.toLowerCase().replace(/^\./, "") : rawExt;

  const slug =
    rawName
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^\x00-\x7F]/g, "-")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "image";

  const candidate = ext ? `${slug}.${ext}` : slug;
  if (!used.has(candidate)) {
    used.add(candidate);
    return candidate;
  }
  let n = 2;
  while (true) {
    const name = ext ? `${slug}-${n}.${ext}` : `${slug}-${n}`;
    if (!used.has(name)) {
      used.add(name);
      return name;
    }
    n++;
  }
}

// ---------------------------------------------------------------------------
// Code generation
// ---------------------------------------------------------------------------

function s(v: string | undefined | null): string {
  if (v === undefined || v === null) return "undefined";
  return JSON.stringify(v);
}

function genTheme(c: PortfolioConfig): string {
  const t = c.theme;
  const lines = [`    preset: ${s(t.preset)},`];
  if (t.bg) lines.push(`    bg: ${s(t.bg)},`);
  if (t.surface) lines.push(`    surface: ${s(t.surface)},`);
  if (t.text) lines.push(`    text: ${s(t.text)},`);
  if (t.muted) lines.push(`    muted: ${s(t.muted)},`);
  if (t.accent) lines.push(`    accent: ${s(t.accent)},`);
  if (t.border) lines.push(`    border: ${s(t.border)},`);
  lines.push(`    radius: ${s(t.radius)},`);
  return `  theme: {\n${lines.join("\n")}\n  },`;
}

function genMeta(c: PortfolioConfig): string {
  const m = c.meta;
  const lines = [
    `    title: ${s(m.title)},`,
    `    description: ${s(m.description)},`,
  ];
  if (m.url) lines.push(`    url: ${s(m.url)},`);
  if (m.ogImage) lines.push(`    ogImage: ${s(m.ogImage)},`);
  return `  meta: {\n${lines.join("\n")}\n  },`;
}

function genProfile(c: PortfolioConfig): string {
  const p = c.profile;
  const st = p.stats;
  const statLines = [];
  if (st.height) statLines.push(`      height: ${s(st.height)},`);
  if (st.weight) statLines.push(`      weight: ${s(st.weight)},`);
  statLines.push(`      languages: [${st.languages.map(s).join(", ")}],`);
  statLines.push(`      location: ${s(st.location)},`);
  statLines.push(`      availability: ${s(st.availability)},`);
  const statsBlock = `    stats: {\n${statLines.join("\n")}\n    },`;
  const lines = [
    `    name: ${s(p.name)},`,
    `    stageName: ${s(p.stageName)},`,
    `    tagline: ${s(p.tagline)},`,
    `    bio: ${s(p.bio)},`,
    `    avatar: ${s(p.avatar)},`,
    statsBlock,
  ];
  return `  profile: {\n${lines.join("\n")}\n  },`;
}

function genShowreel(c: PortfolioConfig): string {
  if (!c.showreel?.embedUrl) return "";
  return `  showreel: {\n    embedUrl: ${s(c.showreel.embedUrl)},\n  },`;
}

function genCredits(c: PortfolioConfig): string {
  if (!c.credits.length) return "  credits: [],";
  const items = c.credits.map((cr) => {
    const lines = [
      `      id: ${s(cr.id)},`,
      `      title: ${s(cr.title)},`,
      `      role: ${s(cr.role)},`,
      `      category: ${s(cr.category)},`,
      `      year: ${s(cr.year)},`,
      `      clientOrProduction: ${s(cr.clientOrProduction)},`,
      `      mediaUsage: ${s(cr.mediaUsage)},`,
    ];
    if (cr.watchUrl) lines.push(`      watchUrl: ${s(cr.watchUrl)},`);
    if (cr.thumbnail) lines.push(`      thumbnail: ${s(cr.thumbnail)},`);
    if (cr.featured) lines.push(`      featured: true,`);
    if (cr.usageStatus) lines.push(`      usageStatus: ${s(cr.usageStatus)},`);
    return `    {\n${lines.join("\n")}\n    }`;
  });
  return `  credits: [\n${items.join(",\n")},\n  ],`;
}

function genAlbums(c: PortfolioConfig): string {
  if (!c.albums.length) return "  albums: [],";
  const items = c.albums.map((al) => {
    const photos = al.photos.map((ph) => {
      const lines = [`        src: ${s(ph.src)},`, `        alt: ${s(ph.alt)},`];
      if (ph.caption) lines.push(`        caption: ${s(ph.caption)},`);
      return `      {\n${lines.join("\n")}\n      }`;
    });
    const photosBlock = photos.length
      ? `      photos: [\n${photos.join(",\n")},\n      ],`
      : `      photos: [],`;
    const lines = [
      `      id: ${s(al.id)},`,
      `      title: ${s(al.title)},`,
      `      description: ${s(al.description)},`,
      photosBlock,
    ];
    return `    {\n${lines.join("\n")}\n    }`;
  });
  return `  albums: [\n${items.join(",\n")},\n  ],`;
}

function genCompCard(c: PortfolioConfig): string {
  const cc = c.compCard;
  if (!cc) return "";
  const slots = cc.slots.map((slot) => {
    const lines = [`      source: ${s(slot.source)},`];
    if (slot.crop) {
      lines.push(
        `      crop: { zoom: ${slot.crop.zoom}, offsetX: ${slot.crop.offsetX}, offsetY: ${slot.crop.offsetY} },`
      );
    }
    return `    {\n${lines.join("\n")}\n    }`;
  });
  const lines = [
    `    template: ${s(cc.template)},`,
    `    colorMode: ${s(cc.colorMode)},`,
    slots.length
      ? `    slots: [\n${slots.join(",\n")},\n    ],`
      : `    slots: [],`,
  ];
  if (cc.creditIds?.length) {
    lines.push(`    creditIds: [${cc.creditIds.map(s).join(", ")}],`);
  }
  return `  compCard: {\n${lines.join("\n")}\n  },`;
}

function genContact(c: PortfolioConfig): string {
  const ct = c.contact;
  const lines = [
    `    email: ${s(ct.email)},`,
    `    phone: ${s(ct.phone)},`,
    `    line: ${s(ct.line)},`,
    `    instagram: ${s(ct.instagram)},`,
  ];
  if (ct.manager) lines.push(`    manager: ${s(ct.manager)},`);
  if (ct.hidePhone) lines.push(`    hidePhone: true,`);
  return `  contact: {\n${lines.join("\n")}\n  },`;
}

/** Generates valid TypeScript source for `src/config/site.config.ts`. */
export function generateSiteConfigCode(config: PortfolioConfig): string {
  const sections = [genTheme(config), genMeta(config), genProfile(config)];
  const showreel = genShowreel(config);
  if (showreel) sections.push(showreel);
  sections.push(genCredits(config));
  sections.push(genAlbums(config));
  const compCard = genCompCard(config);
  if (compCard) sections.push(compCard);
  sections.push(genContact(config));

  return [
    `import type { PortfolioConfig } from "@/types/portfolio";`,
    ``,
    `export const siteConfig: PortfolioConfig = {`,
    sections.join("\n"),
    `};`,
    ``,
  ].join("\n");
}
