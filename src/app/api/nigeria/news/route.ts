import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getOrFetchCached } from '@/lib/cache/memoryCache';
import { buildFeedFreshnessMeta } from '@/lib/observability/sourceHealth';
import { fetchAggregatedFeeds } from '@/lib/rss';
import { NIGERIA_NEWS_SOURCES } from '@/packs/nigeria/sources';

const NEWS_CACHE_KEY = 'nigeria:news:v4';
const TTL_MS = 3 * 60 * 1000; // 3 minutes
const STALE_MS = 10 * 60 * 1000; // 10 minutes stale-while-revalidate

export async function GET(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const rate = checkRateLimit(`news:${ip}`, 120, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded. Please try again shortly.' },
      { status: 429 }
    );
  }

  try {
    const { data, isStale } = await getOrFetchCached(NEWS_CACHE_KEY, TTL_MS, STALE_MS, () =>
      fetchAggregatedFeeds(NIGERIA_NEWS_SOURCES)
    );

    const { searchParams } = new URL(request.url);
    const stateSlug = searchParams.get('state')?.trim().toLowerCase() || '';
    const lgaSlug = searchParams.get('lga')?.trim().toLowerCase() || '';
    const mediaKind = searchParams.get('media')?.trim().toLowerCase() || '';

    let filtered = data.items;
    if (stateSlug) {
      filtered = filtered.filter((item) =>
        item.locations.some((loc) => loc.stateSlug === stateSlug)
      );
    }
    if (lgaSlug) {
      filtered = filtered.filter((item) =>
        item.locations.some(
          (loc) => loc.lgaSlug === lgaSlug && (!stateSlug || loc.stateSlug === stateSlug)
        )
      );
    }
    if (mediaKind === 'article' || mediaKind === 'video' || mediaKind === 'audio') {
      filtered = filtered.filter((item) => item.mediaKind === mediaKind);
    }

    // Per-state activity counts (only exact/strong so map indicators stay accurate)
    const stateActivityCounts: Record<string, number> = {};
    for (const item of data.items) {
      if (item.geoConfidence !== 'exact' && item.geoConfidence !== 'strong') continue;
      for (const loc of item.locations) {
        if (loc.confidence === 'exact' || loc.confidence === 'strong') {
          stateActivityCounts[loc.stateSlug] = (stateActivityCounts[loc.stateSlug] || 0) + 1;
        }
      }
    }

    return NextResponse.json(
      {
        items: filtered,
        totalCount: filtered.length,
        stateActivityCounts,
        meta: buildFeedFreshnessMeta(data.health, isStale),
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300',
        },
      }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : 'Unable to load news feeds',
        items: [],
        totalCount: 0,
        stateActivityCounts: {},
      },
      { status: 502 }
    );
  }
}
