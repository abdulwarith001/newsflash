import type { RegionResultRecord } from '@/lib/provenance/types';

export function isValidHttpUrl(url: unknown): url is string {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidHttpsUrl(url: unknown): url is string {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sanitizeText(raw: unknown, maxLength = 400): string {
  if (typeof raw !== 'string') return '';
  const withoutTags = raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;|&#x27;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#8217;|&#x2019;/gi, "'")
    .replace(/&#8216;|&#x2018;/gi, "'")
    .replace(/&#8220;|&#8221;|&#x201c;|&#x201d;/gi, '"')
    .replace(/&#8211;|&#8212;/gi, '—')
    .replace(/\s+/g, ' ')
    .trim();
  if (withoutTags.length <= maxLength) return withoutTags;
  return `${withoutTags.slice(0, maxLength - 1).trimEnd()}…`;
}

export function validateResultsPayload(payload: unknown): RegionResultRecord[] | null {
  if (!payload || typeof payload !== 'object') return null;
  const obj = payload as Record<string, unknown>;
  const rawRecords = Array.isArray(obj.records) ? obj.records : Array.isArray(payload) ? payload : null;
  if (!rawRecords) return null;

  const valid: RegionResultRecord[] = [];
  for (const r of rawRecords) {
    if (!r || typeof r !== 'object') continue;
    const rec = r as Record<string, unknown>;
    if (
      (rec.scope === 'national' || rec.scope === 'state' || rec.scope === 'lga') &&
      typeof rec.regionName === 'string' &&
      typeof rec.sourceName === 'string' &&
      typeof rec.totalValidVotes === 'number' &&
      Array.isArray(rec.tallies)
    ) {
      valid.push(rec as unknown as RegionResultRecord);
    }
  }
  return valid;
}
