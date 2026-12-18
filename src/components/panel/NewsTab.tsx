'use client';

import React, { useState } from 'react';
import { Play, FileText, RefreshCw, AlertCircle } from 'lucide-react';
import type { FeedFreshnessMeta, NewsItem } from '@/lib/provenance/types';
import { formatRelativeTime } from '@/lib/time';

interface NewsTabProps {
  items: NewsItem[];
  loading: boolean;
  error: string | null;
  meta: FeedFreshnessMeta | null;
  regionLabel: string;
  onSelectArticle: (item: NewsItem) => void;
  onSelectRegion: (stateSlug: string, lgaSlug?: string | null) => void;
  onRefresh: () => void;
}

export function NewsTab({
  items,
  loading,
  error,
  meta,
  regionLabel,
  onSelectArticle,
  onSelectRegion,
  onRefresh,
}: NewsTabProps) {
  const [mediaFilter, setMediaFilter] = useState<'all' | 'article' | 'video'>('all');
  const [electionOnly, setElectionOnly] = useState(false);

  const visibleItems = items.filter((item) => {
    if (mediaFilter !== 'all' && item.mediaKind !== mediaFilter) return false;
    if (electionOnly && !item.isElectionRelated) return false;
    return true;
  });

  return (
    <div className="flex flex-col pb-6">
      {/* Filter and Freshness Bar */}
      <div
        className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
        style={{ backgroundColor: 'var(--surface)' }}
      >
        <div className="flex items-center gap-1.5">
          {(['all', 'article', 'video'] as const).map((kind) => {
            const active = mediaFilter === kind;
            return (
              <button
                key={kind}
                type="button"
                onClick={() => setMediaFilter(kind)}
                className="min-h-8 rounded-lg px-2.5 text-xs font-medium capitalize transition-colors duration-150"
                style={{
                  backgroundColor: active ? 'var(--text)' : 'var(--surface-muted)',
                  color: active ? 'var(--surface)' : 'var(--text-secondary)',
                }}
              >
                {kind === 'all' ? 'All' : kind === 'article' ? 'Articles' : 'Video'}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setElectionOnly((v) => !v)}
            className="min-h-8 rounded-lg border px-2.5 text-xs font-medium transition-colors duration-150"
            style={{
              backgroundColor: electionOnly ? 'var(--text)' : 'transparent',
              borderColor: electionOnly ? 'var(--text)' : 'var(--line)',
              color: electionOnly ? 'var(--surface)' : 'var(--text-secondary)',
            }}
          >
            Election desk
          </button>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex min-h-8 items-center gap-1.5 text-xs tabular-nums transition-opacity duration-150 hover:opacity-75"
          style={{ color: 'var(--text-muted)' }}
          title="Refresh live newsroom wire"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>
            {meta
              ? `${meta.activeSources}/${meta.totalSources} active, ${formatRelativeTime(meta.generatedAt)}`
              : 'Syncing'}
          </span>
        </button>
      </div>

      {/* Cool Cobalt Degraded Source Notice */}
      {meta && meta.activeSources < meta.totalSources && meta.activeSources > 0 && (
        <div
          className="mx-4 mb-2 rounded-lg px-3 py-2 text-xs"
          style={{
            backgroundColor: 'var(--notice-soft)',
            color: 'var(--notice)',
          }}
        >
          {meta.totalSources - meta.activeSources} newsroom{' '}
          {meta.totalSources - meta.activeSources === 1 ? 'feed is' : 'feeds are'} temporarily
          unreachable. Showing live dispatches from {meta.activeSources} active sources.
        </div>
      )}

      {/* Error State */}
      {error && (
        <div
          className="mx-4 my-3 rounded-lg p-4 text-sm"
          style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
        >
          <div className="flex items-center gap-2 font-semibold">
            <AlertCircle className="h-4 w-4" />
            <span>Unable to reach newsroom feeds</span>
          </div>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
            {error}
          </p>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && items.length === 0 && (
        <div className="space-y-3 px-4 pt-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="rounded-lg p-4"
              style={{ backgroundColor: 'var(--surface-muted)' }}
            >
              <div className="h-3 w-36 rounded bg-slate-400/20" />
              <div className="mt-2.5 h-5 w-11/12 rounded bg-slate-400/20" />
              <div className="mt-2 h-3 w-3/4 rounded bg-slate-400/15" />
            </div>
          ))}
        </div>
      )}

      {/* Honest Empty State */}
      {!loading && !error && visibleItems.length === 0 && (
        <div className="px-6 py-12 text-center">
          <p className="font-editorial text-xl font-semibold">
            No matching dispatches for {regionLabel}
          </p>
          <p
            className="mx-auto mt-2 max-w-sm text-sm leading-relaxed"
            style={{ color: 'var(--text-muted)' }}
          >
            Newsflash assigns a story to a state or LGA only when geographic confidence is high.
            Clear active filters or step back to the parent state.
          </p>
        </div>
      )}

      {/* Editorial Dispatch Wire — separated by space & subtle surface shift, no divide-y */}
      <div className="space-y-2 px-3 pt-1">
        {visibleItems.map((item) => {
          const primaryLoc = item.locations[0];
          return (
            <article
              key={item.id}
              onClick={() => onSelectArticle(item)}
              className="group cursor-pointer rounded-lg px-3 py-3.5 transition-colors duration-150 hover:bg-[var(--surface-muted)]"
            >
              {/* Source + Timestamp + Media Type */}
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.sourceFaviconUrl}
                    alt=""
                    width={14}
                    height={14}
                    className="h-3.5 w-3.5 shrink-0 rounded-xs"
                  />
                  <span className="truncate font-semibold" style={{ color: 'var(--text)' }}>
                    {item.sourceShortName}
                  </span>
                  <time
                    dateTime={item.publishedAt}
                    className="shrink-0 tabular-nums"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {formatRelativeTime(item.publishedAt)}
                  </time>
                </div>

                <span
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-medium"
                  style={{
                    color: item.mediaKind === 'video' ? 'var(--danger)' : 'var(--text-muted)',
                  }}
                >
                  {item.mediaKind === 'video' ? (
                    <>
                      <Play className="h-3 w-3 fill-current" />
                      <span>Video</span>
                    </>
                  ) : (
                    <>
                      <FileText className="h-3 w-3" />
                      <span>Report</span>
                    </>
                  )}
                </span>
              </div>

              {/* Headline */}
              <h3 className="font-editorial mt-1.5 text-[18px] font-semibold leading-snug group-hover:underline">
                {item.title}
              </h3>

              {/* 2-line Excerpt */}
              {item.excerpt && (
                <p
                  className="mt-1.5 line-clamp-2 text-sm leading-relaxed"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {item.excerpt}
                </p>
              )}

              {/* Creative Editorial Dateline Mark (Rule 3) */}
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                {primaryLoc ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectRegion(primaryLoc.stateSlug, primaryLoc.lgaSlug || null);
                    }}
                    className="nf-dateline-mark transition-opacity duration-150 hover:opacity-75"
                  >
                    {primaryLoc.lgaName
                      ? `${primaryLoc.lgaName}, ${primaryLoc.stateName}`
                      : primaryLoc.stateName}
                  </button>
                ) : (
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    National desk
                  </span>
                )}

                {item.isElectionRelated && (
                  <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                    Election coverage
                  </span>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
