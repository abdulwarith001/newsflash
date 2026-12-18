import { describe, it, expect } from 'vitest';
import { buildSituationIncidents } from '@/lib/provenance/incidentClassifier';
import type { NewsItem } from '@/lib/provenance/types';

function makeItem(overrides: Partial<NewsItem>): NewsItem {
  return {
    id: 'test-1',
    title: 'Sample headline',
    excerpt: 'Sample excerpt',
    url: 'https://example.com/story',
    publishedAt: new Date().toISOString(),
    sourceId: 'premium-times',
    sourceName: 'Premium Times',
    sourceShortName: 'Premium Times',
    sourceCategory: 'newsroom',
    sourceFaviconUrl: 'https://example.com/favicon.ico',
    mediaKind: 'article',
    locations: [
      { stateSlug: 'rivers', stateName: 'Rivers', confidence: 'exact', matchedTerm: 'Port Harcourt' },
    ],
    primaryStateSlug: 'rivers',
    geoConfidence: 'exact',
    isElectionRelated: true,
    ...overrides,
  };
}

describe('buildSituationIncidents', () => {
  it('labels a single-source security report as reported (not verified)', () => {
    const incidents = buildSituationIncidents([
      makeItem({
        title: 'Ballot snatching reported at Port Harcourt polling unit',
        excerpt: 'Security personnel intervened after thugs disrupted voting.',
      }),
    ]);
    expect(incidents).toHaveLength(1);
    expect(incidents[0].category).toBe('security');
    expect(incidents[0].severity).toBe('high');
    expect(incidents[0].verificationStatus).toBe('reported');
  });

  it('elevates to corroborated when 2+ independent newsrooms report same state & category', () => {
    const now = new Date().toISOString();
    const incidents = buildSituationIncidents([
      makeItem({
        id: 'a1',
        sourceId: 'premium-times',
        sourceShortName: 'Premium Times',
        title: 'BVAS malfunction delays accreditation in Port Harcourt',
        excerpt: 'Voters waited for replacement devices.',
        publishedAt: now,
      }),
      makeItem({
        id: 'a2',
        sourceId: 'channels-tv',
        sourceShortName: 'Channels TV',
        title: 'Polling unit delays reported in Rivers over BVAS glitch',
        excerpt: 'INEC technicians deployed to resolve delays.',
        publishedAt: now,
      }),
    ]);
    expect(incidents).toHaveLength(1);
    expect(incidents[0].category).toBe('logistics');
    expect(incidents[0].verificationStatus).toBe('corroborated');
    expect(incidents[0].sources).toHaveLength(2);
  });

  it('excludes passing mentioned-only geo confidence from localized incident feeds', () => {
    const incidents = buildSituationIncidents([
      makeItem({
        geoConfidence: 'mentioned',
        title: 'Analyst recalls past violence in passing while reviewing budget',
      }),
    ]);
    expect(incidents).toHaveLength(0);
  });

  it('marks denied/debunked reports as disputed', () => {
    const incidents = buildSituationIncidents([
      makeItem({
        title: 'Police command denies viral shooting claim in Port Harcourt',
        excerpt: 'Spokesperson refutes social media report of violence.',
      }),
    ]);
    expect(incidents).toHaveLength(1);
    expect(incidents[0].verificationStatus).toBe('disputed');
  });
});
