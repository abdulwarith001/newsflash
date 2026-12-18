import type { FeedFreshnessMeta, SourceHealthEntry } from '@/lib/provenance/types';

export function buildFeedFreshnessMeta(
  sources: SourceHealthEntry[],
  isStale: boolean
): FeedFreshnessMeta {
  const activeSources = sources.filter((s) => s.status === 'ok').length;
  return {
    generatedAt: new Date().toISOString(),
    isStale,
    activeSources,
    totalSources: sources.length,
    sources,
  };
}
