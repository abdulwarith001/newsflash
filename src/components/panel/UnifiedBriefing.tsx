'use client';

import React, { useMemo, useState } from 'react';
import {
  Play,
  RefreshCw,
  AlertCircle,
  ShieldAlert,
  ChevronRight,
  CheckCircle2,
  X,
} from 'lucide-react';
import type {
  FeedFreshnessMeta,
  IncidentItem,
  NewsItem,
  ResultsApiResponse,
} from '@/lib/provenance/types';
import { formatRelativeTime } from '@/lib/time';
import { SituationTab } from '@/components/panel/SituationTab';
import { ResultsTab } from '@/components/panel/ResultsTab';

export type BriefingView = 'all' | 'breaking' | 'election' | 'situation' | 'results';

interface UnifiedBriefingProps {
  items: NewsItem[];
  incidents: IncidentItem[];
  resultsData: ResultsApiResponse | null;
  newsLoading: boolean;
  incidentsLoading: boolean;
  resultsLoading: boolean;
  newsError: string | null;
  meta: FeedFreshnessMeta | null;
  newsQuery: string;
  regionLabel: string;
  selectedStateSlug: string | null;
  selectedLgaName: string | null;
  stateLgaCount: number;
  onSelectArticle: (item: NewsItem) => void;
  onSelectRegion: (stateSlug: string, lgaSlug?: string | null) => void;
  onClearNewsQuery: () => void;
  onRefresh: () => void;
}

export function UnifiedBriefing({
  items,
  incidents,
  resultsData,
  newsLoading,
  incidentsLoading,
  resultsLoading,
  newsError,
  meta,
  newsQuery,
  regionLabel,
  selectedStateSlug,
  selectedLgaName,
  stateLgaCount,
  onSelectArticle,
  onSelectRegion,
  onClearNewsQuery,
  onRefresh,
}: UnifiedBriefingProps) {
  const [view, setView] = useState<BriefingView>('all');

  const queryLower = newsQuery.trim().toLowerCase();

  const queryFilteredItems = useMemo(() => {
    if (!queryLower) return items;
    return items.filter(
      (i) =>
        i.title.toLowerCase().includes(queryLower) ||
        i.excerpt.toLowerCase().includes(queryLower) ||
        i.sourceShortName.toLowerCase().includes(queryLower)
    );
  }, [items, queryLower]);

  const queryFilteredIncidents = useMemo(() => {
    if (!queryLower) return incidents;
    return incidents.filter(
      (inc) =>
        inc.title.toLowerCase().includes(queryLower) ||
        inc.summary.toLowerCase().includes(queryLower)
    );
  }, [incidents, queryLower]);

  const breakingCount = useMemo(
    () =>
      queryFilteredItems.filter(
        (i) => i.isBreaking || (i.corroboratedBy && i.corroboratedBy.length > 0)
      ).length,
    [queryFilteredItems]
  );

  const visibleNews = useMemo(() => {
    if (view === 'breaking') {
      return queryFilteredItems.filter(
        (i) => i.isBreaking || (i.corroboratedBy && i.corroboratedBy.length > 0)
      );
    }
    if (view === 'election') {
      return queryFilteredItems.filter((i) => i.isElectionRelated);
    }
    return [...queryFilteredItems].sort((a, b) => {
      const aCorr = a.corroboratedBy?.length ? 1 : 0;
      const bCorr = b.corroboratedBy?.length ? 1 : 0;
      if (aCorr !== bCorr) return bCorr - aCorr;
      return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
    });
  }, [queryFilteredItems, view]);

  return (
    <div className="flex flex-col pb-6">
      {/* Single Clean Filter Row — zero nested sub-tabs */}
      <div
        className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b px-4 py-2"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--line)' }}
      >
        <div className="nf-scroll flex items-center gap-1 overflow-x-auto">
          {(
            [
              { id: 'all', label: 'All', count: queryFilteredItems.length },
              { id: 'breaking', label: 'Breaking', count: breakingCount },
              { id: 'election', label: 'Election', count: null },
              { id: 'situation', label: 'Alerts', count: queryFilteredIncidents.length },
              { id: 'results', label: 'Results', count: null },
            ] as const
          ).map((tab) => {
            const active = view === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setView(tab.id)}
                className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition-colors duration-150"
                style={{
                  backgroundColor: active ? 'var(--text)' : 'transparent',
                  color: active ? 'var(--surface)' : 'var(--text-secondary)',
                }}
              >
                <span>{tab.label}</span>
                {tab.count !== null && tab.count > 0 && (
                  <span
                    className="tabular-nums text-[11px]"
                    style={{
                      color: active
                        ? 'var(--surface)'
                        : tab.id === 'situation'
                          ? 'var(--danger)'
                          : 'var(--text-muted)',
                      opacity: active ? 0.85 : 1,
                    }}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onRefresh}
          className="flex min-h-9 min-w-9 shrink-0 items-center justify-center rounded-lg transition-colors duration-150 hover:bg-[var(--surface-muted)]"
          style={{ color: 'var(--text-muted)' }}
          title={
            meta
              ? `${meta.activeSources} of ${meta.totalSources} newsrooms active, updated ${formatRelativeTime(
                  meta.generatedAt
                )}`
              : 'Refresh dispatches'
          }
          aria-label="Refresh dispatches"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${newsLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Active News Search Filter Bar */}
      {queryLower && (
        <div
          className="mx-4 mt-2.5 flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
        >
          <span className="truncate font-medium">
            Showing dispatches matching “{newsQuery.trim()}”
          </span>
          <button
            type="button"
            onClick={onClearNewsQuery}
            className="inline-flex shrink-0 items-center gap-1 font-semibold hover:underline"
          >
            <span>Clear</span>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Dedicated Situation Alerts View */}
      {view === 'situation' && (
        <SituationTab
          incidents={queryFilteredIncidents}
          loading={incidentsLoading}
          regionLabel={regionLabel}
          onSelectRegion={onSelectRegion}
        />
      )}

      {/* Dedicated Official Results Ledger View */}
      {view === 'results' && (
        <ResultsTab
          data={resultsData}
          loading={resultsLoading}
          selectedStateSlug={selectedStateSlug}
          selectedLgaName={selectedLgaName}
          stateLgaCount={stateLgaCount}
        />
      )}

      {/* Unified Live Briefing Feed (All / Breaking / Election) */}
      {(view === 'all' || view === 'breaking' || view === 'election') && (
        <div className="pt-2">
          {/* Pinned Top Situation Alert Summary when viewing 'All' */}
          {view === 'all' && queryFilteredIncidents.length > 0 && (
            <div className="mx-4 mb-2">
              <button
                type="button"
                onClick={() => setView('situation')}
                className="flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left transition-colors duration-150 hover:opacity-90"
                style={{
                  backgroundColor:
                    queryFilteredIncidents[0].severity === 'high'
                      ? 'var(--danger-soft)'
                      : 'var(--notice-soft)',
                  borderColor:
                    queryFilteredIncidents[0].severity === 'high' ? 'var(--danger)' : 'var(--line)',
                }}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <ShieldAlert
                    className="h-4 w-4 shrink-0"
                    style={{
                      color:
                        queryFilteredIncidents[0].severity === 'high'
                          ? 'var(--danger)'
                          : 'var(--notice)',
                    }}
                  />
                  <div className="min-w-0">
                    <div
                      className="truncate text-xs font-semibold"
                      style={{ color: 'var(--text)' }}
                    >
                      {queryFilteredIncidents[0].title}
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {queryFilteredIncidents.length === 1
                        ? `1 active situation alert (${queryFilteredIncidents[0].verificationStatus})`
                        : `${queryFilteredIncidents.length} active situation alerts in ${regionLabel}`}
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
              </button>
            </div>
          )}

          {/* Error State */}
          {newsError && (
            <div
              className="mx-4 my-2 rounded-lg p-3.5 text-sm"
              style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
            >
              <div className="flex items-center gap-2 font-semibold">
                <AlertCircle className="h-4 w-4" />
                <span>Unable to reach newsroom feeds</span>
              </div>
              <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                {newsError}
              </p>
            </div>
          )}

          {/* Loading Skeleton */}
          {newsLoading && items.length === 0 && (
            <div className="space-y-2.5 px-4 pt-1">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="rounded-lg p-3.5"
                  style={{ backgroundColor: 'var(--surface-muted)' }}
                >
                  <div className="h-3 w-32 rounded bg-slate-400/20" />
                  <div className="mt-2 h-5 w-11/12 rounded bg-slate-400/20" />
                  <div className="mt-2 h-3 w-3/4 rounded bg-slate-400/15" />
                </div>
              ))}
            </div>
          )}

          {/* Honest Empty State */}
          {!newsLoading && !newsError && visibleNews.length === 0 && (
            <div className="px-6 py-12 text-center">
              <p className="font-editorial text-xl font-semibold">
                No {view === 'all' ? '' : `${view} `}dispatches for {regionLabel} yet
              </p>
              <p
                className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed"
                style={{ color: 'var(--text-muted)' }}
              >
                Newsflash filters out sports and gossip noise and only tags stories when geographic
                confidence is high.
              </p>
            </div>
          )}

          {/* High-Signal Dispatch Cards */}
          <div className="space-y-1.5 px-3">
            {visibleNews.map((item) => {
              const primaryLoc = item.locations[0];
              const isCorroborated = Boolean(item.corroboratedBy && item.corroboratedBy.length > 0);

              return (
                <article
                  key={item.id}
                  onClick={() => onSelectArticle(item)}
                  className="group cursor-pointer rounded-lg px-3 py-3 transition-colors duration-150 hover:bg-[var(--surface-muted)]"
                >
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

                    {isCorroborated ? (
                      <span
                        className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold"
                        style={{ color: 'var(--accent)' }}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        <span>{(item.corroboratedBy?.length || 0) + 1} sources</span>
                      </span>
                    ) : item.mediaKind === 'video' ? (
                      <span
                        className="inline-flex shrink-0 items-center gap-1 text-xs font-medium"
                        style={{ color: 'var(--danger)' }}
                      >
                        <Play className="h-3 w-3 fill-current" />
                        <span>Video</span>
                      </span>
                    ) : null}
                  </div>

                  <h3 className="font-editorial mt-1 text-[18px] font-semibold leading-snug group-hover:underline">
                    {item.title}
                  </h3>

                  {item.excerpt && (
                    <p
                      className="mt-1 line-clamp-2 text-sm leading-relaxed"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {item.excerpt}
                    </p>
                  )}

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
                      <span style={{ color: 'var(--text-muted)' }}>National</span>
                    )}

                    {isCorroborated && (
                      <span style={{ color: 'var(--text-muted)' }}>
                        Also reported by{' '}
                        {item.corroboratedBy!.map((c) => c.sourceName).join(', ')}
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {/* Quiet Footer Freshness Status */}
          {meta && (
            <p
              className="mt-4 px-6 text-center text-xs tabular-nums"
              style={{ color: 'var(--text-muted)' }}
            >
              {meta.activeSources} of {meta.totalSources} Nigerian newsrooms live, synced{' '}
              {formatRelativeTime(meta.generatedAt)}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
