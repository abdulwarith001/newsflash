import type { GeoConfidence, RegionLocationRef } from '@/packs/types';

export type MediaKind = 'article' | 'video' | 'audio';

export type IncidentCategory = 'security' | 'logistics' | 'official';

export type IncidentSeverity = 'high' | 'medium' | 'low';

export type IncidentVerificationStatus =
  | 'reported'
  | 'corroborated'
  | 'official'
  | 'disputed';

export interface SourceHealthEntry {
  sourceId: string;
  sourceName: string;
  status: 'ok' | 'degraded' | 'failed';
  itemCount: number;
  latencyMs: number;
  lastUpdatedAt: string;
  error?: string;
}

export interface FeedFreshnessMeta {
  generatedAt: string;
  isStale: boolean;
  activeSources: number;
  totalSources: number;
  sources: SourceHealthEntry[];
}

export interface NewsItem {
  id: string;
  title: string;
  excerpt: string;
  url: string;
  publishedAt: string;
  sourceId: string;
  sourceName: string;
  sourceShortName: string;
  sourceCategory: 'newsroom' | 'observer' | 'official';
  sourceFaviconUrl: string;
  mediaKind: MediaKind;
  videoId?: string;
  thumbnailUrl?: string;
  locations: RegionLocationRef[];
  primaryStateSlug?: string;
  primaryLgaSlug?: string;
  geoConfidence: GeoConfidence;
  isElectionRelated: boolean;
  isBreaking?: boolean;
  corroboratedBy?: Array<{ sourceName: string; url: string }>;
  bodyParagraphs?: string[];
}

export interface IncidentSourceRef {
  sourceId: string;
  sourceName: string;
  title: string;
  url: string;
  publishedAt: string;
}

export interface IncidentItem {
  id: string;
  title: string;
  summary: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  verificationStatus: IncidentVerificationStatus;
  verificationNote: string;
  publishedAt: string;
  updatedAt: string;
  locations: RegionLocationRef[];
  primaryStateSlug?: string;
  primaryLgaSlug?: string;
  geoConfidence: GeoConfidence;
  sources: IncidentSourceRef[];
}

export interface PartyTally {
  partyCode: string;
  partyName: string;
  candidateName?: string;
  votes: number;
  percentage: number;
  colorHex?: string;
}

export interface ResultRevision {
  revisedAt: string;
  reason: string;
  source: string;
  previousTotalVotes?: number;
  newTotalVotes?: number;
}

export interface RegionResultRecord {
  scope: 'national' | 'state' | 'lga';
  stateSlug?: string;
  lgaSlug?: string;
  regionName: string;
  collationLevel: 'polling_unit' | 'ward' | 'lga' | 'state' | 'national';
  verificationStatus: 'official' | 'provisional' | 'disputed';
  sourceName: string;
  sourceUrl?: string;
  publishedAt: string;
  updatedAt: string;
  totalValidVotes: number;
  rejectedVotes?: number;
  reportingUnits?: number;
  totalUnits?: number;
  tallies: PartyTally[];
  revisions: ResultRevision[];
}

export interface ResultsApiResponse {
  status: 'awaiting_collation' | 'live' | 'error';
  authorityName: string;
  authorityAcronym: string;
  officialPortalUrl: string;
  message: string;
  lastCheckedAt: string;
  sourceName?: string;
  records: RegionResultRecord[];
}
