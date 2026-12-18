import { NIGERIA_STATES, NIGERIA_STATES_BY_SLUG } from '@/packs/nigeria/config';
import lgaIndexRaw from '@/packs/nigeria/lgaIndex.json';
import type { GeoConfidence, LgaIndexEntry, RegionLocationRef } from '@/packs/types';

const LGA_INDEX = lgaIndexRaw as LgaIndexEntry[];

// Terms that commonly collide with Nigerian surnames, generic English words, or titles
// and therefore MUST NOT trigger a location match unless accompanied by a geographic cue
// (e.g., "LGA", "Local Government", "Council", "State", "in <name>") or parent state mention.
const AMBIGUOUS_LGA_NAMES = new Set([
  'obi',
  'ojo',
  'aba',
  'edo',
  'kano',
  'niger',
  'cross',
  'rivers',
  'delta',
  'plateau',
  'bello',
  'toto',
  'logo',
  'apa',
  'ogo',
  'ogo-oluwa',
  'ido',
  'ifo',
  'owo',
  'ede',
  'iwo',
  'ila',
  'ire',
  'ori',
  'oro',
  'asa',
  'koko',
  'kanke',
  'kaita',
  'kazaure',
  'kura',
  'madobi',
  'bichi',
  'daura',
  'gaya',
  'rano',
  'sumaila',
  'warawa',
  'wudil',
  'agege',
  'apapa',
  'epe',
  'ikeja',
  'mushin',
  'oshodi',
  'shomolu',
  'surulere',
  'mainland',
  'island',
  'north',
  'south',
  'east',
  'west',
  'central',
  'municipal',
  'council',
  'metropolitan',
]);

// Titles that immediately precede personal names (used to reject surname false positives like "Gov. Obi" or "Mr. Ojo")
const PERSON_TITLE_BEFORE_REGEX =
  /\b(?:mr|mrs|ms|dr|prof|chief|sen|senator|gov|governor|hon|rep|alhaji|hajiya|pastor|imam|bishop|justice|gen|general|col|maj|capt|comrade|barrister|barr|engr|architect|prince|princess|oba|emir|igwe|eze|president|minister|commissioner)\.?\s+$/i;

// Locative cues right before a place name ("in Ikeja", "at Alimosho", "across Lagos", "from Kano")
const LOCATIVE_BEFORE_REGEX =
  /\b(?:in|at|across|from|within|around|near|outside|throughout)\s+$/i;

// Dateline / headline prefix ("LAGOS —", "ABUJA:", "Kano -")
const DATELINE_AFTER_REGEX = /^\s*(?:—|–|-|:|\(LGA\)|LGA\b|Local Government\b|State\b|Council\b|metropolis\b|axis\b)/i;

const NATIONAL_CUES_REGEX =
  /\b(?:nigeria|nigerian|nigerians|federal government|fg\b|national assembly|nass\b|inec\b|presidency|aso rock|nationwide|across the country|36 states|federal republic)\b/i;

const ELECTION_KEYWORDS_REGEX =
  /\b(?:election|elections|inec|bvas|irev|ballot|polling unit|polling units|voter|voters|pvc|collation|gubernatorial|presidential|senatorial|house of reps|campaign|governorship|apc|pdp|lp|nnpp|adc|sdp|tribunal|electoral|vote|votes|voting|turnout|accreditation|returning officer)\b/i;

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

interface CompiledTerm {
  term: string;
  regex: RegExp;
  stateSlug: string;
  stateName: string;
  lgaSlug?: string;
  lgaName?: string;
  isAmbiguous: boolean;
  isStateOrCapital: boolean;
}

const COMPILED_STATE_TERMS: CompiledTerm[] = [];
const COMPILED_LGA_TERMS: CompiledTerm[] = [];

// Compile State + Alias + Major City matchers
for (const state of NIGERIA_STATES) {
  const candidates = new Set<string>([state.name, state.capital, ...state.aliases, ...state.cities]);
  for (const term of candidates) {
    const clean = term.trim();
    if (clean.length < 3) continue;
    const lower = clean.toLowerCase();
    // "Niger" without "State" collides with "Niger Republic" or "Niger Delta" — handled carefully
    const isAmbiguous =
      lower === 'niger' ||
      lower === 'rivers' ||
      lower === 'delta' ||
      lower === 'plateau' ||
      lower === 'imo' ||
      lower === 'aba' ||
      lower === 'ife';
    COMPILED_STATE_TERMS.push({
      term: clean,
      regex: new RegExp(`\\b${escapeRegex(clean)}\\b`, 'i'),
      stateSlug: state.slug,
      stateName: state.name,
      isAmbiguous,
      isStateOrCapital: lower === state.name.toLowerCase() || lower === state.capital.toLowerCase(),
    });
  }
}

// Compile 774 LGA matchers (skip very short or overly generic 1-word names unless paired with parent state)
for (const lga of LGA_INDEX) {
  const clean = lga.name.trim();
  if (clean.length < 4) continue;
  const lower = clean.toLowerCase();
  // Skip LGAs that are identical to a state name (already handled at state level)
  if (NIGERIA_STATES_BY_SLUG[lga.slug]) continue;
  COMPILED_LGA_TERMS.push({
    term: clean,
    regex: new RegExp(`\\b${escapeRegex(clean)}\\b`, 'i'),
    stateSlug: lga.stateSlug,
    stateName: lga.stateName,
    lgaSlug: lga.slug,
    lgaName: lga.name,
    isAmbiguous: AMBIGUOUS_LGA_NAMES.has(lower) || clean.split(/\s+/).length === 1 && clean.length <= 5,
    isStateOrCapital: false,
  });
}

function inspectMatchContext(text: string, regex: RegExp): {
  matched: boolean;
  isPersonCollision: boolean;
  hasLocativeCue: boolean;
  hasDatelineOrGeoSuffix: boolean;
  index: number;
} {
  const m = regex.exec(text);
  if (!m || m.index === undefined) {
    return {
      matched: false,
      isPersonCollision: false,
      hasLocativeCue: false,
      hasDatelineOrGeoSuffix: false,
      index: -1,
    };
  }

  const before = text.slice(Math.max(0, m.index - 24), m.index);
  const after = text.slice(m.index + m[0].length, m.index + m[0].length + 28);

  // Guard against "Niger Republic", "Niger Delta", "River Niger" for Niger State
  if (/^niger$/i.test(m[0]) && /^\s+(?:republic|delta|river|basin)\b/i.test(after)) {
    return {
      matched: false,
      isPersonCollision: false,
      hasLocativeCue: false,
      hasDatelineOrGeoSuffix: false,
      index: -1,
    };
  }
  if (/^niger$/i.test(m[0]) && /\briver\s+$/i.test(before)) {
    return {
      matched: false,
      isPersonCollision: false,
      hasLocativeCue: false,
      hasDatelineOrGeoSuffix: false,
      index: -1,
    };
  }

  const isPersonCollision = PERSON_TITLE_BEFORE_REGEX.test(before);
  const hasLocativeCue = LOCATIVE_BEFORE_REGEX.test(before);
  const hasDatelineOrGeoSuffix = DATELINE_AFTER_REGEX.test(after);

  return {
    matched: true,
    isPersonCollision,
    hasLocativeCue,
    hasDatelineOrGeoSuffix,
    index: m.index,
  };
}

export interface GeoTagResult {
  locations: RegionLocationRef[];
  primaryStateSlug?: string;
  primaryLgaSlug?: string;
  geoConfidence: GeoConfidence;
  isElectionRelated: boolean;
}

const CONFIDENCE_RANK: Record<GeoConfidence, number> = {
  exact: 4,
  strong: 3,
  mentioned: 2,
  national: 1,
  unknown: 0,
};

export function tagArticleGeography(title: string, excerpt = ''): GeoTagResult {
  const cleanTitle = title.trim();
  const cleanExcerpt = excerpt.trim();
  const combined = `${cleanTitle} ${cleanExcerpt}`;
  const isElectionRelated = ELECTION_KEYWORDS_REGEX.test(combined);

  const stateMatches = new Map<string, RegionLocationRef>();

  // 1. Scan States, Capitals & Major Cities
  for (const entry of COMPILED_STATE_TERMS) {
    const titleHit = inspectMatchContext(cleanTitle, entry.regex);
    const bodyHit = titleHit.matched ? null : inspectMatchContext(cleanExcerpt, entry.regex);

    if (titleHit.matched && !titleHit.isPersonCollision) {
      let confidence: GeoConfidence = 'strong';
      if (titleHit.hasLocativeCue || titleHit.hasDatelineOrGeoSuffix || !entry.isAmbiguous) {
        confidence =
          titleHit.hasLocativeCue || titleHit.hasDatelineOrGeoSuffix ? 'exact' : 'strong';
      } else {
        confidence = 'mentioned';
      }

      const prev = stateMatches.get(entry.stateSlug);
      if (!prev || CONFIDENCE_RANK[confidence] > CONFIDENCE_RANK[prev.confidence]) {
        stateMatches.set(entry.stateSlug, {
          stateSlug: entry.stateSlug,
          stateName: entry.stateName,
          confidence,
          matchedTerm: entry.term,
        });
      }
    } else if (bodyHit?.matched && !bodyHit.isPersonCollision) {
      // Ambiguous words in body require an explicit locative or geographic suffix
      if (entry.isAmbiguous && !bodyHit.hasLocativeCue && !bodyHit.hasDatelineOrGeoSuffix) {
        continue;
      }
      const confidence: GeoConfidence =
        bodyHit.hasLocativeCue || bodyHit.hasDatelineOrGeoSuffix ? 'strong' : 'mentioned';
      const prev = stateMatches.get(entry.stateSlug);
      if (!prev || CONFIDENCE_RANK[confidence] > CONFIDENCE_RANK[prev.confidence]) {
        stateMatches.set(entry.stateSlug, {
          stateSlug: entry.stateSlug,
          stateName: entry.stateName,
          confidence,
          matchedTerm: entry.term,
        });
      }
    }
  }

  // 2. Scan 774 LGAs (higher precision: ambiguous LGAs require locative cue, "LGA" suffix, or parent state already matched)
  const lgaMatches: RegionLocationRef[] = [];
  const seenLgas = new Set<string>();

  for (const entry of COMPILED_LGA_TERMS) {
    const titleHit = inspectMatchContext(cleanTitle, entry.regex);
    const bodyHit = titleHit.matched ? null : inspectMatchContext(cleanExcerpt, entry.regex);
    const hit = titleHit.matched ? titleHit : bodyHit;
    if (!hit?.matched || hit.isPersonCollision) continue;

    const parentAlreadyMatched = stateMatches.has(entry.stateSlug);

    if (entry.isAmbiguous && !hit.hasDatelineOrGeoSuffix && !(hit.hasLocativeCue && parentAlreadyMatched)) {
      continue;
    }

    const key = `${entry.stateSlug}:${entry.lgaSlug}`;
    if (seenLgas.has(key)) continue;
    seenLgas.add(key);

    let confidence: GeoConfidence;
    if (titleHit.matched && (titleHit.hasLocativeCue || titleHit.hasDatelineOrGeoSuffix || parentAlreadyMatched)) {
      confidence = 'exact';
    } else if (titleHit.matched || (bodyHit?.hasLocativeCue && parentAlreadyMatched) || hit.hasDatelineOrGeoSuffix) {
      confidence = 'strong';
    } else {
      confidence = 'mentioned';
    }

    lgaMatches.push({
      stateSlug: entry.stateSlug,
      stateName: entry.stateName,
      lgaSlug: entry.lgaSlug,
      lgaName: entry.lgaName,
      confidence,
      matchedTerm: entry.term,
    });

    // Also ensure parent state is represented with at least the same confidence
    const prevState = stateMatches.get(entry.stateSlug);
    if (!prevState || CONFIDENCE_RANK[confidence] > CONFIDENCE_RANK[prevState.confidence]) {
      stateMatches.set(entry.stateSlug, {
        stateSlug: entry.stateSlug,
        stateName: entry.stateName,
        lgaSlug: entry.lgaSlug,
        lgaName: entry.lgaName,
        confidence,
        matchedTerm: entry.term,
      });
    } else if (!prevState.lgaSlug) {
      prevState.lgaSlug = entry.lgaSlug;
      prevState.lgaName = entry.lgaName;
    }
  }

  // Combine & sort locations by confidence descending (exact > strong > mentioned)
  const combinedLocations = Array.from(stateMatches.values()).sort(
    (a, b) => CONFIDENCE_RANK[b.confidence] - CONFIDENCE_RANK[a.confidence]
  );

  // Include extra LGAs if multiple LGAs in the same state were matched
  for (const lm of lgaMatches) {
    if (
      !combinedLocations.some(
        (loc) => loc.stateSlug === lm.stateSlug && loc.lgaSlug === lm.lgaSlug
      )
    ) {
      combinedLocations.push(lm);
    }
  }

  if (combinedLocations.length === 0) {
    const isNational = NATIONAL_CUES_REGEX.test(combined);
    return {
      locations: [],
      geoConfidence: isNational ? 'national' : 'unknown',
      isElectionRelated,
    };
  }

  const primary = combinedLocations[0];
  return {
    locations: combinedLocations.slice(0, 5),
    primaryStateSlug: primary.stateSlug,
    primaryLgaSlug: primary.lgaSlug,
    geoConfidence: primary.confidence,
    isElectionRelated,
  };
}
