'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Sun,
  Moon,
  Box,
  Map as MapIcon,
  Star,
  X,
  Clock,
  MapPin,
  Newspaper,
} from 'lucide-react';
import { NIGERIA_STATES } from '@/packs/nigeria/config';
import lgaIndexRaw from '@/packs/nigeria/lgaIndex.json';
import type { LgaIndexEntry } from '@/packs/types';
import type { NewsItem } from '@/lib/provenance/types';
import type { SavedRegion } from '@/lib/storage';
import { formatNigeriaTime, formatRelativeTime } from '@/lib/time';

const LGA_INDEX = lgaIndexRaw as LgaIndexEntry[];

interface SearchOption {
  kind: 'national' | 'state' | 'lga';
  label: string;
  sublabel: string;
  stateSlug?: string;
  lgaSlug?: string;
}

interface TopBarProps {
  selectedStateSlug: string | null;
  selectedLgaSlug: string | null;
  savedRegions: SavedRegion[];
  newsItems: NewsItem[];
  newsQuery: string;
  mapMode: '2d' | '3d';
  theme: 'light' | 'dark';
  onSelectRegion: (stateSlug: string | null, lgaSlug?: string | null) => void;
  onSelectArticle: (item: NewsItem) => void;
  onSetNewsQuery: (query: string) => void;
  onToggleMapMode: () => void;
  onToggleTheme: () => void;
}

export function TopBar({
  selectedStateSlug,
  selectedLgaSlug,
  savedRegions,
  newsItems,
  newsQuery,
  mapMode,
  theme,
  onSelectRegion,
  onSelectArticle,
  onSetNewsQuery,
  onToggleMapMode,
  onToggleTheme,
}: TopBarProps) {
  const [query, setQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [clock, setClock] = useState('');
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setClock(formatNigeriaTime());
    const id = setInterval(() => setClock(formatNigeriaTime()), 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setIsSearchOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const results = useMemo<SearchOption[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return NIGERIA_STATES.slice(0, 8).map((s) => ({
        kind: 'state',
        label: s.name,
        sublabel: `${s.capital}, ${s.zone}`,
        stateSlug: s.slug,
      }));
    }

    const matches: SearchOption[] = [];
    if ('nigeria'.includes(q) || 'national'.includes(q)) {
      matches.push({
        kind: 'national',
        label: 'Nigeria (National)',
        sublabel: 'All 36 states and FCT',
      });
    }

    for (const s of NIGERIA_STATES) {
      if (
        s.name.toLowerCase().includes(q) ||
        s.capital.toLowerCase().includes(q) ||
        s.zone.toLowerCase().includes(q)
      ) {
        matches.push({
          kind: 'state',
          label: s.name,
          sublabel: `State capital ${s.capital}`,
          stateSlug: s.slug,
        });
      }
    }

    for (const lga of LGA_INDEX) {
      if (lga.name.toLowerCase().includes(q) || lga.stateName.toLowerCase().includes(q)) {
        matches.push({
          kind: 'lga',
          label: lga.name,
          sublabel: `${lga.stateName} State LGA`,
          stateSlug: lga.stateSlug,
          lgaSlug: lga.slug,
        });
        if (matches.length >= 18) break;
      }
    }

    return matches.slice(0, 8);
  }, [query]);

  const matchingNews = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    return newsItems
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.excerpt.toLowerCase().includes(q) ||
          item.sourceShortName.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [query, newsItems]);

  return (
    <header
      className="relative z-40 flex h-14 shrink-0 items-center justify-between gap-2 border-b px-3 sm:px-4"
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--line)',
      }}
    >
      {/* Brand Wordmark and Live WAT Clock */}
      <div className="flex shrink-0 items-center gap-3">
        <button
          type="button"
          onClick={() => onSelectRegion(null, null)}
          className="group flex min-h-11 items-center gap-2 rounded-lg px-1 text-left transition-opacity duration-200 hover:opacity-85"
          aria-label="Return to Nigeria national desk"
        >
          <span
            className="flex h-7 w-7 items-center justify-center rounded text-xs font-bold"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            NF
          </span>
          <span className="font-editorial text-[20px] font-bold tracking-tight">
            Newsflash
          </span>
        </button>

        {clock && (
          <div
            className="hidden items-center gap-1.5 text-xs tabular-nums md:flex"
            style={{ color: 'var(--text-muted)' }}
            title="West Africa Time (Africa/Lagos)"
          >
            <Clock className="h-3.5 w-3.5" />
            <span>{clock} WAT</span>
          </div>
        )}
      </div>

      {/* Unified Places and News Search */}
      <div ref={searchRef} className="relative mx-1 flex-1 max-w-md">
        <label htmlFor="region-search" className="sr-only">
          Search Nigerian states, local government areas, or breaking news
        </label>
        <div
          className="flex min-h-10 items-center rounded-lg border px-3 transition-colors duration-200"
          style={{
            backgroundColor: 'var(--surface-muted)',
            borderColor: isSearchOpen ? 'var(--accent)' : 'var(--line)',
          }}
        >
          <Search
            className="mr-2 h-4 w-4 shrink-0"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            id="region-search"
            name="region-search"
            type="search"
            autoComplete="off"
            value={query}
            onFocus={() => setIsSearchOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsSearchOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && query.trim()) {
                e.preventDefault();
                onSetNewsQuery(query.trim());
                setIsSearchOpen(false);
              } else if (e.key === 'Escape') {
                setIsSearchOpen(false);
              }
            }}
            placeholder="Search states, LGAs, or news (e.g. Ikeja, INEC)"
            className="w-full bg-transparent text-sm focus:outline-none placeholder:text-[var(--text-muted)]"
          />
          {(query || newsQuery) && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                onSetNewsQuery('');
              }}
              className="ml-1 flex h-8 w-8 items-center justify-center rounded transition-colors duration-150 hover:bg-black/5 dark:hover:bg-white/10"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" style={{ color: 'var(--text-muted)' }} />
            </button>
          )}
        </div>

        {isSearchOpen && (
          <div
            className="nf-scroll absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-96 overflow-y-auto rounded-lg border p-1.5 shadow-md"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--line)',
            }}
          >
            {/* Quick filter-feed action when typing a news query */}
            {query.trim().length >= 2 && (
              <button
                type="button"
                onClick={() => {
                  onSetNewsQuery(query.trim());
                  setIsSearchOpen(false);
                }}
                className="mb-1 flex min-h-10 w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs font-semibold transition-colors duration-150 hover:opacity-90"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                }}
              >
                <span>Filter briefing for “{query.trim()}”</span>
                <span className="tabular-nums">
                  {matchingNews.length}
                  {matchingNews.length === 6 ? '+' : ''} matches
                </span>
              </button>
            )}

            {results.length === 0 && matchingNews.length === 0 ? (
              <div
                className="px-3 py-4 text-center text-sm"
                style={{ color: 'var(--text-muted)' }}
              >
                No places or live dispatches matched “{query}”.
              </div>
            ) : (
              <>
                {results.length > 0 && (
                  <div className="mb-1">
                    <div
                      className="px-2.5 py-1 text-xs font-semibold"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      States and LGAs
                    </div>
                    {results.map((opt, idx) => (
                      <button
                        key={`${opt.kind}-${opt.stateSlug || 'ng'}-${opt.lgaSlug || idx}`}
                        type="button"
                        onClick={() => {
                          onSelectRegion(opt.stateSlug || null, opt.lgaSlug || null);
                          setIsSearchOpen(false);
                          setQuery('');
                        }}
                        className="flex min-h-10 w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left transition-colors duration-150 hover:bg-[var(--surface-muted)]"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <MapPin
                            className="h-3.5 w-3.5 shrink-0"
                            style={{
                              color:
                                opt.kind === 'lga' ? 'var(--accent)' : 'var(--text-muted)',
                            }}
                          />
                          <div className="truncate">
                            <div className="truncate text-sm font-medium">{opt.label}</div>
                            <div
                              className="truncate text-xs"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              {opt.sublabel}
                            </div>
                          </div>
                        </div>
                        <span
                          className="ml-2 shrink-0 text-xs font-medium capitalize"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {opt.kind === 'lga' ? 'LGA' : opt.kind}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {matchingNews.length > 0 && (
                  <div className="pt-1">
                    <div
                      className="px-2.5 py-1 text-xs font-semibold"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Live dispatches
                    </div>
                    {matchingNews.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelectArticle(item);
                          setIsSearchOpen(false);
                        }}
                        className="flex min-h-11 w-full items-start gap-2 rounded-md px-2.5 py-2 text-left transition-colors duration-150 hover:bg-[var(--surface-muted)]"
                      >
                        <Newspaper
                          className="mt-0.5 h-3.5 w-3.5 shrink-0"
                          style={{ color: 'var(--text-muted)' }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="line-clamp-2 text-xs font-semibold leading-snug">
                            {item.title}
                          </div>
                          <div
                            className="mt-0.5 text-[11px] tabular-nums"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {item.sourceShortName}, {formatRelativeTime(item.publishedAt)}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Saved Locations, 2D/3D Switch, and Theme Switch */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {savedRegions.length > 0 && (
          <div className="hidden items-center gap-1.5 lg:flex">
            {savedRegions.slice(0, 3).map((saved) => {
              const isActive =
                selectedStateSlug === saved.stateSlug &&
                (saved.lgaSlug || null) === selectedLgaSlug;
              return (
                <button
                  key={`${saved.stateSlug}-${saved.lgaSlug || 'state'}`}
                  type="button"
                  onClick={() => onSelectRegion(saved.stateSlug, saved.lgaSlug || null)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors duration-150"
                  style={{
                    backgroundColor: isActive ? 'var(--accent-soft)' : 'var(--surface-muted)',
                    borderColor: isActive ? 'var(--accent)' : 'var(--line)',
                    color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  <Star className="h-3 w-3 fill-current" />
                  <span>{saved.lgaName ? saved.lgaName : saved.stateName}</span>
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={onToggleMapMode}
          className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors duration-150 hover:bg-[var(--surface-muted)] sm:min-h-9"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--line)',
            color: 'var(--text)',
          }}
          title={mapMode === '3d' ? 'Switch to 2D map' : 'Switch to 3D relief map'}
          aria-label={mapMode === '3d' ? 'Switch to 2D map' : 'Switch to 3D relief map'}
        >
          {mapMode === '3d' ? (
            <>
              <Box className="h-3.5 w-3.5" />
              <span>3D</span>
            </>
          ) : (
            <>
              <MapIcon className="h-3.5 w-3.5" />
              <span>2D</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border transition-colors duration-150 hover:bg-[var(--surface-muted)] sm:min-h-9 sm:min-w-9"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--line)',
            color: 'var(--text)',
          }}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
    </header>
  );
}
