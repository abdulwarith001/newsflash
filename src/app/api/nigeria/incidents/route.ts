import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getOrFetchCached } from '@/lib/cache/memoryCache';
import { buildFeedFreshnessMeta } from '@/lib/observability/sourceHealth';
import { buildSituationIncidents } from '@/lib/provenance/incidentClassifier';
import { fetchAggregatedFeeds } from '@/lib/rss';
import { NIGERIA_NEWS_SOURCES } from '@/packs/nigeria/sources';

const NEWS_CACHE_KEY = 'nigeria:news:v2';
const TTL_MS = 3 * 60 * 1000;
const STALE_MS = 10 * 60 * 1000;

export async function GET(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const rate = checkRateLimit(`incidents:${ip}`, 120, 60_000);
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

    const allIncidents = buildSituationIncidents(data.items);
    const { searchParams } = new URL(request.url);
    const stateSlug = searchParams.get('state')?.trim().toLowerCase() || '';
    const lgaSlug = searchParams.get('lga')?.trim().toLowerCase() || '';
    const category = searchParams.get('category')?.trim().toLowerCase() || '';

    let filtered = allIncidents;
    if (stateSlug) {
      filtered = filtered.filter((inc) =>
        inc.locations.some((loc) => loc.stateSlug === stateSlug)
      );
    }
    if (lgaSlug) {
      filtered = filtered.filter((inc) =>
        inc.locations.some(
          (loc) => loc.lgaSlug === lgaSlug && (!stateSlug || loc.stateSlug === stateSlug)
        )
      );
    }
    if (category === 'security' || category === 'logistics' || category === 'official') {
      filtered = filtered.filter((inc) => inc.category === category);
    }

    const stateIncidentCounts: Record<string, { total: number; highSeverity: number }> = {};
    for (const inc of allIncidents) {
      if (!inc.primaryStateSlug) continue;
      const cur = stateIncidentCounts[inc.primaryStateSlug] || { total: 0, highSeverity: 0 };
      cur.total += 1;
      if (inc.severity === 'high') cur.highSeverity += 1;
      stateIncidentCounts[inc.primaryStateSlug] = cur;
    }

    return NextResponse.json(
      {
        incidents: filtered,
        totalCount: filtered.length,
        stateIncidentCounts,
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
        error: err instanceof Error ? err.message : 'Unable to load situation reports',
        incidents: [],
        totalCount: 0,
        stateIncidentCounts: {},
      },
      { status: 502 }
    );
  }
}
