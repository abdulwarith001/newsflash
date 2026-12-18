import type { LiveChannelConfig } from '@/packs/types';
import { CURATED_YOUTUBE_LIVE_CHANNELS } from '@/packs/nigeria/sources';
import { isValidHttpsUrl, sanitizeText } from '@/lib/validation/schemas';

const IPTV_NIGERIA_M3U = 'https://iptv-org.github.io/iptv/countries/ng.m3u';
const IPTV_NEWS_M3U = 'https://iptv-org.github.io/iptv/categories/news.m3u';

// Only allow recognized Nigerian news/public broadcasters (exclude obscure non-news channels)
const ALLOWED_NIGERIA_NEWS_PATTERNS: RegExp[] = [
  /channels\s*tv|channels\s*television/i,
  /arise\s*news/i,
  /tvc\s*news/i,
  /news\s*central/i,
  /\bnta\b/i,
  /trust\s*tv/i,
  /plus\s*tv\s*africa/i,
  /\bait\b/i,
  /silverbird/i,
  /ogun\s*state\s*tv|ogtv/i,
  /lagos\s*tv|ltv/i,
  /galaxy\s*tv/i,
];

// International news networks prioritized for global & African coverage of Nigeria
const PRIORITY_INTERNATIONAL_PATTERNS: RegExp[] = [
  /al jazeera english/i,
  /africanews english/i,
  /france 24 english/i,
  /\bdw english\b/i,
  /trt world/i,
  /sky news/i,
  /euronews english/i,
  /bbc news/i,
  /cgtn africa/i,
  /reuters/i,
  /sabc news/i,
  /ktn news/i,
];

export interface ExtendedLiveChannel extends LiveChannelConfig {
  logoUrl?: string;
  region: 'nigeria' | 'international';
  groupTitle?: string;
  youtubeFallbackChannelId?: string;
  resolvedVideoId?: string;
  youtubeEmbeddable?: boolean;
}

interface ParsedM3uEntry {
  name: string;
  tvgId: string;
  logoUrl?: string;
  groupTitle?: string;
  url: string;
}

function parseM3uPlaylist(rawText: string): ParsedM3uEntry[] {
  const lines = rawText.split(/\r?\n/);
  const entries: ParsedM3uEntry[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line.startsWith('#EXTINF:')) continue;

    // Next non-comment, non-empty line is the stream URL
    let url = '';
    for (let j = i + 1; j < Math.min(i + 5, lines.length); j++) {
      const candidate = lines[j].trim();
      if (!candidate || candidate.startsWith('#')) continue;
      url = candidate;
      i = j;
      break;
    }

    if (!isValidHttpsUrl(url)) continue;
    // Focus on browser-playable HLS (.m3u8) streams
    if (!/\.m3u8(\?|$)/i.test(url) && !/m3u8/i.test(url)) continue;

    const commaIdx = line.lastIndexOf(',');
    const rawName = commaIdx >= 0 ? line.slice(commaIdx + 1).trim() : '';
    const name = sanitizeText(
      rawName.replace(/\s*\((?:1080p|720p|576p|480p|360p|240p|geo-blocked|not 24\/7)\)/gi, ''),
      72
    );
    if (!name) continue;

    // Skip explicitly geo-blocked streams so users hit far fewer dead links
    if (/\[geo-blocked\]/i.test(rawName)) continue;

    const tvgIdMatch = line.match(/tvg-id="([^"]*)"/i);
    const logoMatch = line.match(/tvg-logo="([^"]*)"/i);
    const groupMatch = line.match(/group-title="([^"]*)"/i);

    const logoCandidate = logoMatch?.[1]?.trim();

    entries.push({
      name,
      tvgId: tvgIdMatch?.[1]?.trim() || name.toLowerCase(),
      logoUrl: isValidHttpsUrl(logoCandidate) ? logoCandidate : undefined,
      groupTitle: groupMatch?.[1]?.trim() || undefined,
      url,
    });
  }

  return entries;
}

function groupIntoChannels(
  entries: ParsedM3uEntry[],
  region: 'nigeria' | 'international',
  limit: number
): ExtendedLiveChannel[] {
  const grouped = new Map<
    string,
    {
      name: string;
      logoUrl?: string;
      groupTitle?: string;
      urls: string[];
    }
  >();

  for (const e of entries) {
    const key = e.name.toLowerCase().replace(/[^a-z0-9]+/g, '');
    if (!key) continue;
    const existing = grouped.get(key);
    if (existing) {
      if (!existing.urls.includes(e.url)) existing.urls.push(e.url);
      if (!existing.logoUrl && e.logoUrl) existing.logoUrl = e.logoUrl;
    } else {
      grouped.set(key, {
        name: e.name,
        logoUrl: e.logoUrl,
        groupTitle: e.groupTitle,
        urls: [e.url],
      });
    }
  }

  const channels: ExtendedLiveChannel[] = Array.from(grouped.entries()).map(([key, g]) => ({
    id: `hls-${region}-${key}`,
    name: g.name,
    shortName: g.name.slice(0, 28),
    kind: 'tv',
    provider: 'hls',
    streamUrl: g.urls[0],
    fallbackUrls: g.urls.slice(1, 4),
    websiteUrl: 'https://iptv-org.github.io/',
    language: 'en',
    region,
    logoUrl: g.logoUrl,
    groupTitle: g.groupTitle,
    description:
      region === 'nigeria'
        ? `Direct HLS broadcast (${g.groupTitle || 'Nigeria TV'})`
        : `International news broadcast (${g.groupTitle || 'World News'})`,
  }));

  if (region === 'international') {
    // Rank priority international & African news desks first
    channels.sort((a, b) => {
      const scoreA = PRIORITY_INTERNATIONAL_PATTERNS.findIndex((re) => re.test(a.name));
      const scoreB = PRIORITY_INTERNATIONAL_PATTERNS.findIndex((re) => re.test(b.name));
      const rankA = scoreA === -1 ? 999 : scoreA;
      const rankB = scoreB === -1 ? 999 : scoreB;
      if (rankA !== rankB) return rankA - rankB;
      return a.name.localeCompare(b.name);
    });
  } else {
    // Prioritize news channels in Nigeria first
    channels.sort((a, b) => {
      const aNews = /news|tv|arise|channels|tvc|ait|nta|trust|silverbird/i.test(a.name) ? 0 : 1;
      const bNews = /news|tv|arise|channels|tvc|ait|nta|trust|silverbird/i.test(b.name) ? 0 : 1;
      if (aNews !== bNews) return aNews - bNews;
      return a.name.localeCompare(b.name);
    });
  }

  return channels.slice(0, limit);
}

interface YouTubeLiveCheckResult {
  isLive: boolean;
  embeddable: boolean;
  videoId?: string;
}

async function resolveYouTubeLiveStatus(channelId: string): Promise<YouTubeLiveCheckResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`https://www.youtube.com/channel/${encodeURIComponent(channelId)}/live`, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      next: { revalidate: 900 },
    });
    if (!res.ok) return { isLive: false, embeddable: false };
    const html = await res.text();

    const isLiveNow = /"isLiveNow"\s*:\s*true/.test(html) || /"isLive"\s*:\s*true/.test(html);
    if (!isLiveNow) return { isLive: false, embeddable: false };

    const canonicalMatch = html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})"/);
    const jsonVideoMatch = html.match(/"videoId"\s*:\s*"([a-zA-Z0-9_-]{11})"/);
    const videoId = canonicalMatch?.[1] || jsonVideoMatch?.[1];
    const embedDisabled = /"playableInEmbed"\s*:\s*false/.test(html);

    return {
      isLive: Boolean(videoId),
      embeddable: Boolean(videoId) && !embedDisabled,
      videoId,
    };
  } catch {
    // If YouTube check times out, allow fallback attempt rather than hiding the channel
    return { isLive: true, embeddable: true };
  } finally {
    clearTimeout(timer);
  }
}

async function mergeWithCuratedYouTube(
  hlsChannels: ExtendedLiveChannel[],
  region: 'nigeria' | 'international'
): Promise<ExtendedLiveChannel[]> {
  const curated = CURATED_YOUTUBE_LIVE_CHANNELS.filter((c) => c.region === region);
  const statuses = await Promise.all(
    curated.map((yt) =>
      yt.youtubeChannelId
        ? resolveYouTubeLiveStatus(yt.youtubeChannelId)
        : Promise.resolve<YouTubeLiveCheckResult>({ isLive: false, embeddable: false })
    )
  );

  const merged = [...hlsChannels];
  const additions: ExtendedLiveChannel[] = [];

  curated.forEach((yt, idx) => {
    const status = statuses[idx];
    const existing = merged.find((ch) => yt.matchPattern.test(ch.name));
    if (existing) {
      if (status.isLive && status.embeddable) {
        existing.youtubeFallbackChannelId = yt.youtubeChannelId;
        existing.resolvedVideoId = status.videoId;
        existing.youtubeEmbeddable = true;
      }
      existing.websiteUrl = yt.websiteUrl;
      if (!existing.logoUrl) existing.logoUrl = yt.logoUrl;
    } else {
      additions.push({
        ...yt,
        youtubeFallbackChannelId: status.embeddable ? yt.youtubeChannelId : undefined,
        resolvedVideoId: status.videoId,
        youtubeEmbeddable: status.isLive && status.embeddable,
        websiteUrl:
          status.videoId
            ? `https://www.youtube.com/watch?v=${status.videoId}`
            : yt.websiteUrl,
      });
    }
  });

  // Put actively embeddable live channels first, external-only channels after
  additions.sort((a, b) => Number(b.youtubeEmbeddable ?? false) - Number(a.youtubeEmbeddable ?? false));
  return [...additions, ...merged];
}

async function fetchTextWithTimeout(url: string, timeoutMs = 8000): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'NewsflashNigeria/1.0 (+https://newsflash.ng)',
      },
      next: { revalidate: 1800 },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchIptvLiveChannels(): Promise<{
  nigeriaTv: ExtendedLiveChannel[];
  internationalTv: ExtendedLiveChannel[];
  status: 'ok' | 'degraded' | 'failed';
  error?: string;
}> {
  const [ngRes, newsRes] = await Promise.allSettled([
    fetchTextWithTimeout(IPTV_NIGERIA_M3U),
    fetchTextWithTimeout(IPTV_NEWS_M3U),
  ]);

  const nigeriaEntries =
    ngRes.status === 'fulfilled' ? parseM3uPlaylist(ngRes.value) : [];
  const intlEntries =
    newsRes.status === 'fulfilled' ? parseM3uPlaylist(newsRes.value) : [];

  const filteredNigeriaEntries = nigeriaEntries.filter((e) =>
    ALLOWED_NIGERIA_NEWS_PATTERNS.some((re) => re.test(e.name))
  );
  const nigeriaTv = await mergeWithCuratedYouTube(
    groupIntoChannels(filteredNigeriaEntries, 'nigeria', 12),
    'nigeria'
  );
  // Keep top English & international news desks (avoiding duplicates already in nigeriaTv)
  const ngNames = new Set(nigeriaTv.map((c) => c.name.toLowerCase()));
  const filteredIntl = intlEntries.filter(
    (e) =>
      !ngNames.has(e.name.toLowerCase()) &&
      PRIORITY_INTERNATIONAL_PATTERNS.some((re) => re.test(e.name))
  );
  const internationalTv = await mergeWithCuratedYouTube(
    groupIntoChannels(filteredIntl, 'international', 12),
    'international'
  );

  const okCount = (ngRes.status === 'fulfilled' ? 1 : 0) + (newsRes.status === 'fulfilled' ? 1 : 0);
  const errors: string[] = [];
  if (ngRes.status === 'rejected') errors.push(`Nigeria M3U: ${ngRes.reason}`);
  if (newsRes.status === 'rejected') errors.push(`News M3U: ${newsRes.reason}`);

  return {
    nigeriaTv,
    internationalTv,
    status: okCount === 2 ? 'ok' : okCount === 1 ? 'degraded' : 'failed',
    error: errors.length ? errors.join('; ') : undefined,
  };
}
