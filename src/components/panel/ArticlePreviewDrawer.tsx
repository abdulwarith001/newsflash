'use client';

import React, { useEffect, useState } from 'react';
import { X, ExternalLink, ShieldCheck, Loader2 } from 'lucide-react';
import type { NewsItem } from '@/lib/provenance/types';
import { formatFullTimestamp } from '@/lib/time';

interface ArticlePreviewDrawerProps {
  article: NewsItem | null;
  onClose: () => void;
  onSelectRegion: (stateSlug: string, lgaSlug?: string | null) => void;
}

interface ReaderState {
  loading: boolean;
  paragraphs: string[];
  imageUrl?: string;
  usedReader: boolean;
}

export function ArticlePreviewDrawer({
  article,
  onClose,
  onSelectRegion,
}: ArticlePreviewDrawerProps) {
  const [reader, setReader] = useState<ReaderState>({
    loading: false,
    paragraphs: [],
    imageUrl: undefined,
    usedReader: false,
  });

  useEffect(() => {
    if (!article || article.mediaKind === 'video') {
      setReader({ loading: false, paragraphs: [], imageUrl: undefined, usedReader: false });
      return;
    }

    // If RSS already supplied 3+ full paragraphs, no extra fetch needed
    if (article.bodyParagraphs && article.bodyParagraphs.length >= 3) {
      setReader({
        loading: false,
        paragraphs: article.bodyParagraphs,
        imageUrl: undefined,
        usedReader: true,
      });
      return;
    }

    let cancelled = false;
    setReader({ loading: true, paragraphs: [], imageUrl: undefined, usedReader: false });

    fetch(`/api/nigeria/article?url=${encodeURIComponent(article.url)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (cancelled) return;
        if (json?.status === 'ok' && Array.isArray(json.paragraphs) && json.paragraphs.length > 0) {
          setReader({
            loading: false,
            paragraphs: json.paragraphs,
            imageUrl: json.imageUrl,
            usedReader: true,
          });
        } else {
          setReader({ loading: false, paragraphs: [], imageUrl: undefined, usedReader: false });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setReader({ loading: false, paragraphs: [], imageUrl: undefined, usedReader: false });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [article]);

  if (!article) return null;

  const displayParagraphs =
    reader.paragraphs.length > 0
      ? reader.paragraphs
      : article.bodyParagraphs && article.bodyParagraphs.length > 0
        ? article.bodyParagraphs
        : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-end bg-slate-950/50 sm:items-stretch"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Story reader"
    >
      <div
        className="nf-scroll flex max-h-[88vh] w-full flex-col overflow-y-auto rounded-t-xl border-t shadow-lg sm:max-h-full sm:w-[540px] sm:rounded-none sm:border-t-0 sm:border-l"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--line)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="sticky top-0 z-10 flex items-center justify-between border-b px-4 py-3"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--line)' }}
        >
          <div className="flex min-w-0 items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={article.sourceFaviconUrl}
              alt=""
              width={16}
              height={16}
              className="h-4 w-4 shrink-0 rounded-xs"
            />
            <span className="truncate text-sm font-semibold">{article.sourceName}</span>
            {reader.usedReader && (
              <span
                className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium"
                style={{ backgroundColor: 'var(--surface-muted)', color: 'var(--text-muted)' }}
              >
                Reader view
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-lg transition-colors duration-150 hover:bg-[var(--surface-muted)] sm:min-h-9 sm:min-w-9"
            aria-label="Close reader"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 px-5 pb-6 pt-4">
          <p className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
            Published {formatFullTimestamp(article.publishedAt)} WAT, geographic confidence{' '}
            {article.geoConfidence}
          </p>

          <h2 className="font-editorial mt-2 text-2xl font-bold leading-snug">
            {article.title}
          </h2>

          {/* Inline YouTube Video Preview if video */}
          {article.mediaKind === 'video' && article.videoId && (
            <div
              className="mt-4 aspect-video overflow-hidden rounded-lg border bg-black"
              style={{ borderColor: 'var(--line)' }}
            >
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(article.videoId)}?rel=0`}
                title={article.title}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          )}

          {/* Optional Publisher Lead Image in Reader View */}
          {reader.imageUrl && article.mediaKind !== 'video' && (
            <div
              className="mt-4 overflow-hidden rounded-lg border"
              style={{ borderColor: 'var(--line)' }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={reader.imageUrl}
                alt=""
                width={500}
                height={280}
                className="aspect-video w-full object-cover"
              />
            </div>
          )}

          {/* Subtle loading indicator while fetching full reader paragraphs */}
          {reader.loading && (
            <div
              className="mt-4 flex items-center gap-2 text-xs"
              style={{ color: 'var(--text-muted)' }}
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Loading reader view from {article.sourceShortName}</span>
            </div>
          )}

          {/* Full Reader Paragraphs or RSS Summary Fallback */}
          {displayParagraphs.length > 0 ? (
            <div className="mt-4 max-w-[65ch] space-y-4">
              {displayParagraphs.map((para, idx) => (
                <p
                  key={idx}
                  className="text-[16px] leading-[1.6]"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {para}
                </p>
              ))}
            </div>
          ) : (
            <p
              className="mt-4 max-w-[65ch] text-base leading-relaxed"
              style={{ color: 'var(--text-secondary)' }}
            >
              {article.excerpt || 'Open the publisher link below to read the complete report.'}
            </p>
          )}

          {/* Tagged Locations */}
          {article.locations.length > 0 && (
            <div className="mt-6">
              <h3 className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                Tagged locations
              </h3>
              <div className="mt-2 flex flex-wrap gap-3">
                {article.locations.map((loc, idx) => (
                  <button
                    key={`${loc.stateSlug}-${loc.lgaSlug || idx}`}
                    type="button"
                    onClick={() => {
                      onSelectRegion(loc.stateSlug, loc.lgaSlug || null);
                      onClose();
                    }}
                    className="nf-dateline-mark text-sm transition-opacity duration-150 hover:opacity-75"
                  >
                    {loc.lgaName ? `${loc.lgaName}, ${loc.stateName}` : loc.stateName}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Attribution Note */}
          <div
            className="mt-6 flex items-start gap-2.5 rounded-lg p-3.5 text-xs leading-relaxed"
            style={{
              backgroundColor: 'var(--surface-muted)',
              color: 'var(--text-secondary)',
            }}
          >
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>
              Original reporting by <strong>{article.sourceName}</strong>. Support Nigerian
              journalism by viewing the original article directly on the publisher’s website.
            </span>
          </div>
        </div>

        {/* Footer CTA */}
        <div
          className="sticky bottom-0 border-t p-4"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--line)' }}
        >
          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-opacity duration-150 hover:opacity-90"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-text)',
            }}
          >
            <span>Open original story on {article.sourceShortName}</span>
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      </div>
    </div>
  );
}
