export type GeoConfidence = 'exact' | 'strong' | 'mentioned' | 'national' | 'unknown';

export interface RegionLocationRef {
  stateSlug: string;
  stateName: string;
  lgaSlug?: string;
  lgaName?: string;
  confidence: GeoConfidence;
  matchedTerm?: string;
}

export interface StateMeta {
  slug: string;
  name: string;
  capital: string;
  zone: string;
  code: string;
  centroid: [number, number]; // [lng, lat]
  aliases: string[];
  cities: string[];
}

export interface LgaIndexEntry {
  slug: string;
  name: string;
  stateSlug: string;
  stateName: string;
  centroid: [number, number]; // [lng, lat]
}

export interface NewsSourceConfig {
  id: string;
  name: string;
  shortName: string;
  url: string;
  feedUrl: string;
  type: 'rss' | 'youtube_atom';
  category: 'newsroom' | 'observer' | 'official';
  language: 'en';
  faviconUrl: string;
}

export type MediaProviderType = 'youtube_live' | 'hls' | 'audio_stream';

export interface LiveChannelConfig {
  id: string;
  name: string;
  shortName: string;
  kind: 'tv' | 'radio';
  provider: MediaProviderType;
  streamUrl: string;
  fallbackUrls?: string[];
  youtubeChannelId?: string;
  websiteUrl: string;
  stateSlug?: string; // undefined = National
  city?: string;
  language: 'en';
  description: string;
}

export interface CountryPackConfig {
  id: string;
  name: string;
  iso2: string;
  timezone: string;
  timezoneLabel: string;
  defaultCenter: [number, number]; // [lng, lat]
  bounds: [[number, number], [number, number]]; // [[minLng, minLat], [maxLng, maxLat]]
  electionContext: {
    title: string;
    authorityName: string;
    authorityAcronym: string;
    officialPortalUrl: string;
  };
  states: StateMeta[];
}
