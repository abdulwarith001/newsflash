'use client';

import React, { useMemo, useState } from 'react';
import { Tv, Globe, Radio, Play, Volume2, AlertCircle, Search, ExternalLink } from 'lucide-react';
import type { LiveChannelConfig } from '@/packs/types';
import type { ExtendedLiveChannel } from '@/lib/iptv';

interface LiveTabProps {
  nigeriaTv: ExtendedLiveChannel[];
  internationalTv: ExtendedLiveChannel[];
  radioStations: LiveChannelConfig[];
  activeChannelId: string | null;
  selectedStateSlug: string | null;
  selectedStateName: string | null;
  loading: boolean;
  tvError?: string;
  radioError?: string;
  onPlayChannel: (channel: LiveChannelConfig) => void;
}

type LiveSubTab = 'nigeria_tv' | 'intl_tv' | 'radio';

export function LiveTab({
  nigeriaTv,
  internationalTv,
  radioStations,
  activeChannelId,
  selectedStateSlug,
  selectedStateName,
  loading,
  tvError,
  radioError,
  onPlayChannel,
}: LiveTabProps) {
  const [subTab, setSubTab] = useState<LiveSubTab>('nigeria_tv');
  const [filter, setFilter] = useState('');

  const q = filter.trim().toLowerCase();

  const visibleNigeriaTv = useMemo(
    () => (q ? nigeriaTv.filter((c) => c.name.toLowerCase().includes(q)) : nigeriaTv),
    [nigeriaTv, q]
  );

  const visibleIntlTv = useMemo(
    () => (q ? internationalTv.filter((c) => c.name.toLowerCase().includes(q)) : internationalTv),
    [internationalTv, q]
  );

  const visibleRadio = useMemo(
    () =>
      q
        ? radioStations.filter(
            (s) =>
              s.name.toLowerCase().includes(q) || (s.city || '').toLowerCase().includes(q)
          )
        : radioStations,
    [radioStations, q]
  );

  return (
    <div className="flex flex-col pb-6">
      {/* Sub-navigation: Nigerian TV / International News / Radio */}
      <div
        className="sticky top-0 z-10 space-y-2.5 px-4 py-3"
        style={{ backgroundColor: 'var(--surface)' }}
      >
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: 'nigeria_tv', label: 'Nigeria TV', count: nigeriaTv.length, icon: Tv },
              { id: 'intl_tv', label: 'World News', count: internationalTv.length, icon: Globe },
              { id: 'radio', label: 'Radio', count: radioStations.length, icon: Radio },
            ] as const
          ).map(({ id, label, count, icon: Icon }) => {
            const active = subTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                className="flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors duration-150"
                style={{
                  backgroundColor: active ? 'var(--text)' : 'var(--surface-muted)',
                  color: active ? 'var(--surface)' : 'var(--text-secondary)',
                }}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{label}</span>
                {count > 0 && (
                  <span className="tabular-nums opacity-75">{count}</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Quick Channel Filter */}
        <div
          className="flex min-h-9 items-center rounded-lg border px-2.5"
          style={{ backgroundColor: 'var(--surface-muted)', borderColor: 'var(--line)' }}
        >
          <Search className="mr-2 h-3.5 w-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
          <label htmlFor="live-channel-filter" className="sr-only">
            Filter live channels
          </label>
          <input
            id="live-channel-filter"
            name="live-channel-filter"
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={
              subTab === 'nigeria_tv'
                ? 'Filter Nigerian TV channels'
                : subTab === 'intl_tv'
                  ? 'Filter Al Jazeera, France 24, DW, Africanews'
                  : 'Filter Nigerian radio stations or cities'
            }
            className="w-full bg-transparent text-xs focus:outline-none placeholder:text-[var(--text-muted)]"
          />
        </div>
      </div>

      {/* Loading State */}
      {loading && nigeriaTv.length === 0 && internationalTv.length === 0 && (
        <div className="space-y-2 px-4 pt-1">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-14 rounded-lg"
              style={{ backgroundColor: 'var(--surface-muted)' }}
            />
          ))}
        </div>
      )}

      {/* Nigerian TV List */}
      {subTab === 'nigeria_tv' && (
        <div className="space-y-2 px-4">
          {tvError && nigeriaTv.length === 0 && (
            <div
              className="flex items-start gap-2 rounded-lg p-3 text-xs"
              style={{ backgroundColor: 'var(--notice-soft)', color: 'var(--notice)' }}
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Nigerian HLS directory temporarily unavailable ({tvError}).</span>
            </div>
          )}

          {!loading && visibleNigeriaTv.length === 0 && (
            <p className="py-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
              No Nigerian TV channels matched your filter.
            </p>
          )}

          {visibleNigeriaTv.map((ch) => {
            const isPlaying = activeChannelId === ch.id;
            return (
              <div
                key={ch.id}
                className="flex min-h-14 items-center justify-between gap-3 rounded-lg p-3 transition-colors duration-150"
                style={{
                  backgroundColor: isPlaying ? 'var(--accent-soft)' : 'var(--surface-muted)',
                }}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  {ch.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={ch.logoUrl}
                      alt=""
                      width={32}
                      height={32}
                      className="h-8 w-8 shrink-0 rounded bg-white object-contain p-0.5"
                    />
                  ) : (
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded text-xs font-bold"
                      style={{ backgroundColor: 'var(--surface)', color: 'var(--text-muted)' }}
                    >
                      TV
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{ch.name}</div>
                    <div className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                      {ch.provider === 'youtube_live' && ch.youtubeEmbeddable === false
                        ? 'Currently offline or embed-restricted'
                        : ch.provider === 'youtube_live'
                          ? 'Live broadcast'
                          : ch.youtubeFallbackChannelId
                            ? 'Direct HLS with backup feed'
                            : `Direct HLS stream${ch.fallbackUrls?.length ? ` (${ch.fallbackUrls.length + 1} feeds)` : ''}`}
                    </div>
                  </div>
                </div>

                {ch.provider === 'youtube_live' && ch.youtubeEmbeddable === false ? (
                  <a
                    href={ch.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors duration-150 hover:bg-[var(--surface)]"
                    style={{
                      borderColor: 'var(--line-strong)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <span>Open site</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => onPlayChannel(ch)}
                    className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-opacity duration-150 hover:opacity-90"
                    style={{
                      backgroundColor: isPlaying ? 'var(--danger)' : 'var(--accent)',
                      color: isPlaying ? '#FFFFFF' : 'var(--accent-text)',
                    }}
                  >
                    {isPlaying ? (
                      <>
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>Playing</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>Watch</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* International News TV List */}
      {subTab === 'intl_tv' && (
        <div className="space-y-2 px-4">
          <p className="pb-1 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            Global and African news broadcasters reporting on Nigeria and regional developments via
            direct HLS streams.
          </p>

          {!loading && visibleIntlTv.length === 0 && (
            <p className="py-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
              No international news channels matched your filter.
            </p>
          )}

          {visibleIntlTv.map((ch) => {
            const isPlaying = activeChannelId === ch.id;
            return (
              <div
                key={ch.id}
                className="flex min-h-14 items-center justify-between gap-3 rounded-lg p-3 transition-colors duration-150"
                style={{
                  backgroundColor: isPlaying ? 'var(--accent-soft)' : 'var(--surface-muted)',
                }}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  {ch.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={ch.logoUrl}
                      alt=""
                      width={32}
                      height={32}
                      className="h-8 w-8 shrink-0 rounded bg-white object-contain p-0.5"
                    />
                  ) : (
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded text-xs font-bold"
                      style={{ backgroundColor: 'var(--surface)', color: 'var(--text-muted)' }}
                    >
                      INT
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{ch.name}</div>
                    <div className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                      {ch.provider === 'youtube_live'
                        ? 'International YouTube Live'
                        : ch.youtubeFallbackChannelId
                          ? 'Direct HLS with YouTube backup'
                          : `International news HLS${ch.fallbackUrls?.length ? ` (${ch.fallbackUrls.length + 1} feeds)` : ''}`}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onPlayChannel(ch)}
                  className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-opacity duration-150 hover:opacity-90"
                  style={{
                    backgroundColor: isPlaying ? 'var(--danger)' : 'var(--accent)',
                    color: isPlaying ? '#FFFFFF' : 'var(--accent-text)',
                  }}
                >
                  {isPlaying ? (
                    <>
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Playing</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>Watch</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Nigerian Radio List */}
      {subTab === 'radio' && (
        <div className="space-y-1.5 px-4">
          {selectedStateName && (
            <p className="pb-1 text-xs" style={{ color: 'var(--text-muted)' }}>
              Showing stations near {selectedStateName} first.
            </p>
          )}

          {radioError && radioStations.length === 0 && (
            <div
              className="flex items-start gap-2 rounded-lg p-3 text-xs"
              style={{ backgroundColor: 'var(--notice-soft)', color: 'var(--notice)' }}
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Radio Browser directory temporarily unreachable ({radioError}).</span>
            </div>
          )}

          {visibleRadio.map((st) => {
            const isPlaying = activeChannelId === st.id;
            const isLocalMatch = Boolean(selectedStateSlug && st.stateSlug === selectedStateSlug);
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onPlayChannel(st)}
                className="flex min-h-14 w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors duration-150 hover:bg-[var(--surface-muted)]"
                style={{
                  backgroundColor: isPlaying ? 'var(--accent-soft)' : 'transparent',
                }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="truncate text-sm font-medium">{st.name}</span>
                    {isLocalMatch && (
                      <span className="nf-dateline-mark shrink-0 text-xs">Local</span>
                    )}
                  </div>
                  <div className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
                    {st.city ? `${st.city} — ` : ''}
                    {st.description}
                  </div>
                </div>

                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                  style={{
                    backgroundColor: isPlaying ? 'var(--danger)' : 'var(--surface-muted)',
                    color: isPlaying ? '#FFFFFF' : 'var(--text)',
                  }}
                >
                  {isPlaying ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <Play className="h-3.5 w-3.5 fill-current" />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
