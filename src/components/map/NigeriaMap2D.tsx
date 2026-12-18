'use client';

import React, { useMemo, useState } from 'react';
import { NIGERIA_STATES_BY_SLUG } from '@/packs/nigeria/config';

export interface GeoFeature {
  type: 'Feature';
  id?: string;
  properties: {
    slug: string;
    name: string;
    stateSlug?: string;
    stateName?: string;
    centroid: [number, number];
  };
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: number[][][] | number[][][][];
  };
}

export type MapLayerMode = 'activity' | 'regions' | 'results';

interface NigeriaMap2DProps {
  states: GeoFeature[];
  lgas: GeoFeature[];
  selectedStateSlug: string | null;
  selectedLgaSlug: string | null;
  layerMode: MapLayerMode;
  stateActivityCounts: Record<string, number>;
  stateIncidentCounts: Record<string, { total: number; highSeverity: number }>;
  onSelectState: (stateSlug: string) => void;
  onSelectLga: (stateSlug: string, lgaSlug: string) => void;
}

const VIEW_W = 860;
const VIEW_H = 720;
const MIN_LNG = 2.4;
const MAX_LNG = 14.9;
const MIN_LAT = 4.0;
const MAX_LAT = 14.1;

function project(lng: number, lat: number): [number, number] {
  const x = ((lng - MIN_LNG) / (MAX_LNG - MIN_LNG)) * (VIEW_W - 60) + 30;
  const y = ((MAX_LAT - lat) / (MAX_LAT - MIN_LAT)) * (VIEW_H - 60) + 30;
  return [x, y];
}

function geometryToSvgPath(geom: GeoFeature['geometry']): string {
  const polygons =
    geom.type === 'Polygon'
      ? [geom.coordinates as number[][][]]
      : (geom.coordinates as number[][][][]);

  const segments: string[] = [];
  for (const poly of polygons) {
    for (const ring of poly) {
      if (!ring.length) continue;
      const parts: string[] = [];
      for (let i = 0; i < ring.length; i++) {
        const [x, y] = project(ring[i][0], ring[i][1]);
        parts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
      }
      parts.push('Z');
      segments.push(parts.join(''));
    }
  }
  return segments.join(' ');
}

function computeFeatureBBox(geom: GeoFeature['geometry']): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
} {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const polygons =
    geom.type === 'Polygon'
      ? [geom.coordinates as number[][][]]
      : (geom.coordinates as number[][][][]);

  for (const poly of polygons) {
    for (const ring of poly) {
      for (const pt of ring) {
        const [x, y] = project(pt[0], pt[1]);
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return { minX, maxX, minY, maxY };
}

// Cool archival slate-blue/ice geopolitical tints
const ZONE_FILL_COOL: Record<string, string> = {
  'North West': '#DCE4EE',
  'North East': '#D7E6E4',
  'North Central': '#E2E8F0',
  'South West': '#D4E4E2',
  'South East': '#DDE3EE',
  'South South': '#D2E2EA',
};

export function NigeriaMap2D({
  states,
  lgas,
  selectedStateSlug,
  selectedLgaSlug,
  layerMode,
  stateActivityCounts,
  stateIncidentCounts,
  onSelectState,
  onSelectLga,
}: NigeriaMap2DProps) {
  const [hovered, setHovered] = useState<{
    name: string;
    subtitle: string;
  } | null>(null);

  const statePaths = useMemo(
    () =>
      states.map((f) => ({
        feature: f,
        d: geometryToSvgPath(f.geometry),
        bbox: computeFeatureBBox(f.geometry),
        center: project(f.properties.centroid[0], f.properties.centroid[1]),
      })),
    [states]
  );

  const lgaPaths = useMemo(
    () =>
      lgas.map((f) => ({
        feature: f,
        d: geometryToSvgPath(f.geometry),
        center: project(f.properties.centroid[0], f.properties.centroid[1]),
      })),
    [lgas]
  );

  const viewBox = useMemo(() => {
    if (!selectedStateSlug) return `0 0 ${VIEW_W} ${VIEW_H}`;
    const target = statePaths.find((s) => s.feature.properties.slug === selectedStateSlug);
    if (!target) return `0 0 ${VIEW_W} ${VIEW_H}`;
    const { minX, maxX, minY, maxY } = target.bbox;
    const bw = Math.max(maxX - minX, 70);
    const bh = Math.max(maxY - minY, 70);
    const padX = bw * 0.45;
    const padY = bh * 0.45;
    const vx = Math.max(0, minX - padX);
    const vy = Math.max(0, minY - padY);
    const vw = Math.min(VIEW_W, bw + padX * 2);
    const vh = Math.min(VIEW_H, bh + padY * 2);
    return `${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`;
  }, [selectedStateSlug, statePaths]);

  function getStateFill(slug: string, isSelected: boolean): string {
    if (isSelected) return 'var(--map-land-active)';
    if (layerMode === 'regions') {
      const zone = NIGERIA_STATES_BY_SLUG[slug]?.zone || '';
      return ZONE_FILL_COOL[zone] || 'var(--map-land)';
    }
    if (layerMode === 'activity') {
      const count = stateActivityCounts[slug] || 0;
      if (count >= 6) return 'color-mix(in srgb, var(--accent) 34%, var(--map-land))';
      if (count >= 3) return 'color-mix(in srgb, var(--accent) 20%, var(--map-land))';
      if (count >= 1) return 'color-mix(in srgb, var(--accent) 10%, var(--map-land))';
    }
    return 'var(--map-land)';
  }

  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden select-none"
      style={{ backgroundColor: 'var(--map-bg)' }}
    >
      <svg
        viewBox={viewBox}
        className="h-full w-full max-h-full max-w-full"
        role="img"
        aria-label="Interactive map of Nigeria states and local government areas"
      >
        {/* Base 36 States and FCT */}
        <g>
          {statePaths.map(({ feature, d, center }) => {
            const slug = feature.properties.slug;
            const isSelected = selectedStateSlug === slug;
            const activity = stateActivityCounts[slug] || 0;
            const inc = stateIncidentCounts[slug];
            const meta = NIGERIA_STATES_BY_SLUG[slug];

            return (
              <g
                key={slug}
                onClick={() => onSelectState(slug)}
                onMouseEnter={() =>
                  setHovered({
                    name: meta?.name || feature.properties.name,
                    subtitle: `${meta?.zone || 'Nigeria'}, ${activity} live ${
                      activity === 1 ? 'report' : 'reports'
                    }${inc?.total ? `, ${inc.total} situation` : ''}`,
                  })
                }
                onMouseLeave={() => setHovered(null)}
                className="cursor-pointer transition-opacity duration-200"
                style={{
                  opacity: selectedStateSlug && !isSelected ? 0.35 : 1,
                }}
              >
                <path
                  d={d}
                  fill={getStateFill(slug, isSelected)}
                  stroke="var(--map-stroke)"
                  strokeWidth={selectedStateSlug ? 1.1 : 1.4}
                  className="transition-colors duration-200 hover:brightness-95 dark:hover:brightness-110"
                />
                {!selectedStateSlug && (
                  <text
                    x={center[0]}
                    y={center[1]}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={slug === 'lagos' || slug === 'fct' || slug === 'ebonyi' ? 8.5 : 10}
                    fontWeight={600}
                    fill={isSelected ? '#FFFFFF' : 'var(--text-secondary)'}
                    className="pointer-events-none select-none"
                  >
                    {meta?.code || feature.properties.name.slice(0, 3).toUpperCase()}
                  </text>
                )}

                {/* Steady Cartographic Marker (no infinite pulse) */}
                {!selectedStateSlug && (inc?.total || activity >= 2) ? (
                  <g
                    className="pointer-events-none"
                    transform={`translate(${center[0]}, ${center[1] - 11})`}
                  >
                    <circle
                      r={inc?.highSeverity ? 6 : 5}
                      fill="none"
                      stroke={inc?.highSeverity ? 'var(--danger)' : 'var(--accent)'}
                      strokeWidth={1.2}
                      opacity={0.45}
                    />
                    <circle
                      r={inc?.highSeverity ? 3.5 : 2.8}
                      fill={inc?.highSeverity ? 'var(--danger)' : 'var(--accent)'}
                      stroke="var(--surface)"
                      strokeWidth={1}
                    />
                  </g>
                ) : null}
              </g>
            );
          })}
        </g>

        {/* Lazy-loaded LGAs overlay when zoomed into a State */}
        {selectedStateSlug && lgaPaths.length > 0 && (
          <g>
            {lgaPaths.map(({ feature, d }) => {
              const lgaSlug = feature.properties.slug;
              const isLgaSelected = selectedLgaSlug === lgaSlug;
              return (
                <g
                  key={lgaSlug}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectLga(selectedStateSlug, lgaSlug);
                  }}
                  onMouseEnter={() =>
                    setHovered({
                      name: feature.properties.name,
                      subtitle: `Local government area in ${feature.properties.stateName} State`,
                    })
                  }
                  onMouseLeave={() => setHovered(null)}
                  className="cursor-pointer"
                >
                  <path
                    d={d}
                    fill={isLgaSelected ? 'var(--accent)' : 'var(--map-lga-fill)'}
                    stroke={isLgaSelected ? '#FFFFFF' : 'var(--map-lga-stroke)'}
                    strokeWidth={isLgaSelected ? 1.2 : 0.65}
                    className="transition-colors duration-150 hover:fill-emerald-600/30"
                  />
                </g>
              );
            })}
          </g>
        )}
      </svg>

      {/* Clean Flat Hover Tooltip */}
      {hovered && (
        <div
          className="pointer-events-none absolute bottom-14 left-1/2 z-20 -translate-x-1/2 rounded-lg border px-3 py-1.5 shadow-sm"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--line)',
          }}
        >
          <div className="text-center text-xs font-semibold">{hovered.name}</div>
          <div className="text-center text-xs" style={{ color: 'var(--text-muted)' }}>
            {hovered.subtitle}
          </div>
        </div>
      )}
    </div>
  );
}
