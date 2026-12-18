'use client';

import React, { useMemo, useState } from 'react';
import { Play, Volume2, Radio, ChevronDown, ChevronUp, Tv } from 'lucide-react';
import type { LiveChannelConfig } from '@/packs/types';
import type { ExtendedLiveChannel } from '@/lib/iptv';

interface LiveBroadcastStripProps {
  nigeriaTv: ExtendedLiveChannel[];
  internationalTv: ExtendedLiveChannel[];
  radioStations: LiveChannelConfig[];
  activeChannelId: string | null;
  selectedStateName: string | null;
  onPlayChannel: (channel: LiveChannelConfig) => void;
}

export function LiveBroadcastStrip({
  nigeriaTv,
  internationalTv,
  radioStations,
  activeChannelId,
  selectedStateName,
  onPlayChannel,
}: LiveBroadcastStripProps) {
  const [expanded, setExpanded] = useState(false);

  // Pick top 4 playable news desks for instant 1-tap access
  const quickPicks = useMemo(() => {
    const playableNg = nigeriaTv.filter(
      (c) => !(c.provider === 'youtube_live' && c.youtubeEmbeddable === false)
    );
    const playableIntl = internationalTv.filter(
      (c) => !(c.provider === 'youtube_live' && c.youtubeEmbeddable === false)
    );
    return [...playableNg.slice(0, 2), ...playableIntl.slice(0, 2)].slice(0, 4);
  }, [nigeriaTv, internationalTv]);

  const totalChannels = nigeriaTv.length + internationalTv.length + radioStations.length;
  if (totalChannels === 0) return null;

  return (
    <section
      aria-label="Live broadcasts"
      className="shrink-0 border-y px-4 py-2.5"
      style={{
        backgroundColor: 'var(--surface-muted)',
        borderColor: 'var(--line)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--danger)' }} />
          <span>Watch or listen live</span>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex min-h-7 items-center gap-1 text-xs font-medium transition-opacity duration-150 hover:opacity-75"
          style={{ color: 'var(--text-muted)' }}
        >
          <span>{expanded ? 'Hide channels' : `All TV and radio (${totalChannels})`}</span>
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* 1-Tap Quick Broadcast Buttons */}
      <div className="nf-scroll mt-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {quickPicks.map((ch) => {
          const isPlaying = activeChannelId === ch.id;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => onPlayChannel(ch)}
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors duration-150"
              style={{
                backgroundColor: isPlaying ? 'var(--danger)' : 'var(--surface)',
                borderColor: isPlaying ? 'var(--danger)' : 'var(--line)',
                color: isPlaying ? '#FFFFFF' : 'var(--text)',
              }}
            >
              {isPlaying ? (
                <Volume2 className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Play className="h-3 w-3 shrink-0 fill-current" style={{ color: 'var(--accent)' }} />
              )}
              <span className="whitespace-nowrap">{ch.shortName}</span>
            </button>
          );
        })}

        {radioStations[0] && (
          <button
            type="button"
            onClick={() => onPlayChannel(radioStations[0])}
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors duration-150"
            style={{
              backgroundColor:
                activeChannelId === radioStations[0].id ? 'var(--danger)' : 'var(--surface)',
              borderColor:
                activeChannelId === radioStations[0].id ? 'var(--danger)' : 'var(--line)',
              color: activeChannelId === radioStations[0].id ? '#FFFFFF' : 'var(--text-secondary)',
            }}
          >
            <Radio className="h-3.5 w-3.5 shrink-0" />
            <span className="whitespace-nowrap">
              {selectedStateName ? `${selectedStateName} Radio` : 'Live Radio'}
            </span>
          </button>
        )}
      </div>

      {/* Expandable Curated TV + Radio Drawer */}
      {expanded && (
        <div
          className="nf-scroll mt-2.5 max-h-64 space-y-3 overflow-y-auto rounded-lg border p-3"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--line)',
          }}
        >
          {nigeriaTv.length > 0 && (
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                <Tv className="h-3.5 w-3.5" />
                <span>Nigerian news TV</span>
              </div>
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {nigeriaTv.map((ch) => {
                  const isPlaying = activeChannelId === ch.id;
                  const externalOnly =
                    ch.provider === 'youtube_live' && ch.youtubeEmbeddable === false;
                  return externalOnly ? (
                    <a
                      key={ch.id}
                      href={ch.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-9 items-center justify-between rounded-md px-2.5 text-xs transition-colors hover:bg-[var(--surface-muted)]"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <span className="truncate">{ch.name}</span>
                      <span className="ml-2 shrink-0 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        Site
                      </span>
                    </a>
                  ) : (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => onPlayChannel(ch)}
                      className="flex min-h-9 items-center justify-between rounded-md px-2.5 text-left text-xs font-medium transition-colors hover:bg-[var(--surface-muted)]"
                      style={{
                        backgroundColor: isPlaying ? 'var(--accent-soft)' : 'transparent',
                        color: isPlaying ? 'var(--accent)' : 'var(--text)',
                      }}
                    >
                      <span className="truncate">{ch.name}</span>
                      {isPlaying ? (
                        <Volume2 className="ml-2 h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <Play className="ml-2 h-3 w-3 shrink-0 fill-current opacity-60" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {internationalTv.length > 0 && (
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                <Tv className="h-3.5 w-3.5" />
                <span>International Africa and world desks</span>
              </div>
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {internationalTv.map((ch) => {
                  const isPlaying = activeChannelId === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => onPlayChannel(ch)}
                      className="flex min-h-9 items-center justify-between rounded-md px-2.5 text-left text-xs font-medium transition-colors hover:bg-[var(--surface-muted)]"
                      style={{
                        backgroundColor: isPlaying ? 'var(--accent-soft)' : 'transparent',
                        color: isPlaying ? 'var(--accent)' : 'var(--text)',
                      }}
                    >
                      <span className="truncate">{ch.name}</span>
                      {isPlaying ? (
                        <Volume2 className="ml-2 h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <Play className="ml-2 h-3 w-3 shrink-0 fill-current opacity-60" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {radioStations.length > 0 && (
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                <Radio className="h-3.5 w-3.5" />
                <span>
                  {selectedStateName ? `Nigerian radio (${selectedStateName} first)` : 'Nigerian radio'}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {radioStations.slice(0, 14).map((st) => {
                  const isPlaying = activeChannelId === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => onPlayChannel(st)}
                      className="flex min-h-9 items-center justify-between rounded-md px-2.5 text-left text-xs font-medium transition-colors hover:bg-[var(--surface-muted)]"
                      style={{
                        backgroundColor: isPlaying ? 'var(--accent-soft)' : 'transparent',
                        color: isPlaying ? 'var(--accent)' : 'var(--text)',
                      }}
                    >
                      <span className="truncate">{st.name}</span>
                      {isPlaying ? (
                        <Volume2 className="ml-2 h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <Play className="ml-2 h-3 w-3 shrink-0 fill-current opacity-60" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
