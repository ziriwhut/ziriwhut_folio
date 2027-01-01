// Converts common YouTube/Vimeo URLs into safe embed URLs. Returns null for
// anything unrecognized so broken iframes never render.
const YOUTUBE_ID = /^[A-Za-z0-9_-]{6,}$/;
const VIMEO_ID = /^\d+$/;

export function getVideoEmbedUrl(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;

  const host = parsed.hostname.replace(/^www\./, '');
  const segments = parsed.pathname.split('/').filter(Boolean);

  if (host === 'youtube.com' || host === 'm.youtube.com') {
    if (segments[0] === 'embed' || segments[0] === 'shorts') {
      const id = segments[1] ?? '';
      return YOUTUBE_ID.test(id)
        ? `https://www.youtube.com/embed/${id}`
        : null;
    }
    if (segments[0] === 'watch') {
      const id = parsed.searchParams.get('v') ?? '';
      return YOUTUBE_ID.test(id)
        ? `https://www.youtube.com/embed/${id}`
        : null;
    }
    return null;
  }

  if (host === 'youtu.be') {
    const id = segments[0] ?? '';
    return YOUTUBE_ID.test(id) ? `https://www.youtube.com/embed/${id}` : null;
  }

  if (host === 'vimeo.com') {
    const id = segments[0] ?? '';
    return VIMEO_ID.test(id) ? `https://player.vimeo.com/video/${id}` : null;
  }

  if (host === 'player.vimeo.com') {
    if (segments[0] === 'video') {
      const id = segments[1] ?? '';
      return VIMEO_ID.test(id)
        ? `https://player.vimeo.com/video/${id}`
        : null;
    }
    return null;
  }

  return null;
}

// Derives a provider-hosted thumbnail for the video facade. Only YouTube
// exposes a thumbnail via a predictable static URL; Vimeo's thumbnail
// requires an oEmbed network call (out of scope here), so Vimeo sources
// return null and rely on an explicit `posterImage` in config instead.
export function getVideoThumbnailUrl(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;

  const host = parsed.hostname.replace(/^www\./, '');
  const segments = parsed.pathname.split('/').filter(Boolean);

  if (host === 'youtube.com' || host === 'm.youtube.com') {
    if (segments[0] === 'embed' || segments[0] === 'shorts') {
      const id = segments[1] ?? '';
      return YOUTUBE_ID.test(id)
        ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
        : null;
    }
    if (segments[0] === 'watch') {
      const id = parsed.searchParams.get('v') ?? '';
      return YOUTUBE_ID.test(id)
        ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
        : null;
    }
    return null;
  }

  if (host === 'youtu.be') {
    const id = segments[0] ?? '';
    return YOUTUBE_ID.test(id)
      ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
      : null;
  }

  // vimeo.com / player.vimeo.com: no static thumbnail URL without oEmbed.
  return null;
}
