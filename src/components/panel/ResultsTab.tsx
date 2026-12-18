'use client';

import React from 'react';
import { Landmark, ExternalLink, Clock, ShieldCheck, History } from 'lucide-react';
import type { ResultsApiResponse } from '@/lib/provenance/types';
import { NIGERIA_STATES_BY_SLUG } from '@/packs/nigeria/config';
import { formatFullTimestamp } from '@/lib/time';

interface ResultsTabProps {
  data: ResultsApiResponse | null;
  loading: boolean;
  selectedStateSlug: string | null;
  selectedLgaName: string | null;
  stateLgaCount: number;
}

export function ResultsTab({
  data,
  loading,
  selectedStateSlug,
  selectedLgaName,
  stateLgaCount,
}: ResultsTabProps) {
  const stateMeta = selectedStateSlug ? NIGERIA_STATES_BY_SLUG[selectedStateSlug] : null;
  const regionTitle = selectedLgaName
    ? `${selectedLgaName} LGA`
    : stateMeta
      ? `${stateMeta.name}${stateMeta.slug === 'fct' ? '' : ' State'}`
      : 'Nigeria (National)';

  if (loading && !data) {
    return (
      <div className="p-4">
        <div className="h-36 rounded-lg" style={{ backgroundColor: 'var(--surface-muted)' }} />
      </div>
    );
  }

  const activeRecord = data?.records?.[0] || null;

  return (
    <div className="space-y-4 p-4">
      {/* Authority Header */}
      <div
        className="flex items-center justify-between gap-2 rounded-lg px-3.5 py-2.5 text-xs"
        style={{ backgroundColor: 'var(--surface-muted)' }}
      >
        <div className="flex min-w-0 items-center gap-2">
          <Landmark className="h-4 w-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
          <span className="truncate font-semibold">
            {data?.authorityAcronym || 'INEC'} Official Collation Ledger
          </span>
        </div>
        <a
          href={data?.officialPortalUrl || 'https://www.inecnigeria.org/'}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1 font-medium underline-offset-2 hover:underline"
          style={{ color: 'var(--accent)' }}
        >
          <span>INEC portal</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      {/* Live Official Scoreboard when collated data exists */}
      {activeRecord ? (
        <div
          className="rounded-lg border p-4"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--line)' }}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-editorial text-xl font-bold">{activeRecord.regionName}</h2>
              <p className="text-xs capitalize" style={{ color: 'var(--text-muted)' }}>
                {activeRecord.collationLevel.replace('_', ' ')} collation ({activeRecord.verificationStatus})
              </p>
            </div>
            <div className="text-right">
              <div className="text-base font-bold tabular-nums">
                {activeRecord.totalValidVotes.toLocaleString()}
              </div>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Valid votes
              </div>
            </div>
          </div>

          {/* Party Tally Ledger */}
          <div className="mt-4 space-y-3">
            {activeRecord.tallies.map((tally) => (
              <div key={tally.partyCode}>
                <div className="flex items-baseline justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-xs"
                      style={{ backgroundColor: tally.colorHex || 'var(--accent)' }}
                    />
                    <span className="font-semibold">{tally.partyCode}</span>
                    {tally.candidateName && (
                      <span style={{ color: 'var(--text-muted)' }}>{tally.candidateName}</span>
                    )}
                  </div>
                  <div className="tabular-nums">
                    <span className="font-semibold">{tally.votes.toLocaleString()}</span>
                    <span className="ml-2" style={{ color: 'var(--text-muted)' }}>
                      {tally.percentage.toFixed(1)}%
                    </span>
                  </div>
                </div>
                <div
                  className="mt-1.5 h-2 w-full overflow-hidden rounded"
                  style={{ backgroundColor: 'var(--surface-muted)' }}
                >
                  <div
                    className="h-full rounded transition-[width] duration-300 ease-out"
                    style={{
                      width: `${Math.min(100, Math.max(0, tally.percentage))}%`,
                      backgroundColor: tally.colorHex || 'var(--accent)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div
            className="mt-4 space-y-1.5 border-t pt-3 text-xs"
            style={{ borderColor: 'var(--line)', color: 'var(--text-muted)' }}
          >
            <div className="flex items-center justify-between">
              <span>Source: {activeRecord.sourceName}</span>
              <span className="tabular-nums">
                Updated {formatFullTimestamp(activeRecord.updatedAt)} WAT
              </span>
            </div>
            {activeRecord.revisions.length > 0 && (
              <div className="flex items-center gap-1 pt-1">
                <History className="h-3.5 w-3.5" />
                <span>{activeRecord.revisions.length} recorded revision(s) logged</span>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Honest Pre-Collation Ledger Card */
        <div
          className="rounded-lg border p-5"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--line)' }}
        >
          <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--notice)' }}>
            <Clock className="h-3.5 w-3.5" />
            <span>Awaiting official collation</span>
          </div>

          <h2 className="font-editorial mt-2 text-2xl font-bold leading-snug">
            No official vote tallies published yet for {regionTitle}
          </h2>

          <p
            className="mt-2 text-sm leading-relaxed"
            style={{ color: 'var(--text-secondary)' }}
          >
            {data?.message ||
              'Official vote counts will appear here once INEC collation begins and structured results are published.'}
          </p>

          {/* Factual Jurisdiction Ledger Table (functional hairline rules) */}
          <dl
            className="mt-5 divide-y border-y text-xs"
            style={{ borderColor: 'var(--line)' }}
          >
            <div className="flex items-center justify-between py-2.5" style={{ borderColor: 'var(--line)' }}>
              <dt style={{ color: 'var(--text-muted)' }}>Jurisdiction</dt>
              <dd className="font-semibold">{regionTitle}</dd>
            </div>
            <div className="flex items-center justify-between py-2.5" style={{ borderColor: 'var(--line)' }}>
              <dt style={{ color: 'var(--text-muted)' }}>
                {stateMeta ? 'Capital and zone' : 'Coverage'}
              </dt>
              <dd className="font-semibold">
                {stateMeta ? `${stateMeta.capital}, ${stateMeta.zone}` : '36 states and FCT'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5" style={{ borderColor: 'var(--line)' }}>
              <dt style={{ color: 'var(--text-muted)' }}>Local governments tracked</dt>
              <dd className="font-semibold tabular-nums">
                {stateMeta ? `${stateLgaCount} LGAs` : '774 LGAs'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5" style={{ borderColor: 'var(--line)' }}>
              <dt style={{ color: 'var(--text-muted)' }}>Last checked</dt>
              <dd className="font-semibold tabular-nums">
                {data?.lastCheckedAt ? `${formatFullTimestamp(data.lastCheckedAt)} WAT` : 'Live'}
              </dd>
            </div>
          </dl>

          <div
            className="mt-4 flex items-start gap-2 text-xs leading-relaxed"
            style={{ color: 'var(--text-muted)' }}
          >
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>
              Official tallies are never merged with unverified projections, and every correction is
              timestamped in revision history.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
