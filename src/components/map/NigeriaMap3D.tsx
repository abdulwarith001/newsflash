'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { NIGERIA_STATES_BY_SLUG } from '@/packs/nigeria/config';
import type { GeoFeature, MapLayerMode } from '@/components/map/NigeriaMap2D';

export interface Map3DControlCommand {
  type: 'zoom-in' | 'zoom-out' | 'reset';
  nonce: number;
}

interface NigeriaMap3DProps {
  states: GeoFeature[];
  lgas: GeoFeature[];
  selectedStateSlug: string | null;
  selectedLgaSlug: string | null;
  layerMode: MapLayerMode;
  theme: 'light' | 'dark';
  stateActivityCounts: Record<string, number>;
  stateIncidentCounts: Record<string, { total: number; highSeverity: number }>;
  lgaActivityCounts: Record<string, { news: number; highSeverity: number }>;
  controlCommand?: Map3DControlCommand | null;
  onSelectState: (stateSlug: string) => void;
  onSelectLga: (stateSlug: string, lgaSlug: string) => void;
  onWebGLFallback: () => void;
}

const CENTER_LNG = 8.6753;
const CENTER_LAT = 9.082;
const SCALE = 1.18;
const BASE_DEPTH = 0.36;
const BEVEL_THICKNESS = 0.035;

// Cool archival slate-blue/ice swatches per geopolitical zone (Rule 7: zero warm beige/sand)
const ZONE_PALETTE_LIGHT: Record<string, number[]> = {
  'North West': [0xdce4ee, 0xd4dee9, 0xe2e9f2, 0xcdd8e5],
  'North East': [0xd6e5e4, 0xcee0de, 0xdfeceb, 0xc6dad8],
  'North Central': [0xe1e7ef, 0xd8e0ea, 0xe7ecf3, 0xd0d9e4],
  'South West': [0xd3e4e1, 0xc9dcd9, 0xdcebe8, 0xc0d6d2],
  'South East': [0xdce2ee, 0xd3dbe9, 0xe3e8f2, 0xcbd4e4],
  'South South': [0xd1e1ea, 0xc7d9e4, 0xdbe8ef, 0xbed2de],
};

const ZONE_PALETTE_DARK: Record<string, number[]> = {
  'North West': [0x222d3d, 0x1e2836, 0x273447, 0x1a2330],
  'North East': [0x1c2f36, 0x192a30, 0x21373f, 0x15242a],
  'North Central': [0x252e3e, 0x202938, 0x2b3547, 0x1c2432],
  'South West': [0x1a3031, 0x162a2b, 0x1f383a, 0x132425],
  'South East': [0x242c3d, 0x1f2737, 0x2a3346, 0x1b2230],
  'South South': [0x1a2d3a, 0x162733, 0x1f3443, 0x13222c],
};

// Cool slate-mint swatches so neighboring LGAs visually read as individual tiles
const LGA_SWATCHES_LIGHT = [0xdbeae6, 0xd1e4e0, 0xe4f0ed, 0xc8ded9, 0xdee9ed, 0xd4e4e9];
const LGA_SWATCHES_DARK = [0x1b3433, 0x172d2d, 0x203d3c, 0x142828, 0x1d363a, 0x183034];

function estimatePolygonArea(geom: GeoFeature['geometry']): number {
  const polygons =
    geom.type === 'Polygon'
      ? [geom.coordinates as number[][][]]
      : (geom.coordinates as number[][][][]);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const poly of polygons) {
    for (const pt of poly[0] || []) {
      if (pt[0] < minX) minX = pt[0];
      if (pt[0] > maxX) maxX = pt[0];
      if (pt[1] < minY) minY = pt[1];
      if (pt[1] > maxY) maxY = pt[1];
    }
  }
  return Math.max(0, (maxX - minX) * (maxY - minY));
}

// States that are geographically compact get compact codes at national zoom so labels never crowd
const COMPACT_LABEL_SLUGS = new Set([
  'abia',
  'anambra',
  'ebonyi',
  'ekiti',
  'imo',
  'osun',
  'akwa-ibom',
  'bayelsa',
]);

function geoToPlane(lng: number, lat: number): [number, number] {
  return [(lng - CENTER_LNG) * SCALE, (lat - CENTER_LAT) * SCALE];
}

function hashSlug(slug: string): number {
  let h = 0;
  for (let i = 0; i < slug.length; i++) {
    h = (h * 31 + slug.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function ringsToShapes(geom: GeoFeature['geometry']): THREE.Shape[] {
  const polygons =
    geom.type === 'Polygon'
      ? [geom.coordinates as number[][][]]
      : (geom.coordinates as number[][][][]);

  const shapes: THREE.Shape[] = [];
  for (const poly of polygons) {
    const outer = poly[0];
    if (!outer || outer.length < 3) continue;
    const shape = new THREE.Shape();
    outer.forEach((pt, idx) => {
      const [x, y] = geoToPlane(pt[0], pt[1]);
      if (idx === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
    shape.closePath();

    for (let h = 1; h < poly.length; h++) {
      const holeRing = poly[h];
      if (!holeRing || holeRing.length < 3) continue;
      const hole = new THREE.Path();
      holeRing.forEach((pt, idx) => {
        const [x, y] = geoToPlane(pt[0], pt[1]);
        if (idx === 0) hole.moveTo(x, y);
        else hole.lineTo(x, y);
      });
      hole.closePath();
      shape.holes.push(hole);
    }

    shapes.push(shape);
  }
  return shapes;
}

/**
 * Draws crisp raised top-surface border polylines directly from the GeoJSON polygon rings
 * so state & LGA borders are unmistakably sharp with zero z-fighting.
 */
function createTopSurfaceBorders(
  geom: GeoFeature['geometry'],
  zOffset: number,
  material: THREE.LineBasicMaterial
): THREE.Group {
  const group = new THREE.Group();
  const polygons =
    geom.type === 'Polygon'
      ? [geom.coordinates as number[][][]]
      : (geom.coordinates as number[][][][]);

  for (const poly of polygons) {
    const outer = poly[0];
    if (!outer || outer.length < 3) continue;
    const pts: THREE.Vector3[] = outer.map((pt) => {
      const [x, y] = geoToPlane(pt[0], pt[1]);
      return new THREE.Vector3(x, y, zOffset);
    });
    const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
    group.add(new THREE.Line(lineGeo, material));
  }
  return group;
}

/**
 * Renders a crisp high-DPI canvas sprite for 3D state/LGA typography.
 */
function createLabelSprite(
  text: string,
  theme: 'light' | 'dark',
  options?: { accent?: boolean; scale?: number }
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  const dpr = 2;
  const fontSize = options?.accent ? 26 : 22;
  const ctx = canvas.getContext('2d')!;
  ctx.font = `600 ${fontSize * dpr}px "IBM Plex Sans", system-ui, -apple-system, sans-serif`;
  const metrics = ctx.measureText(text);
  const padX = 16 * dpr;
  const padY = 8 * dpr;
  canvas.width = Math.ceil(metrics.width + padX * 2);
  canvas.height = Math.ceil(fontSize * dpr + padY * 2);

  // Re-apply font after canvas resize
  ctx.font = `600 ${fontSize * dpr}px "IBM Plex Sans", system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Crisp cool archival pill backdrop
  const r = canvas.height * 0.28;
  ctx.beginPath();
  ctx.roundRect(2, 2, canvas.width - 4, canvas.height - 4, r);
  if (options?.accent) {
    ctx.fillStyle = theme === 'dark' ? '#34D399' : '#047857';
    ctx.fill();
  } else {
    ctx.fillStyle = theme === 'dark' ? 'rgba(18, 26, 36, 0.88)' : 'rgba(255, 255, 255, 0.90)';
    ctx.fill();
    ctx.strokeStyle = theme === 'dark' ? 'rgba(148, 163, 184, 0.28)' : 'rgba(15, 23, 42, 0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.fillStyle = options?.accent
    ? theme === 'dark'
      ? '#0B1117'
      : '#FFFFFF'
    : theme === 'dark'
      ? '#F1F5F9'
      : '#0F172A';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });

  const sprite = new THREE.Sprite(mat);
  const s = options?.scale ?? 0.34;
  sprite.scale.set((canvas.width / canvas.height) * s, s, 1);
  sprite.renderOrder = 20;
  return sprite;
}

function disposeGroup(group: THREE.Group) {
  while (group.children.length > 0) {
    const child = group.children.pop()!;
    child.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
        obj.geometry?.dispose();
        const mat = obj.material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat?.dispose();
      } else if (obj instanceof THREE.Sprite) {
        obj.material.map?.dispose();
        obj.material.dispose();
      }
    });
  }
}

export function NigeriaMap3D({
  states,
  lgas,
  selectedStateSlug,
  selectedLgaSlug,
  layerMode,
  theme,
  stateActivityCounts,
  stateIncidentCounts,
  lgaActivityCounts,
  controlCommand,
  onSelectState,
  onSelectLga,
  onWebGLFallback,
}: NigeriaMap3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<{ name: string; subtitle: string } | null>(null);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const stateMeshesRef = useRef<Map<string, THREE.Mesh>>(new Map());
  const lgaMeshesRef = useRef<Map<string, THREE.Mesh>>(new Map());
  const borderMatRef = useRef<THREE.LineBasicMaterial | null>(null);
  const stageGridRef = useRef<THREE.GridHelper | null>(null);
  const lgaGroupRef = useRef<THREE.Group | null>(null);
  const beaconGroupRef = useRef<THREE.Group | null>(null);
  const labelGroupRef = useRef<THREE.Group | null>(null);
  const requestRenderRef = useRef<((updateShadows?: boolean) => void) | null>(null);

  // Spherical orbit camera targets
  const orbitRef = useRef({
    targetAzimuth: 0.08,
    targetPolar: 0.72, // ~41° tilt for dramatic 3D relief
    targetDistance: 17.5,
    azimuth: 0.08,
    polar: 0.72,
    distance: 17.5,
    targetLookAt: new THREE.Vector3(0, 0.25, 0),
    currentLookAt: new THREE.Vector3(0, 0.25, 0),
  });

  const hoveredSlugRef = useRef<string | null>(null);
  const hoveredLgaSlugRef = useRef<string | null>(null);

  const callbacksRef = useRef({
    onSelectState,
    onSelectLga,
    stateActivityCounts,
    stateIncidentCounts,
    lgaActivityCounts,
    selectedStateSlug,
    selectedLgaSlug,
  });
  callbacksRef.current = {
    onSelectState,
    onSelectLga,
    stateActivityCounts,
    stateIncidentCounts,
    lgaActivityCounts,
    selectedStateSlug,
    selectedLgaSlug,
  };

  // Handle imperative Zoom In / Zoom Out / Reset 3D commands from MapStage
  useEffect(() => {
    if (!controlCommand) return;
    const o = orbitRef.current;
    if (controlCommand.type === 'zoom-in') {
      o.targetDistance = THREE.MathUtils.clamp(o.targetDistance * 0.78, 4.5, 22);
    } else if (controlCommand.type === 'zoom-out') {
      o.targetDistance = THREE.MathUtils.clamp(o.targetDistance * 1.25, 4.5, 22);
    } else if (controlCommand.type === 'reset') {
      o.targetAzimuth = 0.08;
      o.targetPolar = 0.72;
      o.targetDistance = selectedStateSlug ? 6.8 : 17.5;
    }
    requestRenderRef.current?.(false);
  }, [controlCommand, selectedStateSlug]);

  // Initialize Three.js Scene + State Extrusions once states load
  useEffect(() => {
    const container = containerRef.current;
    if (!container || states.length === 0) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'default',
      });
    } catch {
      onWebGLFallback();
      return;
    }

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 500;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(theme === 'dark' ? 0x0b1117 : 0xebf0f5);
    scene.fog = new THREE.Fog(theme === 'dark' ? 0x0b1117 : 0xebf0f5, 24, 46);

    const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 100);

    // Cool Archival Studio Lighting
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x64748b, 1.05);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
    keyLight.position.set(8, 18, 10);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 40;
    keyLight.shadow.camera.left = -12;
    keyLight.shadow.camera.right = 12;
    keyLight.shadow.camera.top = 12;
    keyLight.shadow.camera.bottom = -12;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xa7f3d0, 0.45);
    rimLight.position.set(-10, 9, -8);
    scene.add(rimLight);

    // Architectural Cartographic Stage Floor + Subtle Hairline Grid
    const groundGeo = new THREE.PlaneGeometry(60, 60);
    const groundMat = new THREE.ShadowMaterial({ opacity: theme === 'dark' ? 0.35 : 0.12 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    scene.add(ground);

    const grid = new THREE.GridHelper(
      36,
      36,
      theme === 'dark' ? 0x1e293b : 0xcbd5e1,
      theme === 'dark' ? 0x151e2b : 0xdce4ee
    );
    grid.position.y = -0.015;
    scene.add(grid);
    stageGridRef.current = grid;

    const mapGroup = new THREE.Group();
    mapGroup.rotation.x = -Math.PI / 2;
    scene.add(mapGroup);

    const borderMat = new THREE.LineBasicMaterial({
      color: theme === 'dark' ? 0x64748b : 0x52606d,
      transparent: true,
      opacity: theme === 'dark' ? 0.72 : 0.68,
    });
    borderMatRef.current = borderMat;

    const stateMeshes = new Map<string, THREE.Mesh>();

    for (const f of states) {
      const shapes = ringsToShapes(f.geometry);
      if (shapes.length === 0) continue;

      const geo = new THREE.ExtrudeGeometry(shapes, {
        depth: BASE_DEPTH,
        bevelEnabled: true,
        bevelThickness: BEVEL_THICKNESS,
        bevelSize: 0.018,
        bevelSegments: 2,
      });

      const topMat = new THREE.MeshStandardMaterial({
        color: theme === 'dark' ? 0x242c39 : 0xe4dfd1,
        roughness: 0.72,
        metalness: 0.05,
      });

      const sideMat = new THREE.MeshStandardMaterial({
        color: theme === 'dark' ? 0x111827 : 0x8d959e,
        roughness: 0.85,
        metalness: 0.08,
      });

      const mesh = new THREE.Mesh(geo, [topMat, sideMat]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData = {
        kind: 'state',
        slug: f.properties.slug,
        name: f.properties.name,
        centroid: f.properties.centroid,
        baseElevation: 0,
      };

      // Explicit raised top-surface border lines (crisp, zero z-fighting)
      const topBorders = createTopSurfaceBorders(
        f.geometry,
        BASE_DEPTH + BEVEL_THICKNESS + 0.012,
        borderMat
      );
      mesh.add(topBorders);

      mapGroup.add(mesh);
      stateMeshes.set(f.properties.slug, mesh);
    }

    const lgaGroup = new THREE.Group();
    lgaGroup.rotation.x = -Math.PI / 2;
    scene.add(lgaGroup);

    const beaconGroup = new THREE.Group();
    scene.add(beaconGroup);

    const labelGroup = new THREE.Group();
    scene.add(labelGroup);

    sceneRef.current = scene;
    cameraRef.current = camera;
    rendererRef.current = renderer;
    stateMeshesRef.current = stateMeshes;
    lgaGroupRef.current = lgaGroup;
    beaconGroupRef.current = beaconGroup;
    labelGroupRef.current = labelGroup;

    // Tactile 3D Orbit + Scoped/Throttled Raycasting + On-Demand Rendering
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let isDragging = false;
    let pointerDownPos = { x: 0, y: 0 };
    let lastDragPos = { x: 0, y: 0 };
    let lastHoverCheck = 0;
    let rafId = 0;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lerpFactor = prefersReducedMotion ? 1 : 0.14;

    function tick() {
      rafId = 0;
      if (document.hidden) return;

      const o = orbitRef.current;
      let needsMoreFrames = false;
      let geometryMoved = false;

      if (Math.abs(o.azimuth - o.targetAzimuth) > 0.0008) {
        o.azimuth = THREE.MathUtils.lerp(o.azimuth, o.targetAzimuth, lerpFactor);
        needsMoreFrames = true;
      } else {
        o.azimuth = o.targetAzimuth;
      }

      if (Math.abs(o.polar - o.targetPolar) > 0.0008) {
        o.polar = THREE.MathUtils.lerp(o.polar, o.targetPolar, lerpFactor);
        needsMoreFrames = true;
      } else {
        o.polar = o.targetPolar;
      }

      if (Math.abs(o.distance - o.targetDistance) > 0.005) {
        o.distance = THREE.MathUtils.lerp(o.distance, o.targetDistance, lerpFactor);
        needsMoreFrames = true;
      } else {
        o.distance = o.targetDistance;
      }

      if (o.currentLookAt.distanceTo(o.targetLookAt) > 0.003) {
        o.currentLookAt.lerp(o.targetLookAt, lerpFactor);
        needsMoreFrames = true;
      } else {
        o.currentLookAt.copy(o.targetLookAt);
      }

      const sinPolar = Math.sin(o.polar);
      camera.position.set(
        o.currentLookAt.x + o.distance * sinPolar * Math.sin(o.azimuth),
        o.currentLookAt.y + o.distance * Math.cos(o.polar),
        o.currentLookAt.z + o.distance * sinPolar * Math.cos(o.azimuth)
      );
      camera.lookAt(o.currentLookAt);

      stateMeshes.forEach((mesh, slug) => {
        const isSelected = callbacksRef.current.selectedStateSlug === slug;
        const isHovered = hoveredSlugRef.current === slug;
        const baseLift = (mesh.userData.baseElevation as number) || 0;
        const desiredZ = isSelected ? 0.34 : isHovered ? baseLift + 0.16 : baseLift;
        if (Math.abs(mesh.position.z - desiredZ) > 0.0015) {
          mesh.position.z = THREE.MathUtils.lerp(mesh.position.z, desiredZ, lerpFactor);
          needsMoreFrames = true;
          geometryMoved = true;
        } else if (mesh.position.z !== desiredZ) {
          mesh.position.z = desiredZ;
          geometryMoved = true;
        }
      });

      lgaMeshesRef.current.forEach((mesh, slug) => {
        const isSel = callbacksRef.current.selectedLgaSlug === slug;
        const isHov = hoveredLgaSlugRef.current === slug;
        const baseZ = (mesh.userData.baseZ as number) || 0.72;
        const desiredZ = isSel ? baseZ + 0.12 : isHov ? baseZ + 0.08 : baseZ;
        if (Math.abs(mesh.position.z - desiredZ) > 0.0015) {
          mesh.position.z = THREE.MathUtils.lerp(mesh.position.z, desiredZ, lerpFactor);
          needsMoreFrames = true;
          geometryMoved = true;
        } else if (mesh.position.z !== desiredZ) {
          mesh.position.z = desiredZ;
          geometryMoved = true;
        }
      });

      if (geometryMoved) {
        renderer.shadowMap.needsUpdate = true;
      }

      renderer.render(scene, camera);

      if (needsMoreFrames && !document.hidden) {
        rafId = requestAnimationFrame(tick);
      }
    }

    function requestRender(updateShadows = false) {
      if (updateShadows) renderer.shadowMap.needsUpdate = true;
      if (!rafId && !document.hidden) {
        rafId = requestAnimationFrame(tick);
      }
    }
    requestRenderRef.current = requestRender;

    function updatePointer(e: PointerEvent) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    }

    function onPointerDown(e: PointerEvent) {
      isDragging = true;
      pointerDownPos = { x: e.clientX, y: e.clientY };
      lastDragPos = { x: e.clientX, y: e.clientY };
      renderer.domElement.style.cursor = 'grabbing';
    }

    function onWindowPointerMove(e: PointerEvent) {
      if (!isDragging) return;
      const dx = e.clientX - lastDragPos.x;
      const dy = e.clientY - lastDragPos.y;
      lastDragPos = { x: e.clientX, y: e.clientY };
      const o = orbitRef.current;
      o.targetAzimuth = THREE.MathUtils.clamp(o.targetAzimuth - dx * 0.0055, -0.95, 0.95);
      o.targetPolar = THREE.MathUtils.clamp(o.targetPolar - dy * 0.0045, 0.32, 1.18);
      requestRender(false);
    }

    function onCanvasPointerMove(e: PointerEvent) {
      if (isDragging) return;
      const now = performance.now();
      if (now - lastHoverCheck < 32) return;
      lastHoverCheck = now;

      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);

      const lgaTargets = lgaGroup.children.filter((c) => c instanceof THREE.Mesh);
      const lgaHits = lgaTargets.length > 0 ? raycaster.intersectObjects(lgaTargets, false) : [];
      if (lgaHits.length > 0) {
        const ud = lgaHits[0].object.userData;
        const changed = hoveredLgaSlugRef.current !== ud.slug || hoveredSlugRef.current !== null;
        hoveredSlugRef.current = null;
        hoveredLgaSlugRef.current = ud.slug;
        renderer.domElement.style.cursor = 'pointer';
        if (changed) {
          const lgaAct = callbacksRef.current.lgaActivityCounts[ud.slug];
          setTooltip({
            name: ud.name,
            subtitle: `Local government area in ${ud.stateName} State${
              lgaAct?.news ? `, ${lgaAct.news} live ${lgaAct.news === 1 ? 'report' : 'reports'}` : ''
            }`,
          });
          requestRender(false);
        }
        return;
      }

      const prevLga = hoveredLgaSlugRef.current;
      hoveredLgaSlugRef.current = null;

      const stateHits = raycaster.intersectObjects(Array.from(stateMeshes.values()), false);
      if (stateHits.length > 0) {
        const ud = stateHits[0].object.userData;
        const changed = hoveredSlugRef.current !== ud.slug || prevLga !== null;
        hoveredSlugRef.current = ud.slug;
        renderer.domElement.style.cursor = 'pointer';
        if (changed) {
          const act = callbacksRef.current.stateActivityCounts[ud.slug] || 0;
          const inc = callbacksRef.current.stateIncidentCounts[ud.slug];
          const meta = NIGERIA_STATES_BY_SLUG[ud.slug];
          setTooltip({
            name: meta?.name || ud.name,
            subtitle: `${meta?.zone || 'Nigeria'}, ${act} live ${act === 1 ? 'report' : 'reports'}${
              inc?.total ? `, ${inc.total} situation` : ''
            }`,
          });
          requestRender(false);
        }
      } else if (hoveredSlugRef.current !== null || prevLga !== null) {
        hoveredSlugRef.current = null;
        renderer.domElement.style.cursor = 'grab';
        setTooltip(null);
        requestRender(false);
      }
    }

    function onCanvasPointerLeave() {
      if (hoveredSlugRef.current !== null || hoveredLgaSlugRef.current !== null) {
        hoveredSlugRef.current = null;
        hoveredLgaSlugRef.current = null;
        setTooltip(null);
        requestRender(false);
      }
    }

    function onPointerUp(e: PointerEvent) {
      if (!isDragging) return;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      isDragging = false;
      renderer.domElement.style.cursor = 'grab';
      if (dist > 6) return;

      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);

      const lgaTargets = lgaGroup.children.filter((c) => c instanceof THREE.Mesh);
      const lgaHits = lgaTargets.length > 0 ? raycaster.intersectObjects(lgaTargets, false) : [];
      if (lgaHits.length > 0) {
        const ud = lgaHits[0].object.userData;
        callbacksRef.current.onSelectLga(ud.stateSlug, ud.slug);
        return;
      }

      const stateHits = raycaster.intersectObjects(Array.from(stateMeshes.values()), false);
      if (stateHits.length > 0) {
        const ud = stateHits[0].object.userData;
        callbacksRef.current.onSelectState(ud.slug);
      }
    }

    function onWheel(e: WheelEvent) {
      e.preventDefault();
      const o = orbitRef.current;
      o.targetDistance = THREE.MathUtils.clamp(o.targetDistance + e.deltaY * 0.012, 4.5, 22);
      requestRender(false);
    }

    function onVisibilityChange() {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!document.hidden) {
        requestRender(false);
      }
    }

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onCanvasPointerMove);
    renderer.domElement.addEventListener('pointerleave', onCanvasPointerLeave);
    window.addEventListener('pointermove', onWindowPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    document.addEventListener('visibilitychange', onVisibilityChange);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 500;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender(false);
    });
    resizeObserver.observe(container);

    // Kick off initial render
    requestRender(true);

    return () => {
      requestRenderRef.current = null;
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onCanvasPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onCanvasPointerLeave);
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      disposeGroup(lgaGroup);
      disposeGroup(beaconGroup);
      disposeGroup(labelGroup);
      stateMeshes.forEach((m) => {
        m.geometry.dispose();
        const mats = m.material;
        if (Array.isArray(mats)) mats.forEach((mt) => mt.dispose());
        else mats.dispose();
      });
      borderMat.dispose();
      renderer.dispose();
    };
  }, [states]); // eslint-disable-line react-hooks/exhaustive-deps

  // Update theme, per-state distinct palette, relief elevation, and camera fly-to target
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    const bgHex = theme === 'dark' ? 0x0b1117 : 0xebf0f5;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, 24, 46);

    if (borderMatRef.current) {
      borderMatRef.current.color.setHex(theme === 'dark' ? 0x64748b : 0x475569);
      borderMatRef.current.opacity = theme === 'dark' ? 0.72 : 0.68;
    }

    if (stageGridRef.current) {
      scene.remove(stageGridRef.current);
      stageGridRef.current.geometry.dispose();
      const newGrid = new THREE.GridHelper(
        36,
        36,
        theme === 'dark' ? 0x1e293b : 0xcbd5e1,
        theme === 'dark' ? 0x151e2b : 0xdce4ee
      );
      newGrid.position.y = -0.015;
      scene.add(newGrid);
      stageGridRef.current = newGrid;
    }

    const paletteMap = theme === 'dark' ? ZONE_PALETTE_DARK : ZONE_PALETTE_LIGHT;
    const emeraldColor = theme === 'dark' ? 0x059669 : 0x047857;
    const sideHexDefault = theme === 'dark' ? 0x111827 : 0x8d959e;
    const sideHexSelected = theme === 'dark' ? 0x065f46 : 0x065f46;

    stateMeshesRef.current.forEach((mesh, slug) => {
      const [topMat, sideMat] = mesh.material as THREE.MeshStandardMaterial[];
      const isSelected = selectedStateSlug === slug;
      const meta = NIGERIA_STATES_BY_SLUG[slug];
      const act = stateActivityCounts[slug] || 0;
      const inc = stateIncidentCounts[slug];

      // Subtle data-driven relief elevation so active states rise slightly above quieter ones
      mesh.userData.baseElevation = Math.min(0.18, act * 0.025 + (inc?.total ? 0.05 : 0));

      if (isSelected) {
        topMat.color.setHex(emeraldColor);
        sideMat.color.setHex(sideHexSelected);
        topMat.transparent = false;
        topMat.opacity = 1;
        sideMat.transparent = false;
        sideMat.opacity = 1;
      } else {
        const zone = meta?.zone || 'North Central';
        const swatches = paletteMap[zone] || paletteMap['North Central'];
        let hex = swatches[hashSlug(slug) % swatches.length];

        if (layerMode === 'activity' && act > 0) {
          if (act >= 5) hex = theme === 'dark' ? 0x145341 : 0xa7d9c6;
          else if (act >= 2) hex = theme === 'dark' ? 0x1a4139 : 0xc5e5d8;
          else hex = theme === 'dark' ? 0x1f3636 : 0xd6ece3;
        }

        topMat.color.setHex(hex);
        sideMat.color.setHex(sideHexDefault);
        const dim = Boolean(selectedStateSlug);
        topMat.transparent = dim;
        topMat.opacity = dim ? 0.36 : 1;
        sideMat.transparent = dim;
        sideMat.opacity = dim ? 0.36 : 1;
      }
    });

    // Smooth spherical orbit fly-to with adaptive state-size framing
    const o = orbitRef.current;
    if (selectedStateSlug) {
      const mesh = stateMeshesRef.current.get(selectedStateSlug);
      if (mesh) {
        const [lng, lat] = mesh.userData.centroid as [number, number];
        const [px, py] = geoToPlane(lng, lat);
        const box = new THREE.Box3().setFromObject(mesh);
        const size = new THREE.Vector3();
        box.getSize(size);
        const span = Math.max(size.x, size.z, 1.1);
        const adaptiveDistance = THREE.MathUtils.clamp(span * 2.15, 3.8, 9.2);
        o.targetLookAt.set(px, 0.58, -py);
        o.targetDistance = adaptiveDistance;
        o.targetPolar = 0.58;
      }
    } else {
      o.targetLookAt.set(0, 0.25, 0);
      o.targetDistance = 17.5;
      o.targetPolar = 0.72;
      o.targetAzimuth = 0.08;
    }
    requestRenderRef.current?.(true);
  }, [selectedStateSlug, layerMode, theme, stateActivityCounts, stateIncidentCounts]);

  // Rebuild Living 3D Vertical Signal Beacons (National States OR Zoomed-In LGAs)
  useEffect(() => {
    const group = beaconGroupRef.current;
    if (!group) return;
    disposeGroup(group);

    let idx = 0;
    if (!selectedStateSlug) {
      for (const f of states) {
        const slug = f.properties.slug;
        const act = stateActivityCounts[slug] || 0;
        const inc = stateIncidentCounts[slug];
        if (!inc?.total && act < 1) continue;

        const [px, py] = geoToPlane(f.properties.centroid[0], f.properties.centroid[1]);
        const mesh = stateMeshesRef.current.get(slug);
        const baseLift = (mesh?.userData.baseElevation as number) || 0;
        const surfaceY = BASE_DEPTH + BEVEL_THICKNESS + baseLift;

        const isHighAlert = Boolean(inc?.highSeverity);
        const color = isHighAlert ? 0xdc2626 : 0x047857;
        const beamHeight = isHighAlert ? 0.95 : Math.min(0.8, 0.38 + act * 0.07);
        const phase = (idx++ * 0.23) % 1;

        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(0.022, 0.055, beamHeight, 10),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72 })
        );
        beam.position.set(px, surfaceY + beamHeight / 2, -py);
        group.add(beam);

        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(isHighAlert ? 0.11 : 0.085, 14, 14),
          new THREE.MeshBasicMaterial({ color })
        );
        orb.position.set(px, surfaceY + beamHeight + 0.06, -py);
        orb.userData = { isBeaconOrb: true, baseY: surfaceY + beamHeight + 0.06, phase };
        group.add(orb);

        for (let r = 0; r < 2; r++) {
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.09, 0.14, 24),
            new THREE.MeshBasicMaterial({
              color,
              transparent: true,
              opacity: 0.65,
              side: THREE.DoubleSide,
            })
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.set(px, surfaceY + 0.025, -py);
          ring.userData = { isPulseRing: true, phase: (phase + r * 0.5) % 1 };
          group.add(ring);
        }
      }
    } else if (lgas.length > 0) {
      // LGA-level signal beacons for LGAs with active live stories or alerts
      for (const f of lgas) {
        const lgaAct = lgaActivityCounts[f.properties.slug];
        if (!lgaAct || (lgaAct.news === 0 && lgaAct.highSeverity === 0)) continue;

        const [px, py] = geoToPlane(f.properties.centroid[0], f.properties.centroid[1]);
        const surfaceY = 0.85;
        const isHighAlert = lgaAct.highSeverity > 0;
        const color = isHighAlert ? 0xdc2626 : 0x047857;
        const beamHeight = isHighAlert ? 0.55 : 0.36;
        const phase = (idx++ * 0.27) % 1;

        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(0.014, 0.032, beamHeight, 10),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.78 })
        );
        beam.position.set(px, surfaceY + beamHeight / 2, -py);
        group.add(beam);

        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(0.06, 12, 12),
          new THREE.MeshBasicMaterial({ color })
        );
        orb.position.set(px, surfaceY + beamHeight + 0.04, -py);
        orb.userData = { isBeaconOrb: true, baseY: surfaceY + beamHeight + 0.04, phase };
        group.add(orb);

        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.06, 0.095, 20),
          new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 0.7,
            side: THREE.DoubleSide,
          })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(px, surfaceY + 0.02, -py);
        ring.userData = { isPulseRing: true, phase };
        group.add(ring);
      }
    }
    requestRenderRef.current?.(false);
  }, [states, lgas, selectedStateSlug, stateActivityCounts, stateIncidentCounts, lgaActivityCounts]);

  // Rebuild Crisp 3D Canvas Sprite Labels (National States OR Collision-Filtered LGAs)
  useEffect(() => {
    const group = labelGroupRef.current;
    if (!group) return;
    disposeGroup(group);

    if (!selectedStateSlug) {
      for (const f of states) {
        const slug = f.properties.slug;
        const meta = NIGERIA_STATES_BY_SLUG[slug];
        const [px, py] = geoToPlane(f.properties.centroid[0], f.properties.centroid[1]);
        const mesh = stateMeshesRef.current.get(slug);
        const baseLift = (mesh?.userData.baseElevation as number) || 0;
        const surfaceY = BASE_DEPTH + BEVEL_THICKNESS + baseLift;

        const canonicalName = meta?.name || f.properties.name;
        const isFct =
          slug === 'fct' || canonicalName.toLowerCase().includes('federal capital');
        const labelText = COMPACT_LABEL_SLUGS.has(slug)
          ? meta?.code || canonicalName.slice(0, 2).toUpperCase()
          : isFct
            ? 'Abuja'
            : canonicalName;

        const sprite = createLabelSprite(labelText, theme, {
          scale: COMPACT_LABEL_SLUGS.has(slug) ? 0.23 : 0.28,
        });
        sprite.position.set(px, surfaceY + 0.22, -py);
        group.add(sprite);
      }
    } else if (lgas.length > 0) {
      // Collision-filtered LGA labels: prioritize selected LGA, then active LGAs, then largest polygons
      const ranked = [...lgas].sort((a, b) => {
        if (a.properties.slug === selectedLgaSlug) return -1;
        if (b.properties.slug === selectedLgaSlug) return 1;
        const actA = lgaActivityCounts[a.properties.slug]?.news || 0;
        const actB = lgaActivityCounts[b.properties.slug]?.news || 0;
        if (actA !== actB) return actB - actA;
        return estimatePolygonArea(b.geometry) - estimatePolygonArea(a.geometry);
      });

      // Compute adaptive minimum spacing based on state size
      const stateMesh = stateMeshesRef.current.get(selectedStateSlug);
      let stateSpan = 2.4;
      if (stateMesh) {
        const box = new THREE.Box3().setFromObject(stateMesh);
        const size = new THREE.Vector3();
        box.getSize(size);
        stateSpan = Math.max(size.x, size.z, 1.0);
      }
      const minSpacing = Math.max(0.32, stateSpan * 0.21);
      const placed: Array<[number, number]> = [];

      for (const f of ranked) {
        const isSel = f.properties.slug === selectedLgaSlug;
        const [px, py] = geoToPlane(f.properties.centroid[0], f.properties.centroid[1]);

        if (!isSel) {
          const tooClose = placed.some(([ox, oy]) => Math.hypot(px - ox, py - oy) < minSpacing);
          if (tooClose) continue;
        }
        placed.push([px, py]);

        const sprite = createLabelSprite(f.properties.name, theme, {
          accent: isSel,
          scale: isSel ? 0.22 : Math.min(0.18, Math.max(0.12, stateSpan * 0.065)),
        });
        sprite.position.set(px, isSel ? 1.12 : 0.96, -py);
        group.add(sprite);
      }
    }
    requestRenderRef.current?.(false);
  }, [states, lgas, selectedStateSlug, selectedLgaSlug, theme, stateActivityCounts, lgaActivityCounts]);

  // Lazy-render Multi-Shade 3D Extruded LGA Tiles with Crisp Borders & Plinth Sides
  useEffect(() => {
    const group = lgaGroupRef.current;
    if (!group) return;
    disposeGroup(group);
    lgaMeshesRef.current.clear();

    if (!selectedStateSlug || lgas.length === 0) return;

    const swatches = theme === 'dark' ? LGA_SWATCHES_DARK : LGA_SWATCHES_LIGHT;
    const sideHex = theme === 'dark' ? 0x0f201c : 0x5f8575;
    const selectedSideHex = theme === 'dark' ? 0x047857 : 0x065f46;

    const lgaBorderMat = new THREE.LineBasicMaterial({
      color: theme === 'dark' ? 0x6ee7b7 : 0x2f6b55,
      transparent: true,
      opacity: 0.78,
    });
    const selectedBorderMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
    });

    for (const f of lgas) {
      const shapes = ringsToShapes(f.geometry);
      if (shapes.length === 0) continue;
      const isSelected = selectedLgaSlug === f.properties.slug;
      const lgaAct = lgaActivityCounts[f.properties.slug];
      const depth = isSelected ? 0.16 : lgaAct?.news ? 0.12 : 0.09;

      const geo = new THREE.ExtrudeGeometry(shapes, {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.008,
        bevelSegments: 1,
      });

      const baseHex = swatches[hashSlug(f.properties.slug) % swatches.length];
      const topHex = isSelected
        ? theme === 'dark'
          ? 0x10b981
          : 0x047857
        : lgaAct?.news
          ? theme === 'dark'
            ? 0x145341
            : 0xa7dcc7
          : baseHex;

      const topMat = new THREE.MeshStandardMaterial({
        color: topHex,
        roughness: 0.64,
        metalness: 0.05,
      });
      const sideMat = new THREE.MeshStandardMaterial({
        color: isSelected ? selectedSideHex : sideHex,
        roughness: 0.82,
        metalness: 0.08,
      });

      const mesh = new THREE.Mesh(geo, [topMat, sideMat]);
      const baseZ = 0.72;
      mesh.position.z = baseZ;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData = {
        kind: 'lga',
        slug: f.properties.slug,
        name: f.properties.name,
        stateSlug: selectedStateSlug,
        stateName: f.properties.stateName,
        baseZ,
      };

      const borders = createTopSurfaceBorders(
        f.geometry,
        depth + 0.018,
        isSelected ? selectedBorderMat : lgaBorderMat
      );
      mesh.add(borders);
      group.add(mesh);
      lgaMeshesRef.current.set(f.properties.slug, mesh);
    }
    requestRenderRef.current?.(true);
  }, [selectedStateSlug, selectedLgaSlug, lgas, theme, lgaActivityCounts]);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div ref={containerRef} className="h-full w-full" />

      {tooltip && (
        <div
          className="pointer-events-none absolute bottom-14 left-1/2 z-20 -translate-x-1/2 rounded-lg border px-3 py-1.5 shadow-sm"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--line)',
          }}
        >
          <div className="text-center text-xs font-semibold">{tooltip.name}</div>
          <div className="text-center text-xs" style={{ color: 'var(--text-muted)' }}>
            {tooltip.subtitle}
          </div>
        </div>
      )}
    </div>
  );
}
