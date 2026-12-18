import type {
  IncidentCategory,
  IncidentItem,
  IncidentSeverity,
  IncidentVerificationStatus,
  NewsItem,
} from '@/lib/provenance/types';

const SECURITY_REGEX =
  /\b(?:violence|clash|clashes|thugs|thuggery|gunmen|shooting|attack|attacked|ballot snatching|snatched ballot|arson|disruption|intimidation|harassment|kidnap|kidnapped|bandits|killed|injured|tear gas|curfew|riot|protest|unrest|security alert|police arrest|bomb|explosion)\b/i;

const LOGISTICS_REGEX =
  /\b(?:bvas|irev|late arrival|delayed|delay|materials|polling unit|accreditation|malfunction|glitch|server|network failure|shortage|queue|queues|missing result|result sheet|card reader|logistics|postponed|rescheduled|turnout)\b/i;

const OFFICIAL_REGEX =
  /\b(?:inec\b|independent national electoral commission|inspector general|igp\b|police command|nscdc|dss\b|yiaga|cdd\b|tmng|situation room|observer|observers|electoral commission|returning officer|collation centre|collation center|official statement|declares|announces|directives?)\b/i;

const DISPUTED_REGEX =
  /\b(?:denies|denied|refutes|refuted|debunks|debunked|false claim|fake news|disputes|disputed|rejects|rejected|counter-claim)\b/i;

const HIGH_SEVERITY_REGEX =
  /\b(?:killed|dead|death|gunmen|shooting|arson|ballot snatching|violence|bomb|explosion|curfew|riot|attacked)\b/i;

export function classifyNewsItemToIncident(item: NewsItem): {
  category: IncidentCategory;
  severity: IncidentSeverity;
  initialStatus: IncidentVerificationStatus;
} | null {
  const text = `${item.title} ${item.excerpt}`;

  let category: IncidentCategory | null = null;
  if (SECURITY_REGEX.test(text)) {
    category = 'security';
  } else if (LOGISTICS_REGEX.test(text)) {
    category = 'logistics';
  } else if (OFFICIAL_REGEX.test(text) && item.isElectionRelated) {
    category = 'official';
  }

  if (!category) return null;

  let severity: IncidentSeverity = 'low';
  if (category === 'security' && HIGH_SEVERITY_REGEX.test(text)) {
    severity = 'high';
  } else if (category === 'security' || category === 'logistics') {
    severity = 'medium';
  }

  let initialStatus: IncidentVerificationStatus = 'reported';
  if (DISPUTED_REGEX.test(text)) {
    initialStatus = 'disputed';
  } else if (item.sourceCategory === 'official' || (category === 'official' && /\binec\b/i.test(item.title))) {
    initialStatus = 'official';
  }

  return { category, severity, initialStatus };
}

function verificationNoteFor(
  status: IncidentVerificationStatus,
  sourceCount: number,
  primarySource: string
): string {
  switch (status) {
    case 'official':
      return `Official agency/commission notice reported via ${primarySource}.`;
    case 'corroborated':
      return `Corroborated across ${sourceCount} independent newsrooms.`;
    case 'disputed':
      return `Disputed or denied account reported by ${primarySource}; verify directly with publisher.`;
    case 'reported':
    default:
      return `Single-source newsroom report by ${primarySource} — not independently verified by Newsflash.`;
  }
}

/**
 * Extracts Situation / Incident items from aggregated NewsItems.
 * - Localized incidents require `exact` or `strong` geo-confidence (prevents passing-mention pollution).
 * - Elevates status to `corroborated` when 2+ independent sources report the same state + category within 12 hours.
 */
export function buildSituationIncidents(items: NewsItem[]): IncidentItem[] {
  const candidates: Array<{
    item: NewsItem;
    category: IncidentCategory;
    severity: IncidentSeverity;
    initialStatus: IncidentVerificationStatus;
  }> = [];

  for (const item of items) {
    // Only allow exact, strong, or national-official items into Situation monitoring
    const isLocalizedHighConfidence =
      item.geoConfidence === 'exact' || item.geoConfidence === 'strong';
    const isNationalOfficial = item.geoConfidence === 'national';
    if (!isLocalizedHighConfidence && !isNationalOfficial) continue;

    const classified = classifyNewsItemToIncident(item);
    if (!classified) continue;

    // National items only enter Situation if they are official or election-related
    if (isNationalOfficial && !item.isElectionRelated && classified.category !== 'official') {
      continue;
    }

    candidates.push({ item, ...classified });
  }

  // Group by (stateSlug || 'national') + category within a 12-hour bucket to detect cross-source corroboration
  const groups = new Map<string, typeof candidates>();
  for (const cand of candidates) {
    const stateKey = cand.item.primaryStateSlug || 'national';
    const ts = new Date(cand.item.publishedAt).getTime();
    const bucket = Number.isFinite(ts) ? Math.floor(ts / (12 * 60 * 60 * 1000)) : 0;
    const key = `${stateKey}::${cand.category}::${bucket}`;
    const list = groups.get(key) || [];
    list.push(cand);
    groups.set(key, list);
  }

  const incidents: IncidentItem[] = [];

  for (const list of groups.values()) {
    // Sort newest first
    list.sort(
      (a, b) => new Date(b.item.publishedAt).getTime() - new Date(a.item.publishedAt).getTime()
    );

    const uniqueSourceIds = new Set(list.map((c) => c.item.sourceId));
    const lead = list[0];

    let verificationStatus = lead.initialStatus;
    if (verificationStatus === 'reported' && uniqueSourceIds.size >= 2) {
      verificationStatus = 'corroborated';
    }

    const sources = list.slice(0, 4).map((c) => ({
      sourceId: c.item.sourceId,
      sourceName: c.item.sourceShortName,
      title: c.item.title,
      url: c.item.url,
      publishedAt: c.item.publishedAt,
    }));

    incidents.push({
      id: `inc-${lead.item.id}`,
      title: lead.item.title,
      summary: lead.item.excerpt,
      category: lead.category,
      severity: list.some((c) => c.severity === 'high')
        ? 'high'
        : lead.severity,
      verificationStatus,
      verificationNote: verificationNoteFor(
        verificationStatus,
        uniqueSourceIds.size,
        lead.item.sourceShortName
      ),
      publishedAt: list[list.length - 1].item.publishedAt,
      updatedAt: lead.item.publishedAt,
      locations: lead.item.locations,
      primaryStateSlug: lead.item.primaryStateSlug,
      primaryLgaSlug: lead.item.primaryLgaSlug,
      geoConfidence: lead.item.geoConfidence,
      sources,
    });
  }

  incidents.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  return incidents;
}
