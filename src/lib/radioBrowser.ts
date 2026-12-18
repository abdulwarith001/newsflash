import { NIGERIA_STATES } from '@/packs/nigeria/config';
import type { LiveChannelConfig } from '@/packs/types';
import { isValidHttpsUrl, sanitizeText } from '@/lib/validation/schemas';

interface RawRadioBrowserStation {
  stationuuid?: string;
  name?: string;
  url_resolved?: string;
  url?: string;
  homepage?: string;
  state?: string;
  tags?: string;
  language?: string;
  bitrate?: number;
  lastcheckok?: number;
  votes?: number;
}

function matchStateSlugFromRadioMeta(name: string, state: string, tags: string): {
  stateSlug?: string;
  city?: string;
} {
  const combined = `${name} ${state} ${tags}`.toLowerCase();
  for (const st of NIGERIA_STATES) {
    if (combined.includes(st.name.toLowerCase()) || combined.includes(st.capital.toLowerCase())) {
      return { stateSlug: st.slug, city: st.capital };
    }
    for (const city of st.cities) {
      if (city.length >= 4 && combined.includes(city.toLowerCase())) {
        return { stateSlug: st.slug, city };
      }
    }
  }
  return {};
}

const RADIO_BROWSER_ENDPOINTS = [
  'https://de1.api.radio-browser.info/json/stations/bycountrycodeexact/NG?hidebroken=true&order=votes&reverse=true&limit=60',
  'https://nl1.api.radio-browser.info/json/stations/bycountrycodeexact/NG?hidebroken=true&order=votes&reverse=true&limit=60',
];

export async function fetchNigeriaRadioStations(): Promise<{
  stations: LiveChannelConfig[];
  sourceStatus: 'ok' | 'degraded' | 'failed';
  error?: string;
}> {
  let lastError = 'Unable to reach Radio Browser API';

  for (const endpoint of RADIO_BROWSER_ENDPOINTS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(endpoint, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'NewsflashNigeria/1.0 (+https://newsflash.ng)',
          Accept: 'application/json',
        },
        next: { revalidate: 1800 },
      });

      if (!res.ok) {
        lastError = `Radio Browser HTTP ${res.status}`;
        continue;
      }

      const raw = (await res.json()) as RawRadioBrowserStation[];
      if (!Array.isArray(raw)) continue;

      const seenNames = new Set<string>();
      const stations: LiveChannelConfig[] = [];

      for (const item of raw) {
        if (item.lastcheckok === 0) continue;
        const streamUrl = item.url_resolved || item.url || '';
        // Strictly enforce HTTPS so mixed-content never breaks playback in production
        if (!isValidHttpsUrl(streamUrl)) continue;

        const cleanName = sanitizeText(item.name, 70);
        if (!cleanName) continue;
        const dedupKey = cleanName.toLowerCase();
        if (seenNames.has(dedupKey)) continue;
        seenNames.add(dedupKey);

        const loc = matchStateSlugFromRadioMeta(
          cleanName,
          item.state || '',
          item.tags || ''
        );

        const tagsText = sanitizeText(item.tags, 90);
        stations.push({
          id: `radio-${item.stationuuid || dedupKey.replace(/[^a-z0-9]+/g, '-')}`,
          name: cleanName,
          shortName: cleanName.slice(0, 28),
          kind: 'radio',
          provider: 'audio_stream',
          streamUrl,
          websiteUrl: isValidHttpsUrl(item.homepage) ? item.homepage : 'https://www.radio-browser.info/',
          stateSlug: loc.stateSlug,
          city: loc.city || (item.state ? sanitizeText(item.state, 32) : undefined),
          language: 'en',
          description: tagsText
            ? `Live Nigerian broadcast (${tagsText})`
            : 'Live Nigerian broadcast radio via Radio Browser.',
        });

        if (stations.length >= 28) break;
      }

      return {
        stations,
        sourceStatus: stations.length > 0 ? 'ok' : 'degraded',
      };
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Radio fetch error';
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    stations: [],
    sourceStatus: 'failed',
    error: lastError,
  };
}
