import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getOrFetchCached } from '@/lib/cache/memoryCache';
import type { ResultsApiResponse } from '@/lib/provenance/types';
import { isValidHttpUrl, validateResultsPayload } from '@/lib/validation/schemas';
import { NIGERIA_PACK } from '@/packs/nigeria/config';

const RESULTS_CACHE_KEY = 'nigeria:results:v1';

async function loadOfficialResults(): Promise<ResultsApiResponse> {
  const feedUrl = process.env.OFFICIAL_RESULTS_FEED_URL?.trim();
  const checkedAt = new Date().toISOString();

  if (!feedUrl || !isValidHttpUrl(feedUrl)) {
    return {
      status: 'awaiting_collation',
      authorityName: NIGERIA_PACK.electionContext.authorityName,
      authorityAcronym: NIGERIA_PACK.electionContext.authorityAcronym,
      officialPortalUrl: NIGERIA_PACK.electionContext.officialPortalUrl,
      message:
        'Awaiting official INEC collation. Newsflash never publishes unverified projections or synthetic vote counts.',
      lastCheckedAt: checkedAt,
      records: [],
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(feedUrl, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`Official results feed returned HTTP ${res.status}`);
    }
    const raw = await res.json();
    const records = validateResultsPayload(raw);
    if (!records || records.length === 0) {
      return {
        status: 'awaiting_collation',
        authorityName: NIGERIA_PACK.electionContext.authorityName,
        authorityAcronym: NIGERIA_PACK.electionContext.authorityAcronym,
        officialPortalUrl: NIGERIA_PACK.electionContext.officialPortalUrl,
        message: 'Connected to official results feed; no collated results have been published yet.',
        lastCheckedAt: checkedAt,
        records: [],
      };
    }

    return {
      status: 'live',
      authorityName: NIGERIA_PACK.electionContext.authorityName,
      authorityAcronym: NIGERIA_PACK.electionContext.authorityAcronym,
      officialPortalUrl: NIGERIA_PACK.electionContext.officialPortalUrl,
      message: 'Live collated results loaded with source provenance and revision tracking.',
      lastCheckedAt: checkedAt,
      sourceName: records[0].sourceName,
      records,
    };
  } catch (err) {
    return {
      status: 'error',
      authorityName: NIGERIA_PACK.electionContext.authorityName,
      authorityAcronym: NIGERIA_PACK.electionContext.authorityAcronym,
      officialPortalUrl: NIGERIA_PACK.electionContext.officialPortalUrl,
      message:
        err instanceof Error
          ? `Official results feed unavailable (${err.message}).`
          : 'Official results feed temporarily unavailable.',
      lastCheckedAt: checkedAt,
      records: [],
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const rate = checkRateLimit(`results:${ip}`, 120, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429 });
  }

  const { data } = await getOrFetchCached(RESULTS_CACHE_KEY, 60_000, 300_000, loadOfficialResults);

  const { searchParams } = new URL(request.url);
  const stateSlug = searchParams.get('state')?.trim().toLowerCase() || '';
  const lgaSlug = searchParams.get('lga')?.trim().toLowerCase() || '';

  const filteredRecords = data.records.filter((rec) => {
    if (lgaSlug && stateSlug) {
      return rec.stateSlug === stateSlug && rec.lgaSlug === lgaSlug;
    }
    if (stateSlug) {
      return rec.stateSlug === stateSlug && rec.scope === 'state';
    }
    return rec.scope === 'national';
  });

  return NextResponse.json({
    ...data,
    records: filteredRecords,
  });
}
