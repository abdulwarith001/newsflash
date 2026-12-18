import type { LiveChannelConfig, MediaProviderType } from '@/packs/types';

export type PlaybackState = 'idle' | 'connecting' | 'live' | 'unavailable';

export interface ActiveMediaSession {
  channel: LiveChannelConfig;
  state: PlaybackState;
  muted: boolean;
  minimized: boolean;
  errorMessage?: string;
}

export function getProviderLabel(provider: MediaProviderType): string {
  switch (provider) {
    case 'youtube_live':
      return 'YouTube Live';
    case 'hls':
      return 'Direct HLS';
    case 'audio_stream':
      return 'Live Audio';
  }
}

export function buildYouTubeEmbedUrl(
  channel: LiveChannelConfig,
  resolvedVideoId?: string
): string {
  const baseParams: Record<string, string> = {
    autoplay: '1',
    controls: '0',
    iv_load_policy: '3',
    rel: '0',
    playsinline: '1',
    enablejsapi: '1',
    fs: '0',
  };
  if (typeof window !== 'undefined' && window.location?.origin) {
    baseParams.origin = window.location.origin;
  }

  if (resolvedVideoId) {
    const params = new URLSearchParams(baseParams);
    return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(
      resolvedVideoId
    )}?${params.toString()}`;
  }

  if (channel.youtubeChannelId) {
    const params = new URLSearchParams({
      channel: channel.youtubeChannelId,
      ...baseParams,
    });
    return `https://www.youtube-nocookie.com/embed/live_stream?${params.toString()}`;
  }
  return channel.streamUrl;
}
