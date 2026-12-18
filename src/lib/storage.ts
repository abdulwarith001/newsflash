export interface SavedRegion {
  stateSlug: string;
  stateName: string;
  lgaSlug?: string;
  lgaName?: string;
}

const SAVED_KEY = 'newsflash.savedRegions.v1';
const THEME_KEY = 'newsflash.theme.v1';

export function loadSavedRegions(): SavedRegion[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SAVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r): r is SavedRegion =>
        r && typeof r.stateSlug === 'string' && typeof r.stateName === 'string'
    );
  } catch {
    return [];
  }
}

export function saveSavedRegions(regions: SavedRegion[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SAVED_KEY, JSON.stringify(regions.slice(0, 8)));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadStoredTheme(): 'light' | 'dark' | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = window.localStorage.getItem(THEME_KEY);
    return val === 'dark' || val === 'light' ? val : null;
  } catch {
    return null;
  }
}

export function saveStoredTheme(theme: 'light' | 'dark'): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage quota errors
  }
}
