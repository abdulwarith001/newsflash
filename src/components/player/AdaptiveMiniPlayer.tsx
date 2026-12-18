'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  X,
  Volume2,
  VolumeX,
  Minimize2,
  Maximize2,
  Play,
  Pause,
  PictureInPicture2,
  Maximize,
  AlertCircle,
  RotateCw,
  ExternalLink,
  GripHorizontal,
  Expand,
  Shrink,
} from 'lucide-react';
import type { LiveChannelConfig } from '@/packs/types';
import type { ExtendedLiveChannel } from '@/lib/iptv';
import { buildYouTubeEmbedUrl, type PlaybackState } from '@/lib/media/providers';

interface AdaptiveMiniPlayerProps {
  channel: LiveChannelConfig | null;
  onClose: () => void;
}

export function AdaptiveMiniPlayer({ channel, onClose }: AdaptiveMiniPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const ytIframeRef = useRef<HTMLIFrameElement | null>(null);
  const videoStageRef = useRef<HTMLDivElement | null>(null);

  function sendYouTubeCommand(func: 'playVideo' | 'pauseVideo' | 'mute' | 'unMute') {
    ytIframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: 'command', func, args: [] }),
      '*'
    );
  }

  const [playbackState, setPlaybackState] = useState<PlaybackState>('connecting');
  const [errorText, setErrorText] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [enlarged, setEnlarged] = useState(false);
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragOffsetRef = useRef({ x: 0, y: 0 });
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [streamIndex, setStreamIndex] = useState(0);
  const [usingYouTubeFallback, setUsingYouTubeFallback] = useState(false);

  const extChannel = channel as ExtendedLiveChannel | null;
  const youtubeChannelId =
    channel?.youtubeChannelId || extChannel?.youtubeFallbackChannelId || undefined;
  const resolvedVideoId = extChannel?.resolvedVideoId;
  const isYouTubeMode =
    Boolean(channel && (channel.provider === 'youtube_live' || usingYouTubeFallback) && (resolvedVideoId || youtubeChannelId));

  const candidateUrls = useMemo(() => {
    if (!channel) return [];
    return [channel.streamUrl, ...(channel.fallbackUrls || [])];
  }, [channel]);

  useEffect(() => {
    setStreamIndex(0);
    setUsingYouTubeFallback(false);
    setMinimized(false);
    setPaused(false);
    setPlaybackState('connecting');
  }, [channel?.id]);

  // Direct Audio Stream Provider (Radio)
  useEffect(() => {
    if (!channel || channel.provider !== 'audio_stream') return;
    const audio = audioRef.current;
    if (!audio) return;

    setPlaybackState('connecting');
    setErrorText(null);
    setPaused(false);

    audio.src = channel.streamUrl;
    audio.muted = muted;

    const onPlaying = () => {
      setPlaybackState('live');
      setErrorText(null);
    };
    const onError = () => {
      setPlaybackState('unavailable');
      setErrorText('Audio stream unreachable or blocked by broadcaster.');
    };

    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('error', onError);
    audio.play().catch(() => {
      setPlaybackState('unavailable');
      setErrorText('Press play to start audio or choose another station.');
    });

    return () => {
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('error', onError);
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    };
  }, [channel]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pure Direct HLS (.m3u8) Provider with Automatic Failover to backup HLS or YouTube Live
  useEffect(() => {
    if (!channel || channel.provider !== 'hls' || usingYouTubeFallback) return;
    const video = videoRef.current;
    if (!video) return;

    const activeUrl = candidateUrls[streamIndex];
    if (!activeUrl) {
      if (youtubeChannelId) {
        setUsingYouTubeFallback(true);
        setPlaybackState('live');
        setErrorText(null);
      } else {
        setPlaybackState('unavailable');
        setErrorText('All broadcast feeds for this channel are currently offline.');
      }
      return;
    }

    setPlaybackState('connecting');
    setErrorText(null);
    setPaused(false);
    video.muted = muted;

    let hls: Hls | null = null;
    let failed = false;
    let startedPlaying = false;

    const handleStreamFailure = (reason?: string) => {
      if (failed) return;
      failed = true;
      clearTimeout(stallTimer);
      if (streamIndex + 1 < candidateUrls.length) {
        setStreamIndex((idx) => idx + 1);
      } else if (youtubeChannelId) {
        setUsingYouTubeFallback(true);
        setPlaybackState('live');
        setErrorText(null);
      } else {
        setPlaybackState('unavailable');
        setErrorText(
          reason || 'Stream is currently offline, incompatible, or blocked by broadcaster CORS.'
        );
      }
    };

    const stallTimer = setTimeout(() => {
      if (!startedPlaying) {
        hls?.destroy();
        handleStreamFailure('Stream timed out without sending playable video frames.');
      }
    }, 10_000);

    const attemptPlay = () => {
      video
        .play()
        .then(() => {
          startedPlaying = true;
          clearTimeout(stallTimer);
          setPlaybackState('live');
          setPaused(false);
        })
        .catch((err: unknown) => {
          const errName = err instanceof Error ? err.name : '';
          if (errName === 'NotAllowedError') {
            // Browser blocked unmuted autoplay — retry muted so live video starts immediately
            video.muted = true;
            setMuted(true);
            video
              .play()
              .then(() => {
                startedPlaying = true;
                clearTimeout(stallTimer);
                setPlaybackState('live');
                setPaused(false);
              })
              .catch(() => handleStreamFailure('Unable to start playback for this stream.'));
          } else {
            handleStreamFailure('Stream codec or source failed to start in this browser.');
          }
        });
    };

    const onPlaying = () => {
      startedPlaying = true;
      clearTimeout(stallTimer);
      setPlaybackState('live');
      setErrorText(null);
      setPaused(false);
    };

    const onVideoError = () => handleStreamFailure();

    video.addEventListener('playing', onPlaying);

    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = activeUrl;
      video.addEventListener('error', onVideoError);
      attemptPlay();
    } else if (Hls.isSupported()) {
      hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 30,
        manifestLoadingTimeOut: 9000,
      });
      hls.loadSource(activeUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        attemptPlay();
      });
      hls.on(Hls.Events.ERROR, (_e, data) => {
        if (data.fatal) {
          hls?.destroy();
          handleStreamFailure();
        }
      });
    } else {
      clearTimeout(stallTimer);
      setPlaybackState('unavailable');
      setErrorText('HLS live playback is not supported in this browser.');
    }

    return () => {
      clearTimeout(stallTimer);
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('error', onVideoError);
      hls?.destroy();
      video.pause();
      video.removeAttribute('src');
      video.load();
    };
  }, [channel, candidateUrls, streamIndex, usingYouTubeFallback, youtubeChannelId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isYouTubeMode) return;
    function onMessage(e: MessageEvent) {
      if (typeof e.data !== 'string') return;
      try {
        const msg = JSON.parse(e.data);
        if (msg?.event === 'onError' && [2, 5, 100, 101, 150].includes(Number(msg.info))) {
          setPlaybackState('unavailable');
          setErrorText(
            `${channel?.shortName || 'This broadcaster'} is currently offline or restricts embedding.`
          );
        }
      } catch {
        // Ignore non-JSON postMessages
      }
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [isYouTubeMode, channel?.shortName]);

  // Smooth drag-to-move across the viewport with safe bounds clamping
  useEffect(() => {
    if (!isDragging) return;
    function onPointerMove(e: PointerEvent) {
      const card = cardRef.current;
      const w = card?.offsetWidth || 370;
      const h = card?.offsetHeight || 260;
      const maxX = Math.max(8, window.innerWidth - w - 8);
      const maxY = Math.max(60, window.innerHeight - h - 8);
      const nextX = Math.min(maxX, Math.max(8, e.clientX - dragOffsetRef.current.x));
      const nextY = Math.min(maxY, Math.max(60, e.clientY - dragOffsetRef.current.y));
      setPosition({ x: nextX, y: nextY });
    }
    function onPointerUp() {
      setIsDragging(false);
    }
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [isDragging]);

  function handleHeaderPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    // Ignore drags starting on buttons or links inside the header
    if ((e.target as HTMLElement).closest('button, a')) return;
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    dragOffsetRef.current = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
    setPosition({ x: rect.left, y: rect.top });
    setIsDragging(true);
  }

  useEffect(() => {
    if (audioRef.current) audioRef.current.muted = muted;
    if (videoRef.current) videoRef.current.muted = muted;
    if (isYouTubeMode) {
      sendYouTubeCommand(muted ? 'mute' : 'unMute');
    }
  }, [muted, isYouTubeMode]);

  if (!channel) return null;

  // Slim Live Radio Bar
  if (channel.kind === 'radio') {
    return (
      <div
        className="fixed bottom-3 left-3 right-3 z-40 flex min-h-[56px] items-center justify-between gap-3 rounded-lg border px-3 shadow-md md:bottom-4 md:left-4 md:right-auto md:w-[360px]"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--line-strong)',
        }}
      >
        <audio ref={audioRef} className="hidden" />
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              const a = audioRef.current;
              if (!a) return;
              if (a.paused) {
                a.play()
                  .then(() => {
                    setPaused(false);
                    setPlaybackState('live');
                  })
                  .catch(() => {});
              } else {
                a.pause();
                setPaused(true);
              }
            }}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
            aria-label={paused ? 'Resume radio' : 'Pause radio'}
          >
            {paused ? <Play className="h-4 w-4 fill-current" /> : <Pause className="h-4 w-4" />}
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{
                  backgroundColor:
                    playbackState === 'unavailable' ? 'var(--notice)' : 'var(--danger)',
                }}
              />
              <span className="truncate text-xs font-semibold">{channel.name}</span>
            </div>
            <div className="truncate text-xs" style={{ color: 'var(--text-muted)' }}>
              {playbackState === 'connecting'
                ? 'Connecting to live audio'
                : playbackState === 'unavailable'
                  ? errorText || 'Stream unavailable'
                  : paused
                    ? 'Paused'
                    : 'Live radio playing while you explore'}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="flex h-10 w-10 items-center justify-center rounded-lg transition-colors duration-150 hover:bg-[var(--surface-muted)]"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg transition-colors duration-150 hover:bg-[var(--surface-muted)]"
            aria-label="Close radio player"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  // Pure Newsflash Direct HLS / YouTube Live TV Player (Draggable & Resizable)
  const widthClass = minimized
    ? 'w-[calc(100vw-24px)] md:w-[320px]'
    : enlarged
      ? 'w-[calc(100vw-24px)] md:w-[620px] max-w-[92vw]'
      : 'w-[calc(100vw-24px)] md:w-[370px]';

  const defaultPosClass = position
    ? ''
    : minimized
      ? 'bottom-3 left-3 md:bottom-4 md:left-4'
      : 'top-16 left-3 md:top-auto md:bottom-4 md:left-4';

  return (
    <div
      ref={cardRef}
      className={`fixed z-40 overflow-hidden rounded-lg border shadow-md ${widthClass} ${defaultPosClass}`}
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--line-strong)',
        ...(position ? { left: `${position.x}px`, top: `${position.y}px` } : {}),
      }}
    >
      {/* Draggable Newsflash Broadcast Header */}
      <div
        onPointerDown={handleHeaderPointerDown}
        className={`flex select-none items-center justify-between gap-2 px-3 py-2 ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        style={{ backgroundColor: 'var(--surface)' }}
        title="Drag to move player"
      >
        <div className="flex min-w-0 items-center gap-2">
          <GripHorizontal
            className="h-3.5 w-3.5 shrink-0"
            style={{ color: 'var(--text-muted)' }}
          />
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{
              backgroundColor:
                playbackState === 'unavailable' ? 'var(--notice)' : 'var(--danger)',
            }}
          />
          <span className="truncate text-xs font-semibold">{channel.name}</span>
          {playbackState === 'connecting' && (
            <span className="shrink-0 text-xs" style={{ color: 'var(--text-muted)' }}>
              {streamIndex > 0 ? `Backup feed ${streamIndex + 1}` : 'Connecting'}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          {channel.websiteUrl && (
            <a
              href={channel.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-8 w-8 items-center justify-center rounded transition-colors duration-150 hover:bg-[var(--surface-muted)]"
              title="Open broadcaster live page"
              aria-label="Open broadcaster live page"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
          {!minimized && (
            <button
              type="button"
              onClick={() => {
                setEnlarged((prev) => {
                  const next = !prev;
                  // Keep enlarged card inside viewport if user previously dragged it near an edge
                  if (next && position && typeof window !== 'undefined') {
                    const nextW = Math.min(620, window.innerWidth * 0.92);
                    const nextH = nextW * (9 / 16) + 44;
                    setPosition({
                      x: Math.min(position.x, Math.max(8, window.innerWidth - nextW - 8)),
                      y: Math.min(position.y, Math.max(60, window.innerHeight - nextH - 8)),
                    });
                  }
                  return next;
                });
              }}
              className="hidden h-8 w-8 items-center justify-center rounded transition-colors duration-150 hover:bg-[var(--surface-muted)] md:flex"
              title={enlarged ? 'Compact player size' : 'Enlarge player'}
              aria-label={enlarged ? 'Compact player size' : 'Enlarge player'}
            >
              {enlarged ? <Shrink className="h-3.5 w-3.5" /> : <Expand className="h-3.5 w-3.5" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => setMinimized((m) => !m)}
            className="flex h-8 w-8 items-center justify-center rounded transition-colors duration-150 hover:bg-[var(--surface-muted)]"
            aria-label={minimized ? 'Expand video player' : 'Minimize video player'}
          >
            {minimized ? <Maximize2 className="h-3.5 w-3.5" /> : <Minimize2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded transition-colors duration-150 hover:bg-[var(--surface-muted)]"
            aria-label="Close live TV player"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Native HLS or YouTube Live Fallback Video Stage */}
      {!minimized && (
        <div ref={videoStageRef} className="relative aspect-video w-full bg-slate-950">
          {/* Transparent shield during drag so iframes never steal pointermove */}
          {isDragging && <div className="absolute inset-0 z-20" />}
          {isYouTubeMode ? (
            <iframe
              ref={ytIframeRef}
              src={buildYouTubeEmbedUrl({ ...channel, youtubeChannelId }, resolvedVideoId)}
              title={channel.name}
              onLoad={() => {
                setPlaybackState('live');
                ytIframeRef.current?.contentWindow?.postMessage(
                  JSON.stringify({ event: 'listening' }),
                  '*'
                );
              }}
              className="h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <video
              ref={videoRef}
              playsInline
              className="h-full w-full object-contain"
            />
          )}

          {/* Unified Minimal Broadcast Controls Bar (HLS + YouTube Live) */}
          {playbackState !== 'unavailable' && (
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-slate-950/85 px-2.5 py-1.5 text-white">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    if (isYouTubeMode) {
                      if (paused) {
                        sendYouTubeCommand('playVideo');
                        setPaused(false);
                      } else {
                        sendYouTubeCommand('pauseVideo');
                        setPaused(true);
                      }
                      return;
                    }
                    const v = videoRef.current;
                    if (!v) return;
                    if (v.paused) {
                      v.play()
                        .then(() => {
                          setPaused(false);
                          setPlaybackState('live');
                        })
                        .catch(() => {
                          setPlaybackState('unavailable');
                          setErrorText('This stream could not be played in the browser.');
                        });
                    } else {
                      v.pause();
                      setPaused(true);
                    }
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded hover:bg-white/15"
                  aria-label={paused ? 'Play broadcast' : 'Pause broadcast'}
                >
                  {paused ? <Play className="h-3.5 w-3.5 fill-current" /> : <Pause className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className="flex h-8 w-8 items-center justify-center rounded hover:bg-white/15"
                  aria-label={muted ? 'Unmute broadcast' : 'Mute broadcast'}
                >
                  {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                </button>
                <span className="ml-1 text-xs font-medium text-slate-200">
                  {playbackState === 'connecting'
                    ? 'Connecting'
                    : paused
                      ? 'Paused'
                      : isYouTubeMode
                        ? 'Live broadcast'
                        : 'Live HLS'}
                </span>
              </div>

              <div className="flex items-center gap-1">
                {!isYouTubeMode && (
                  <button
                    type="button"
                    onClick={() => {
                      const v = videoRef.current;
                      if (v && document.pictureInPictureEnabled) {
                        if (document.pictureInPictureElement) {
                          document.exitPictureInPicture().catch(() => {});
                        } else {
                          v.requestPictureInPicture().catch(() => {});
                        }
                      }
                    }}
                    className="flex h-8 w-8 items-center justify-center rounded hover:bg-white/15"
                    title="Picture-in-Picture"
                    aria-label="Toggle Picture-in-Picture"
                  >
                    <PictureInPicture2 className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const target = isYouTubeMode ? videoStageRef.current : videoRef.current;
                    if (target?.requestFullscreen) target.requestFullscreen().catch(() => {});
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded hover:bg-white/15"
                  title="Fullscreen"
                  aria-label="Enter fullscreen"
                >
                  <Maximize className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Honest Stream Offline Overlay */}
          {playbackState === 'unavailable' && errorText && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/92 p-4 text-center text-white">
              <AlertCircle className="h-5 w-5 text-sky-400" />
              <p className="mt-2 max-w-xs text-xs leading-relaxed text-slate-200">{errorText}</p>
              <div className="mt-3 flex items-center gap-2">
                {channel.websiteUrl && (
                  <a
                    href={channel.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
                  >
                    <span>Watch on {channel.shortName}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setStreamIndex(0);
                    setUsingYouTubeFallback(false);
                    setPlaybackState('connecting');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>Retry</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
