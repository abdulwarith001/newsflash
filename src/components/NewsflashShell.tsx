'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import { TopBar } from '@/components/TopBar';
import { MapStage } from '@/components/map/MapStage';
import type { GeoFeature, MapLayerMode } from '@/components/map/NigeriaMap2D';
import { EditorialPanel } from '@/components/panel/EditorialPanel';
import { RegionHeader } from '@/components/panel/RegionHeader';
import { LiveBroadcastStrip } from '@/components/panel/LiveBroadcastStrip';
import { UnifiedBriefing } from '@/components/panel/UnifiedBriefing';
import { ArticlePreviewDrawer } from '@/components/panel/ArticlePreviewDrawer';
import { AdaptiveMiniPlayer } from '@/components/player/AdaptiveMiniPlayer';
import { NIGERIA_STATES_BY_SLUG } from '@/packs/nigeria/config';
import lgaIndexRaw from '@/packs/nigeria/lgaIndex.json';
import type { LgaIndexEntry, LiveChannelConfig } from '@/packs/types';
import type { ExtendedLiveChannel } from '@/lib/iptv';
import type {
  FeedFreshnessMeta,
  IncidentItem,
  NewsItem,
  ResultsApiResponse,
} from '@/lib/provenance/types';
import {
  loadSavedRegions,
  loadStoredTheme,
  saveSavedRegions,
  saveStoredTheme,
  type SavedRegion,
} from '@/lib/storage';

const LGA_INDEX = lgaIndexRaw as LgaIndexEntry[];

export function NewsflashShell() {
  const [selectedStateSlug, setSelectedStateSlug] = useState<string | null>(null);
  const [selectedLgaSlug, setSelectedLgaSlug] = useState<string | null>(null);
  const [layerMode, setLayerMode] = useState<MapLayerMode>('activity');
  const [mapMode, setMapMode] = useState<'2d' | '3d'>('2d');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [savedRegions, setSavedRegions] = useState<SavedRegion[]>([]);

  const [stateFeatures, setStateFeatures] = useState<GeoFeature[]>([]);
  const [lgaFeatures, setLgaFeatures] = useState<GeoFeature[]>([]);

  const [newsItems, setNewsItems] = useState<NewsItem[]>([]);
  const [newsMeta, setNewsMeta] = useState<FeedFreshnessMeta | null>(null);
  const [newsLoading, setNewsLoading] = useState(true);
  const [newsError, setNewsError] = useState<string | null>(null);
  const [stateActivityCounts, setStateActivityCounts] = useState<Record<string, number>>({});

  const [incidents, setIncidents] = useState<IncidentItem[]>([]);
  const [incidentsLoading, setIncidentsLoading] = useState(true);
  const [stateIncidentCounts, setStateIncidentCounts] = useState<
    Record<string, { total: number; highSeverity: number }>
  >({});

  const [nigeriaTv, setNigeriaTv] = useState<ExtendedLiveChannel[]>([]);
  const [internationalTv, setInternationalTv] = useState<ExtendedLiveChannel[]>([]);
  const [radioStations, setRadioStations] = useState<LiveChannelConfig[]>([]);

  const [resultsData, setResultsData] = useState<ResultsApiResponse | null>(null);
  const [resultsLoading, setResultsLoading] = useState(false);

  const [activeChannel, setActiveChannel] = useState<LiveChannelConfig | null>(null);
  const [previewArticle, setPreviewArticle] = useState<NewsItem | null>(null);
  const [newsQuery, setNewsQuery] = useState('');

  useEffect(() => {
    const storedTheme = loadStoredTheme();
    if (storedTheme) {
      setTheme(storedTheme);
      document.documentElement.classList.toggle('dark', storedTheme === 'dark');
    }
    setSavedRegions(loadSavedRegions());

    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setMapMode('3d');
    }
  }, []);

  useEffect(() => {
    fetch('/geo/nigeria/states.topo.json')
      .then((res) => res.json())
      .then((topo: Topology) => {
        const obj = topo.objects.states as GeometryCollection;
        const fc = feature(topo, obj);
        if (fc.type === 'FeatureCollection') {
          setStateFeatures(fc.features as unknown as GeoFeature[]);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedStateSlug) {
      setLgaFeatures([]);
      return;
    }
    let cancelled = false;
    fetch(`/geo/nigeria/lgas-by-state/${encodeURIComponent(selectedStateSlug)}.topo.json`)
      .then((res) => (res.ok ? res.json() : null))
      .then((topo: Topology | null) => {
        if (cancelled || !topo) return;
        const obj = topo.objects.lgas as GeometryCollection;
        const fc = feature(topo, obj);
        if (fc.type === 'FeatureCollection') {
          setLgaFeatures(fc.features as unknown as GeoFeature[]);
        }
      })
      .catch(() => {
        if (!cancelled) setLgaFeatures([]);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedStateSlug]);

  const fetchNewsAndIncidents = useCallback(async () => {
    setNewsLoading(true);
    setIncidentsLoading(true);
    setNewsError(null);

    const qs = new URLSearchParams();
    if (selectedStateSlug) qs.set('state', selectedStateSlug);
    if (selectedLgaSlug) qs.set('lga', selectedLgaSlug);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';

    try {
      const [newsRes, incRes] = await Promise.all([
        fetch(`/api/nigeria/news${suffix}`),
        fetch(`/api/nigeria/incidents${suffix}`),
      ]);

      if (newsRes.ok) {
        const nj = await newsRes.json();
        setNewsItems(nj.items || []);
        setNewsMeta(nj.meta || null);
        if (nj.stateActivityCounts) setStateActivityCounts(nj.stateActivityCounts);
      } else {
        setNewsError(`News API returned HTTP ${newsRes.status}`);
      }

      if (incRes.ok) {
        const ij = await incRes.json();
        setIncidents(ij.incidents || []);
        if (ij.stateIncidentCounts) setStateIncidentCounts(ij.stateIncidentCounts);
      }
    } catch (err) {
      setNewsError(err instanceof Error ? err.message : 'Network error loading live wire.');
    } finally {
      setNewsLoading(false);
      setIncidentsLoading(false);
    }
  }, [selectedStateSlug, selectedLgaSlug]);

  useEffect(() => {
    fetchNewsAndIncidents();
  }, [fetchNewsAndIncidents]);

  useEffect(() => {
    const suffix = selectedStateSlug ? `?state=${encodeURIComponent(selectedStateSlug)}` : '';
    fetch(`/api/nigeria/live${suffix}`)
      .then((r) => r.json())
      .then((json) => {
        setNigeriaTv(json.nigeriaTv || []);
        setInternationalTv(json.internationalTv || []);
        setRadioStations(json.radio || []);
      })
      .catch(() => {});
  }, [selectedStateSlug]);

  useEffect(() => {
    setResultsLoading(true);
    const qs = new URLSearchParams();
    if (selectedStateSlug) qs.set('state', selectedStateSlug);
    if (selectedLgaSlug) qs.set('lga', selectedLgaSlug);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    fetch(`/api/nigeria/results${suffix}`)
      .then((r) => r.json())
      .then((json: ResultsApiResponse) => setResultsData(json))
      .catch(() => {})
      .finally(() => setResultsLoading(false));
  }, [selectedStateSlug, selectedLgaSlug]);

  const stateLgas = useMemo(
    () =>
      selectedStateSlug
        ? LGA_INDEX.filter((l) => l.stateSlug === selectedStateSlug)
        : [],
    [selectedStateSlug]
  );

  const lgaActivityCounts = useMemo(() => {
    const counts: Record<string, { news: number; highSeverity: number }> = {};
    if (!selectedStateSlug) return counts;
    for (const item of newsItems) {
      for (const loc of item.locations) {
        if (loc.stateSlug === selectedStateSlug && loc.lgaSlug) {
          const cur = counts[loc.lgaSlug] || { news: 0, highSeverity: 0 };
          cur.news += 1;
          counts[loc.lgaSlug] = cur;
        }
      }
    }
    for (const inc of incidents) {
      for (const loc of inc.locations) {
        if (loc.stateSlug === selectedStateSlug && loc.lgaSlug) {
          const cur = counts[loc.lgaSlug] || { news: 0, highSeverity: 0 };
          if (inc.severity === 'high') cur.highSeverity += 1;
          counts[loc.lgaSlug] = cur;
        }
      }
    }
    return counts;
  }, [selectedStateSlug, newsItems, incidents]);

  const selectedStateMeta = selectedStateSlug
    ? NIGERIA_STATES_BY_SLUG[selectedStateSlug]
    : null;
  const selectedLgaEntry = selectedLgaSlug
    ? stateLgas.find((l) => l.slug === selectedLgaSlug) || null
    : null;

  const regionLabel = selectedLgaEntry
    ? `${selectedLgaEntry.name}, ${selectedStateMeta?.name || ''}`
    : selectedStateMeta
      ? `${selectedStateMeta.name} State`
      : 'Nigeria';

  const isCurrentRegionSaved = useMemo(() => {
    if (!selectedStateSlug) return false;
    return savedRegions.some(
      (r) => r.stateSlug === selectedStateSlug && (r.lgaSlug || null) === selectedLgaSlug
    );
  }, [savedRegions, selectedStateSlug, selectedLgaSlug]);

  function handleSelectRegion(stateSlug: string | null, lgaSlug: string | null = null) {
    setSelectedStateSlug(stateSlug);
    setSelectedLgaSlug(stateSlug ? lgaSlug : null);
  }

  function handleBack() {
    if (selectedLgaSlug && selectedStateSlug) {
      setSelectedLgaSlug(null);
    } else {
      setSelectedStateSlug(null);
      setSelectedLgaSlug(null);
    }
  }

  function handleToggleSave() {
    if (!selectedStateSlug || !selectedStateMeta) return;
    setSavedRegions((prev) => {
      const exists = prev.some(
        (r) => r.stateSlug === selectedStateSlug && (r.lgaSlug || null) === selectedLgaSlug
      );
      const next = exists
        ? prev.filter(
            (r) => !(r.stateSlug === selectedStateSlug && (r.lgaSlug || null) === selectedLgaSlug)
          )
        : [
            {
              stateSlug: selectedStateSlug,
              stateName: selectedStateMeta.name,
              lgaSlug: selectedLgaEntry?.slug,
              lgaName: selectedLgaEntry?.name,
            },
            ...prev,
          ].slice(0, 6);
      saveSavedRegions(next);
      return next;
    });
  }

  function handleToggleTheme() {
    setTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      document.documentElement.classList.toggle('dark', next === 'dark');
      saveStoredTheme(next);
      return next;
    });
  }

  return (
    <div className="flex h-dvh w-screen flex-col overflow-hidden">
      <TopBar
        selectedStateSlug={selectedStateSlug}
        selectedLgaSlug={selectedLgaSlug}
        savedRegions={savedRegions}
        newsItems={newsItems}
        newsQuery={newsQuery}
        mapMode={mapMode}
        theme={theme}
        onSelectRegion={handleSelectRegion}
        onSelectArticle={setPreviewArticle}
        onSetNewsQuery={setNewsQuery}
        onToggleMapMode={() => setMapMode((m) => (m === '3d' ? '2d' : '3d'))}
        onToggleTheme={handleToggleTheme}
      />

      <main className="relative flex flex-1 overflow-hidden">
        <div className="h-[52vh] w-full md:h-full md:flex-1">
          <MapStage
            states={stateFeatures}
            lgas={lgaFeatures}
            mapMode={mapMode}
            layerMode={layerMode}
            theme={theme}
            selectedStateSlug={selectedStateSlug}
            selectedLgaSlug={selectedLgaSlug}
            selectedLgaName={selectedLgaEntry?.name || null}
            stateActivityCounts={stateActivityCounts}
            stateIncidentCounts={stateIncidentCounts}
            lgaActivityCounts={lgaActivityCounts}
            onSelectRegion={handleSelectRegion}
            onChangeLayerMode={setLayerMode}
            onWebGLFallback={() => setMapMode('2d')}
          />
        </div>

        <EditorialPanel
          header={
            <RegionHeader
              selectedStateSlug={selectedStateSlug}
              selectedLgaSlug={selectedLgaSlug}
              stateLgas={stateLgas}
              isSaved={isCurrentRegionSaved}
              onBack={handleBack}
              onToggleSave={handleToggleSave}
              onSelectLga={(st, lga) => handleSelectRegion(st, lga)}
            />
          }
          liveStrip={
            <LiveBroadcastStrip
              nigeriaTv={nigeriaTv}
              internationalTv={internationalTv}
              radioStations={radioStations}
              activeChannelId={activeChannel?.id || null}
              selectedStateName={selectedStateMeta?.name || null}
              onPlayChannel={(ch) => setActiveChannel(ch)}
            />
          }
        >
          <UnifiedBriefing
            items={newsItems}
            incidents={incidents}
            resultsData={resultsData}
            newsLoading={newsLoading}
            incidentsLoading={incidentsLoading}
            resultsLoading={resultsLoading}
            newsError={newsError}
            meta={newsMeta}
            newsQuery={newsQuery}
            regionLabel={regionLabel}
            selectedStateSlug={selectedStateSlug}
            selectedLgaName={selectedLgaEntry?.name || null}
            stateLgaCount={stateLgas.length}
            onSelectArticle={setPreviewArticle}
            onSelectRegion={(st, lga) => handleSelectRegion(st, lga)}
            onClearNewsQuery={() => setNewsQuery('')}
            onRefresh={fetchNewsAndIncidents}
          />
        </EditorialPanel>
      </main>

      <AdaptiveMiniPlayer
        channel={activeChannel}
        onClose={() => setActiveChannel(null)}
      />

      <ArticlePreviewDrawer
        article={previewArticle}
        onClose={() => setPreviewArticle(null)}
        onSelectRegion={(st, lga) => handleSelectRegion(st, lga)}
      />
    </div>
  );
}
