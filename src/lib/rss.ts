import { XMLParser } from 'fast-xml-parser';
import { tagArticleGeography } from '@/lib/geography/geoTagger';
import { isValidHttpUrl, sanitizeText } from '@/lib/validation/schemas';
import type { NewsItem, SourceHealthEntry } from '@/lib/provenance/types';
import type { NewsSourceConfig } from '@/packs/types';

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  trimValues: true,
});

function extractTextField(val: unknown): string {
  if (typeof val === 'string') return val;
  if (typeof val === 'number') return String(val);
  if (val && typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if (typeof obj['#text'] === 'string') return obj['#text'];
  }
  return '';
}

function extractLink(item: Record<string, unknown>): string {
  const link = item.link;
  if (typeof link === 'string') return link;
  if (Array.isArray(link)) {
    const alt = link.find(
      (l) => l && typeof l === 'object' && (l as Record<string, unknown>)['@_rel'] === 'alternate'
    );
    const first = (alt || link[0]) as Record<string, unknown> | undefined;
    if (first && typeof first['@_href'] === 'string') return first['@_href'];
  }
  if (link && typeof link === 'object') {
    const href = (link as Record<string, unknown>)['@_href'];
    if (typeof href === 'string') return href;
  }
  return '';
}

function parseIsoDate(raw: unknown): string {
  const str = extractTextField(raw);
  if (!str) return new Date().toISOString();
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return new Date().toISOString();
  return parsed.toISOString();
}

// Exclude sports transfers, celebrity gossip, and lifestyle noise from the civic/breaking news desk
const NOISE_ARTICLE_REGEX =
  /\b(?:premier league|champions league|la liga|serie a|bundesliga|manchester united|man utd|man united|man city|arsenal|chelsea|liverpool|barcelona|real madrid|al-nassr|fifa|uefa|ballon d'or|transfer window|open talks with|signs for|head coach|midfielder|striker|goalkeeper|bbnaija|big brother naija|grammy|oscars|box office|red carpet|horoscope|betting tips|bet9ja|sportybet|nollywood actress|music video|album release|wedding photos|divorce drama)\b/i;

const BREAKING_CUE_REGEX =
  /\b(?:breaking|just in|developing|urgent|alert|inec|curfew|attack|protest|explosion|collation|declares|suspends|arrests|supreme court|senate|house of reps|tinubu|governor)\b/i;

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'over', 'into', 'after', 'amid', 'says',
  'said', 'will', 'have', 'been', 'were', 'about', 'against', 'nigeria', 'nigerian', 'state',
  'just', 'breaking', 'report', 'news', 'update',
]);

const NIGERIA_RELEVANCE_REGEX =
  /\b(?:nigeria|nigerian|nigerians|abuja|lagos|tinubu|shettima|naira|cbn\b|nnpc|efcc|icpc|ndlea|dss\b|inec\b|asuu|nlc\b|tuc\b|ecowas|nass\b|senate|house of reps|federal government|fg\b|governor|pdp\b|apc\b|lp\b|nnpp\b|adc\b|ndc\b|supreme court|police command)\b/i;

function isForeignUnrelatedStory(
  title: string,
  excerpt: string,
  geoConfidence: string,
  isElectionRelated: boolean
): boolean {
  if (geoConfidence !== 'unknown' || isElectionRelated) return false;
  return !NIGERIA_RELEVANCE_REGEX.test(`${title} ${excerpt}`);
}

function isNoiseArticle(title: string, excerpt: string): boolean {
  const combined = `${title} ${excerpt}`;
  // Never drop election/INEC/security/governance items even if they mention a celebrity or stadium
  if (/\b(?:inec|election|bvas|ballot|governor|senate|police|military|court|protest|curfew)\b/i.test(combined)) {
    return false;
  }
  return NOISE_ARTICLE_REGEX.test(combined);
}

function extractHeadlineTokens(title: string): Set<string> {
  const words = title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
  return new Set(words);
}

function tokenOverlapCount(a: Set<string>, b: Set<string>): number {
  let count = 0;
  for (const w of a) {
    if (b.has(w)) count++;
  }
  return count;
}

function extractParagraphs(rawHtml: string, maxParagraphs = 14): string[] {
  if (!rawHtml || typeof rawHtml !== 'string') return [];
  const unwrapped = rawHtml.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  // Split on paragraph/block/line breaks while stripping scripts/styles/figures
  const cleaned = unwrapped
    .replace(/<(script|style|noscript|iframe|figure)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|blockquote)>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n');

  const blocks = cleaned
    .split(/\n{2,}/)
    .map((block) => sanitizeText(block, 1200))
    .filter((p) => {
      if (p.length < 28) return false;
      // Filter out WordPress RSS boilerplate footers
      if (/^the post .* appeared first on /i.test(p)) return false;
      if (/^(read more|also read|share this|follow us)/i.test(p)) return false;
      return true;
    });

  return blocks.slice(0, maxParagraphs);
}

function normalizeDedupKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 72);
}

function stableId(sourceId: string, url: string, title: string): string {
  let hash = 5381;
  const input = `${sourceId}|${url}|${title}`;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 33) ^ input.charCodeAt(i);
  }
  return `${sourceId}-${(hash >>> 0).toString(36)}`;
}

async function fetchSingleSource(
  source: NewsSourceConfig,
  timeoutMs = 7000
): Promise<{ items: NewsItem[]; health: SourceHealthEntry }> {
  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(source.feedUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'NewsflashNigeria/1.0 (+https://newsflash.ng)',
        Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9',
      },
      next: { revalidate: 180 },
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const xml = await res.text();
    const parsed = xmlParser.parse(xml) as Record<string, unknown>;
    const items: NewsItem[] = [];

    if (source.type === 'youtube_atom') {
      const feed = parsed.feed as Record<string, unknown> | undefined;
      const rawEntries = feed?.entry;
      const entries = Array.isArray(rawEntries) ? rawEntries : rawEntries ? [rawEntries] : [];

      for (const raw of entries.slice(0, 12)) {
        const entry = raw as Record<string, unknown>;
        const title = sanitizeText(extractTextField(entry.title), 180);
        const url = extractLink(entry);
        const videoId = extractTextField(entry['yt:videoId']);
        const mediaGroup = entry['media:group'] as Record<string, unknown> | undefined;
        const description = sanitizeText(
          extractTextField(mediaGroup?.['media:description']),
          240
        );
        const thumbObj = mediaGroup?.['media:thumbnail'] as Record<string, unknown> | undefined;
        const thumbnailUrl =
          typeof thumbObj?.['@_url'] === 'string'
            ? thumbObj['@_url']
            : videoId
              ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
              : undefined;

        if (!title || !isValidHttpUrl(url)) continue;
        if (isNoiseArticle(title, description)) continue;

        const geo = tagArticleGeography(title, description);
        items.push({
          id: stableId(source.id, url, title),
          title,
          excerpt: description || `Video report from ${source.shortName}.`,
          url,
          publishedAt: parseIsoDate(entry.published || entry.updated),
          sourceId: source.id,
          sourceName: source.name,
          sourceShortName: source.shortName,
          sourceCategory: source.category,
          sourceFaviconUrl: source.faviconUrl,
          mediaKind: 'video',
          videoId: videoId || undefined,
          thumbnailUrl,
          locations: geo.locations,
          primaryStateSlug: geo.primaryStateSlug,
          primaryLgaSlug: geo.primaryLgaSlug,
          geoConfidence: geo.geoConfidence,
          isElectionRelated: geo.isElectionRelated,
        });
      }
    } else {
      const rss = parsed.rss as Record<string, unknown> | undefined;
      const channel = rss?.channel as Record<string, unknown> | undefined;
      const rawItems = channel?.item;
      const entries = Array.isArray(rawItems) ? rawItems : rawItems ? [rawItems] : [];

      for (const raw of entries.slice(0, 20)) {
        const entry = raw as Record<string, unknown>;
        const title = sanitizeText(extractTextField(entry.title), 200);
        const url = extractLink(entry);
        const rawDesc = extractTextField(entry.description);
        const rawEncoded = extractTextField(entry['content:encoded']);
        const excerpt = sanitizeText(rawDesc || rawEncoded, 240);
        if (!title || !isValidHttpUrl(url)) continue;
        if (isNoiseArticle(title, excerpt)) continue;

        const bodyParagraphs = extractParagraphs(rawEncoded || rawDesc);
        const geo = tagArticleGeography(title, excerpt);
        if (isForeignUnrelatedStory(title, excerpt, geo.geoConfidence, geo.isElectionRelated)) {
          continue;
        }
        items.push({
          id: stableId(source.id, url, title),
          title,
          excerpt,
          bodyParagraphs: bodyParagraphs.length > 0 ? bodyParagraphs : undefined,
          url,
          publishedAt: parseIsoDate(entry.pubDate || entry['dc:date'] || entry.published),
          sourceId: source.id,
          sourceName: source.name,
          sourceShortName: source.shortName,
          sourceCategory: source.category,
          sourceFaviconUrl: source.faviconUrl,
          mediaKind: 'article',
          locations: geo.locations,
          primaryStateSlug: geo.primaryStateSlug,
          primaryLgaSlug: geo.primaryLgaSlug,
          geoConfidence: geo.geoConfidence,
          isElectionRelated: geo.isElectionRelated,
        });
      }
    }

    return {
      items,
      health: {
        sourceId: source.id,
        sourceName: source.shortName,
        status: items.length > 0 ? 'ok' : 'degraded',
        itemCount: items.length,
        latencyMs: Date.now() - startedAt,
        lastUpdatedAt: new Date().toISOString(),
        error: items.length === 0 ? 'Empty feed response' : undefined,
      },
    };
  } catch (err) {
    return {
      items: [],
      health: {
        sourceId: source.id,
        sourceName: source.shortName,
        status: 'failed',
        itemCount: 0,
        latencyMs: Date.now() - startedAt,
        lastUpdatedAt: new Date().toISOString(),
        error: err instanceof Error ? err.message : 'Fetch failed',
      },
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchAggregatedFeeds(sources: NewsSourceConfig[]): Promise<{
  items: NewsItem[];
  health: SourceHealthEntry[];
}> {
  const results = await Promise.all(sources.map((src) => fetchSingleSource(src)));

  const allItems: NewsItem[] = [];
  const health: SourceHealthEntry[] = [];
  const seenKeys = new Set<string>();

  for (const res of results) {
    health.push(res.health);
    for (const item of res.items) {
      const dedupKey = normalizeDedupKey(item.title);
      if (seenKeys.has(dedupKey)) continue;
      seenKeys.add(dedupKey);
      allItems.push(item);
    }
  }

  allItems.sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  // Cross-source corroboration clustering: detect when 2+ independent newsrooms report the same story
  const tokenCache = allItems.map((item) => extractHeadlineTokens(item.title));
  const mergedIndices = new Set<number>();
  const clustered: NewsItem[] = [];

  for (let i = 0; i < allItems.length; i++) {
    if (mergedIndices.has(i)) continue;
    const lead = { ...allItems[i] };
    const leadTokens = tokenCache[i];
    const leadTs = new Date(lead.publishedAt).getTime();
    const corroborated: Array<{ sourceName: string; url: string }> = [];
    const seenSources = new Set([lead.sourceId]);

    for (let j = i + 1; j < allItems.length; j++) {
      if (mergedIndices.has(j)) continue;
      const cand = allItems[j];
      if (seenSources.has(cand.sourceId)) continue;
      const candTs = new Date(cand.publishedAt).getTime();
      if (Math.abs(leadTs - candTs) > 8 * 60 * 60 * 1000) continue; // within 8h

      const overlap = tokenOverlapCount(leadTokens, tokenCache[j]);
      const sameState =
        Boolean(lead.primaryStateSlug) && lead.primaryStateSlug === cand.primaryStateSlug;
      if (overlap >= 3 || (sameState && overlap >= 2)) {
        mergedIndices.add(j);
        seenSources.add(cand.sourceId);
        corroborated.push({ sourceName: cand.sourceShortName, url: cand.url });
      }
    }

    const ageHours = Math.max(0, (Date.now() - leadTs) / (60 * 60 * 1000));
    lead.corroboratedBy = corroborated.length > 0 ? corroborated : undefined;
    lead.isBreaking =
      corroborated.length > 0 ||
      (ageHours <= 4 && BREAKING_CUE_REGEX.test(lead.title));

    clustered.push(lead);
  }

  return { items: clustered, health };
}
