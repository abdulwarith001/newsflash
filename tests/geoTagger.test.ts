import { describe, it, expect } from 'vitest';
import { tagArticleGeography } from '@/lib/geography/geoTagger';

describe('tagArticleGeography', () => {
  it('assigns exact confidence for headline locative cue + LGA', () => {
    const res = tagArticleGeography(
      'INEC deploys extra BVAS machines in Ikeja, Lagos State',
      'Voters queued early across Ikeja local government area.'
    );
    expect(res.primaryStateSlug).toBe('lagos');
    expect(res.primaryLgaSlug).toBe('ikeja');
    expect(res.geoConfidence).toBe('exact');
    expect(res.isElectionRelated).toBe(true);
  });

  it('rejects surname false positives preceded by personal titles', () => {
    const res = tagArticleGeography(
      'Gov. Obi and Mr. Ojo meet national party delegates ahead of convention',
      'Senior party leaders discussed policy reforms.'
    );
    expect(res.primaryStateSlug).toBeUndefined();
    expect(res.primaryLgaSlug).toBeUndefined();
  });

  it('does not confuse Niger Republic or Niger Delta with Niger State', () => {
    const res = tagArticleGeography(
      'ECOWAS reviews border trade with Niger Republic and Niger Delta ports',
      'Regional talks continue across West Africa.'
    );
    expect(res.locations.some((l) => l.stateSlug === 'niger')).toBe(false);
  });

  it('preserves multiple states when an article covers more than one state', () => {
    const res = tagArticleGeography(
      'Heavy turnout reported in Kano and Kaduna as collation starts',
      'Observers monitored polling units in both states.'
    );
    const slugs = res.locations.map((l) => l.stateSlug);
    expect(slugs).toContain('kano');
    expect(slugs).toContain('kaduna');
    expect(res.locations.length).toBeGreaterThanOrEqual(2);
  });

  it('classifies nationwide stories without a specific state as national', () => {
    const res = tagArticleGeography(
      'INEC announces updated accreditation guidelines nationwide across Nigeria',
      'The commission briefed accredited observers.'
    );
    expect(res.locations).toHaveLength(0);
    expect(res.geoConfidence).toBe('national');
    expect(res.isElectionRelated).toBe(true);
  });
});
