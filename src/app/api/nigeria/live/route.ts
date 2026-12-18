import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getOrFetchCached } from '@/lib/cache/memoryCache';
import { fetchIptvLiveChannels } from '@/lib/iptv';
import { fetchNigeriaRadioStations } from '@/lib/radioBrowser';

const LIVE_CACHE_KEY = 'nigeria:live:hls:v3';
const TTL_MS = 20 * 60 * 1000; // 20 minutes
const STALE_MS = 60 * 60 * 1000;

export async function GET(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const rate = checkRateLimit(`live:${ip}`, 120, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429 });
  }

  const { data, isStale } = await getOrFetchCached(LIVE_CACHE_KEY, TTL_MS, STALE_MS, async () => {
    const [tvRes, radioRes] = await Promise.all([
      fetchIptvLiveChannels(),
      fetchNigeriaRadioStations(),
    ]);
    return { tvRes, radioRes };
  });

  const { searchParams } = new URL(request.url);
  const stateSlug = searchParams.get('state')?.trim().toLowerCase() || '';

  const radioStations = stateSlug
    ? [
        ...data.radioRes.stations.filter((s) => s.stateSlug === stateSlug),
        ...data.radioRes.stations.filter((s) => s.stateSlug !== stateSlug),
      ]
    : data.radioRes.stations;

  return NextResponse.json(
    {
      nigeriaTv: data.tvRes.nigeriaTv,
      internationalTv: data.tvRes.internationalTv,
      radio: radioStations,
      stateRadioCount: stateSlug
        ? data.radioRes.stations.filter((s) => s.stateSlug === stateSlug).length
        : data.radioRes.stations.length,
      meta: {
        generatedAt: new Date().toISOString(),
        isStale,
        tvSourceStatus: data.tvRes.status,
        tvError: data.tvRes.error,
        radioSourceStatus: data.radioRes.sourceStatus,
        radioError: data.radioRes.error,
      },
    },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=1800',
      },
    }
  );
}
