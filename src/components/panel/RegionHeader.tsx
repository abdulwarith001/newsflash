'use client';

import React from 'react';
import { ArrowLeft, Star } from 'lucide-react';
import { NIGERIA_STATES_BY_SLUG } from '@/packs/nigeria/config';
import type { LgaIndexEntry } from '@/packs/types';

interface RegionHeaderProps {
  selectedStateSlug: string | null;
  selectedLgaSlug: string | null;
  stateLgas: LgaIndexEntry[];
  isSaved: boolean;
  onBack: () => void;
  onToggleSave: () => void;
  onSelectLga: (stateSlug: string, lgaSlug: string | null) => void;
}

export function RegionHeader({
  selectedStateSlug,
  selectedLgaSlug,
  stateLgas,
  isSaved,
  onBack,
  onToggleSave,
  onSelectLga,
}: RegionHeaderProps) {
  const stateMeta = selectedStateSlug ? NIGERIA_STATES_BY_SLUG[selectedStateSlug] : null;
  const activeLga = selectedLgaSlug
    ? stateLgas.find((l) => l.slug === selectedLgaSlug)
    : null;

  const title = activeLga
    ? activeLga.name
    : stateMeta
      ? `${stateMeta.name}${stateMeta.slug === 'fct' ? '' : ' State'}`
      : 'Nigeria';

  const subtitle = activeLga && stateMeta
    ? `Local government area in ${stateMeta.name} State (${stateMeta.zone})`
    : stateMeta
      ? `Capital ${stateMeta.capital}, ${stateMeta.zone}`
      : 'Live national briefing across 36 states, FCT, and 774 LGAs';

  return (
    <div className="shrink-0 px-4 pt-3.5 pb-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          {selectedStateSlug && (
            <button
              type="button"
              onClick={onBack}
              className="mb-1 inline-flex min-h-8 items-center gap-1 text-xs font-medium transition-opacity duration-150 hover:opacity-75"
              style={{ color: 'var(--text-muted)' }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{selectedLgaSlug ? `Back to ${stateMeta?.name}` : 'Back to Nigeria'}</span>
            </button>
          )}
          <h1 className="font-editorial truncate text-[26px] font-bold leading-tight tracking-tight">
            {title}
          </h1>
          <p
            className="mt-0.5 text-xs leading-normal"
            style={{ color: 'var(--text-muted)' }}
          >
            {subtitle}
          </p>
        </div>

        {selectedStateSlug && (
          <button
            type="button"
            onClick={onToggleSave}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors duration-150 sm:min-h-9"
            style={{
              backgroundColor: isSaved ? 'var(--accent-soft)' : 'var(--surface)',
              borderColor: isSaved ? 'var(--accent)' : 'var(--line)',
              color: isSaved ? 'var(--accent)' : 'var(--text-secondary)',
            }}
            aria-label={isSaved ? 'Remove from saved locations' : 'Save location'}
          >
            <Star className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`} />
            <span>{isSaved ? 'Saved' : 'Save'}</span>
          </button>
        )}
      </div>

      {/* Clean LGA Dropdown Selector (replaces cramped 25-pill scrollbar) */}
      {selectedStateSlug && stateLgas.length > 0 && (
        <div className="mt-2.5 flex items-center gap-2">
          <label htmlFor="lga-select" className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Area
          </label>
          <select
            id="lga-select"
            name="lga-select"
            value={selectedLgaSlug || ''}
            onChange={(e) => onSelectLga(selectedStateSlug, e.target.value || null)}
            className="min-h-9 flex-1 rounded-lg border px-2.5 text-xs font-medium transition-colors duration-150"
            style={{
              backgroundColor: 'var(--surface-muted)',
              borderColor: 'var(--line)',
              color: 'var(--text)',
            }}
          >
            <option value="">All {stateLgas.length} local government areas</option>
            {stateLgas.map((lga) => (
              <option key={lga.slug} value={lga.slug}>
                {lga.name}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
