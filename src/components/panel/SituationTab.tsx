'use client';

import React, { useState } from 'react';
import {
  ShieldAlert,
  Wrench,
  Landmark,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Info,
} from 'lucide-react';
import type { IncidentCategory, IncidentItem, IncidentVerificationStatus } from '@/lib/provenance/types';
import { formatRelativeTime } from '@/lib/time';

interface SituationTabProps {
  incidents: IncidentItem[];
  loading: boolean;
  regionLabel: string;
  onSelectRegion: (stateSlug: string, lgaSlug?: string | null) => void;
}

const STATUS_STYLE: Record<
  IncidentVerificationStatus,
  { label: string; bg: string; color: string }
> = {
  reported: {
    label: 'Reported (single source)',
    bg: 'var(--surface-muted)',
    color: 'var(--text-secondary)',
  },
  corroborated: {
    label: 'Corroborated (2+ sources)',
    bg: 'var(--accent-soft)',
    color: 'var(--accent)',
  },
  official: {
    label: 'Official notice',
    bg: 'var(--accent-soft)',
    color: 'var(--accent)',
  },
  disputed: {
    label: 'Disputed or denied',
    bg: 'var(--notice-soft)',
    color: 'var(--notice)',
  },
};

export function SituationTab({
  incidents,
  loading,
  regionLabel,
  onSelectRegion,
}: SituationTabProps) {
  const [category, setCategory] = useState<'all' | IncidentCategory>('all');

  const visible = incidents.filter((inc) => category === 'all' || inc.category === category);

  return (
    <div className="flex flex-col pb-6">
      {/* Category Filter */}
      <div
        className="sticky top-0 z-10 flex items-center gap-1.5 px-4 py-2.5"
        style={{ backgroundColor: 'var(--surface)' }}
      >
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'security', label: 'Security' },
            { id: 'logistics', label: 'Logistics' },
            { id: 'official', label: 'Official' },
          ] as const
        ).map((pill) => {
          const active = category === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => setCategory(pill.id)}
              className="min-h-8 rounded-lg px-2.5 text-xs font-medium transition-colors duration-150"
              style={{
                backgroundColor: active ? 'var(--text)' : 'var(--surface-muted)',
                color: active ? 'var(--surface)' : 'var(--text-secondary)',
              }}
            >
              {pill.label}
            </button>
          );
        })}
      </div>

      {/* Verification Transparency Note */}
      <div
        className="mx-4 mb-3 flex items-start gap-2 rounded-lg p-3 text-xs leading-relaxed"
        style={{
          backgroundColor: 'var(--surface-muted)',
          color: 'var(--text-secondary)',
        }}
      >
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
        <span>
          Only high-confidence geo-matched reports from curated Nigerian newsrooms appear here.
          Single-source reports stay labeled <strong>Reported</strong> until corroborated by two or
          more independent outlets.
        </span>
      </div>

      {loading && incidents.length === 0 && (
        <div className="space-y-3 px-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-24 rounded-lg"
              style={{ backgroundColor: 'var(--surface-muted)' }}
            />
          ))}
        </div>
      )}

      {!loading && visible.length === 0 && (
        <div className="px-6 py-12 text-center">
          <CheckCircle2
            className="mx-auto h-7 w-7"
            style={{ color: 'var(--accent)' }}
          />
          <p className="font-editorial mt-2 text-xl font-semibold">
            No active situation alerts for {regionLabel}
          </p>
          <p
            className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed"
            style={{ color: 'var(--text-muted)' }}
          >
            No security, logistics, or official election alerts have been matched to this area from
            curated newsrooms in the current window.
          </p>
        </div>
      )}

      {/* Incident Log */}
      <div className="space-y-3 px-4">
        {visible.map((inc) => {
          const badge = STATUS_STYLE[inc.verificationStatus];
          const primaryLoc = inc.locations[0];
          const CategoryIcon =
            inc.category === 'security'
              ? ShieldAlert
              : inc.category === 'logistics'
                ? Wrench
                : Landmark;

          return (
            <article
              key={inc.id}
              className="rounded-lg border p-3.5"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: inc.severity === 'high' ? 'var(--danger)' : 'var(--line)',
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className="inline-flex items-center gap-1 font-semibold capitalize"
                    style={{
                      color:
                        inc.category === 'security'
                          ? 'var(--danger)'
                          : inc.category === 'logistics'
                            ? 'var(--notice)'
                            : 'var(--accent)',
                    }}
                  >
                    <CategoryIcon className="h-3.5 w-3.5" />
                    <span>{inc.category}</span>
                  </span>

                  {inc.severity === 'high' && (
                    <span
                      className="inline-flex items-center gap-1 font-semibold"
                      style={{ color: 'var(--danger)' }}
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>High priority</span>
                    </span>
                  )}
                </div>

                <span
                  className="rounded px-2 py-0.5 text-xs font-medium"
                  style={{ backgroundColor: badge.bg, color: badge.color }}
                >
                  {badge.label}
                </span>
              </div>

              <h3 className="font-editorial mt-2 text-[17px] font-semibold leading-snug">
                {inc.title}
              </h3>

              {inc.summary && (
                <p
                  className="mt-1.5 line-clamp-2 text-sm leading-relaxed"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {inc.summary}
                </p>
              )}

              <p className="mt-2 text-xs italic" style={{ color: 'var(--text-muted)' }}>
                {inc.verificationNote}
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                {primaryLoc ? (
                  <button
                    type="button"
                    onClick={() =>
                      onSelectRegion(primaryLoc.stateSlug, primaryLoc.lgaSlug || null)
                    }
                    className="nf-dateline-mark transition-opacity duration-150 hover:opacity-75"
                  >
                    {primaryLoc.lgaName
                      ? `${primaryLoc.lgaName}, ${primaryLoc.stateName}`
                      : primaryLoc.stateName}
                  </button>
                ) : (
                  <span style={{ color: 'var(--text-muted)' }}>National</span>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  {inc.sources.map((src) => (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium underline-offset-2 hover:underline"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <span>{src.sourceName}</span>
                      <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        ({formatRelativeTime(src.publishedAt)})
                      </span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
