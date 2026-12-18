'use client';

import React, { useState } from 'react';
import { ChevronRight, RotateCcw, Layers, Plus, Minus, Compass } from 'lucide-react';
import {
  NigeriaMap2D,
  type GeoFeature,
  type MapLayerMode,
} from '@/components/map/NigeriaMap2D';
import {
  NigeriaMap3D,
  type Map3DControlCommand,
} from '@/components/map/NigeriaMap3D';
import { NIGERIA_STATES_BY_SLUG } from '@/packs/nigeria/config';

interface MapStageProps {
  states: GeoFeature[];
  lgas: GeoFeature[];
  mapMode: '2d' | '3d';
  layerMode: MapLayerMode;
  theme: 'light' | 'dark';
  selectedStateSlug: string | null;
  selectedLgaSlug: string | null;
  selectedLgaName: string | null;
  stateActivityCounts: Record<string, number>;
  stateIncidentCounts: Record<string, { total: number; highSeverity: number }>;
  lgaActivityCounts: Record<string, { news: number; highSeverity: number }>;
  onSelectRegion: (stateSlug: string | null, lgaSlug?: string | null) => void;
  onChangeLayerMode: (mode: MapLayerMode) => void;
  onWebGLFallback: () => void;
}

export function MapStage({
  states,
  lgas,
  mapMode,
  layerMode,
  theme,
  selectedStateSlug,
  selectedLgaSlug,
  selectedLgaName,
  stateActivityCounts,
  stateIncidentCounts,
  lgaActivityCounts,
  onSelectRegion,
  onChangeLayerMode,
  onWebGLFallback,
}: MapStageProps) {
  const [controlCommand, setControlCommand] = useState<Map3DControlCommand | null>(null);
  const stateMeta = selectedStateSlug ? NIGERIA_STATES_BY_SLUG[selectedStateSlug] : null;

  function trigger3DCommand(type: Map3DControlCommand['type']) {
    setControlCommand((prev) => ({ type, nonce: (prev?.nonce || 0) + 1 }));
  }

  return (
    <div className="relative h-full w-full flex-1 overflow-hidden">
      {/* Flat Breadcrumb Top-Left */}
      <nav
        aria-label="Location breadcrumb"
        className="absolute top-3 left-3 z-20 flex min-h-9 items-center gap-1 rounded-lg border px-3 py-1 text-xs font-medium shadow-xs"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--line)',
        }}
      >
        <button
          type="button"
          onClick={() => onSelectRegion(null, null)}
          className="transition-colors duration-150 hover:underline"
          style={{
            color: !selectedStateSlug ? 'var(--text)' : 'var(--text-muted)',
            fontWeight: !selectedStateSlug ? 600 : 500,
          }}
        >
          Nigeria
        </button>

        {stateMeta && (
          <>
            <ChevronRight className="h-3.5 w-3.5" style={{ color: 'var(--text-muted)' }} />
            <button
              type="button"
              onClick={() => onSelectRegion(stateMeta.slug, null)}
              className="transition-colors duration-150 hover:underline"
              style={{
                color: !selectedLgaSlug ? 'var(--text)' : 'var(--text-muted)',
                fontWeight: !selectedLgaSlug ? 600 : 500,
              }}
            >
              {stateMeta.name}
            </button>
          </>
        )}

        {selectedLgaName && (
          <>
            <ChevronRight className="h-3.5 w-3.5" style={{ color: 'var(--text-muted)' }} />
            <span className="font-semibold" style={{ color: 'var(--accent)' }}>
              {selectedLgaName}
            </span>
          </>
        )}

        {selectedStateSlug && (
          <button
            type="button"
            onClick={() => onSelectRegion(null, null)}
            className="ml-1 flex h-6 w-6 items-center justify-center rounded transition-colors duration-150 hover:bg-[var(--surface-muted)]"
            title="Reset to full Nigeria map"
            aria-label="Reset map view"
          >
            <RotateCcw className="h-3 w-3" style={{ color: 'var(--text-muted)' }} />
          </button>
        )}
      </nav>

      {/* Flat Map Layer Switcher Top-Right */}
      <div
        className="absolute top-3 right-3 z-20 hidden items-center gap-1 rounded-lg border p-1 shadow-xs sm:flex"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--line)',
        }}
      >
        <Layers className="ml-1.5 mr-1 h-3.5 w-3.5" style={{ color: 'var(--text-muted)' }} />
        {(
          [
            { id: 'activity', label: 'Activity' },
            { id: 'regions', label: 'Zones' },
            { id: 'results', label: 'Results' },
          ] as const
        ).map((item) => {
          const active = layerMode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeLayerMode(item.id)}
              className="min-h-7 rounded-md px-2.5 text-xs font-medium transition-colors duration-150"
              style={{
                backgroundColor: active ? 'var(--text)' : 'transparent',
                color: active ? 'var(--surface)' : 'var(--text-secondary)',
              }}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Compact 3D Camera Controls */}
      {mapMode === '3d' && (
        <div
          className="absolute top-14 right-3 z-20 hidden flex-col overflow-hidden rounded-lg border shadow-xs sm:flex"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--line)',
          }}
        >
          <button
            type="button"
            onClick={() => trigger3DCommand('zoom-in')}
            className="flex h-9 w-9 items-center justify-center border-b transition-colors duration-150 hover:bg-[var(--surface-muted)]"
            style={{ borderColor: 'var(--line)', color: 'var(--text)' }}
            title="Zoom in"
            aria-label="Zoom in 3D map"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => trigger3DCommand('zoom-out')}
            className="flex h-9 w-9 items-center justify-center border-b transition-colors duration-150 hover:bg-[var(--surface-muted)]"
            style={{ borderColor: 'var(--line)', color: 'var(--text)' }}
            title="Zoom out"
            aria-label="Zoom out 3D map"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => trigger3DCommand('reset')}
            className="flex h-9 w-9 items-center justify-center transition-colors duration-150 hover:bg-[var(--surface-muted)]"
            style={{ color: 'var(--text)' }}
            title="Reset 3D angle"
            aria-label="Reset 3D camera angle"
          >
            <Compass className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Map Canvas */}
      {states.length === 0 ? (
        <div
          className="flex h-full w-full items-center justify-center text-sm"
          style={{ backgroundColor: 'var(--map-bg)', color: 'var(--text-muted)' }}
        >
          Loading Nigeria map geometry
        </div>
      ) : mapMode === '3d' ? (
        <NigeriaMap3D
          states={states}
          lgas={lgas}
          selectedStateSlug={selectedStateSlug}
          selectedLgaSlug={selectedLgaSlug}
          layerMode={layerMode}
          theme={theme}
          stateActivityCounts={stateActivityCounts}
          stateIncidentCounts={stateIncidentCounts}
          lgaActivityCounts={lgaActivityCounts}
          controlCommand={controlCommand}
          onSelectState={(slug) => onSelectRegion(slug, null)}
          onSelectLga={(st, lga) => onSelectRegion(st, lga)}
          onWebGLFallback={onWebGLFallback}
        />
      ) : (
        <NigeriaMap2D
          states={states}
          lgas={lgas}
          selectedStateSlug={selectedStateSlug}
          selectedLgaSlug={selectedLgaSlug}
          layerMode={layerMode}
          stateActivityCounts={stateActivityCounts}
          stateIncidentCounts={stateIncidentCounts}
          onSelectState={(slug) => onSelectRegion(slug, null)}
          onSelectLga={(st, lga) => onSelectRegion(st, lga)}
        />
      )}

      {/* Clean Map Legend Bottom-Right (Desktop) — no middots */}
      <div
        className="pointer-events-none absolute right-3 bottom-3 z-10 hidden items-center gap-4 rounded-lg border px-3 py-1.5 text-xs md:flex"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--line)',
          color: 'var(--text-muted)',
        }}
      >
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--accent)' }} />
          Active news
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--danger)' }} />
          High-priority alert
        </span>
        <span>
          {mapMode === '3d' ? 'Drag to orbit, scroll to zoom' : 'Select any state to inspect LGAs'}
        </span>
      </div>
    </div>
  );
}
