import fs from 'node:fs/promises';
import path from 'node:path';
import { topology } from 'topojson-server';
import { presimplify, simplify, quantile } from 'topojson-simplify';
import { feature } from 'topojson-client';

const ADM1_URL =
  'https://github.com/wmgeolab/geoBoundaries/raw/9469f09/releaseData/gbOpen/NGA/ADM1/geoBoundaries-NGA-ADM1_simplified.geojson';
const ADM2_URL =
  'https://github.com/wmgeolab/geoBoundaries/raw/9469f09/releaseData/gbOpen/NGA/ADM2/geoBoundaries-NGA-ADM2_simplified.geojson';

const ROOT = process.cwd();
const OUT_GEO_DIR = path.join(ROOT, 'public', 'geo', 'nigeria');
const OUT_LGA_DIR = path.join(OUT_GEO_DIR, 'lgas-by-state');
const OUT_LGA_INDEX = path.join(ROOT, 'src', 'packs', 'nigeria', 'lgaIndex.json');

const STATE_NAME_TO_SLUG = new Map([
  ['abia', 'abia'],
  ['adamawa', 'adamawa'],
  ['akwa ibom', 'akwa-ibom'],
  ['anambra', 'anambra'],
  ['bauchi', 'bauchi'],
  ['bayelsa', 'bayelsa'],
  ['benue', 'benue'],
  ['borno', 'borno'],
  ['cross river', 'cross-river'],
  ['delta', 'delta'],
  ['ebonyi', 'ebonyi'],
  ['edo', 'edo'],
  ['ekiti', 'ekiti'],
  ['enugu', 'enugu'],
  ['federal capital territory', 'fct'],
  ['fct', 'fct'],
  ['abuja', 'fct'],
  ['gombe', 'gombe'],
  ['imo', 'imo'],
  ['jigawa', 'jigawa'],
  ['kaduna', 'kaduna'],
  ['kano', 'kano'],
  ['katsina', 'katsina'],
  ['kebbi', 'kebbi'],
  ['kogi', 'kogi'],
  ['kwara', 'kwara'],
  ['lagos', 'lagos'],
  ['nasarawa', 'nasarawa'],
  ['nassarawa', 'nasarawa'],
  ['niger', 'niger'],
  ['ogun', 'ogun'],
  ['ondo', 'ondo'],
  ['osun', 'osun'],
  ['oyo', 'oyo'],
  ['plateau', 'plateau'],
  ['rivers', 'rivers'],
  ['sokoto', 'sokoto'],
  ['taraba', 'taraba'],
  ['yobe', 'yobe'],
  ['zamfara', 'zamfara'],
]);

const CANONICAL_STATE_NAMES = new Map([
  ['abia', 'Abia'],
  ['adamawa', 'Adamawa'],
  ['akwa-ibom', 'Akwa Ibom'],
  ['anambra', 'Anambra'],
  ['bauchi', 'Bauchi'],
  ['bayelsa', 'Bayelsa'],
  ['benue', 'Benue'],
  ['borno', 'Borno'],
  ['cross-river', 'Cross River'],
  ['delta', 'Delta'],
  ['ebonyi', 'Ebonyi'],
  ['edo', 'Edo'],
  ['ekiti', 'Ekiti'],
  ['enugu', 'Enugu'],
  ['fct', 'FCT Abuja'],
  ['gombe', 'Gombe'],
  ['imo', 'Imo'],
  ['jigawa', 'Jigawa'],
  ['kaduna', 'Kaduna'],
  ['kano', 'Kano'],
  ['katsina', 'Katsina'],
  ['kebbi', 'Kebbi'],
  ['kogi', 'Kogi'],
  ['kwara', 'Kwara'],
  ['lagos', 'Lagos'],
  ['nasarawa', 'Nasarawa'],
  ['niger', 'Niger'],
  ['ogun', 'Ogun'],
  ['ondo', 'Ondo'],
  ['osun', 'Osun'],
  ['oyo', 'Oyo'],
  ['plateau', 'Plateau'],
  ['rivers', 'Rivers'],
  ['sokoto', 'Sokoto'],
  ['taraba', 'Taraba'],
  ['yobe', 'Yobe'],
  ['zamfara', 'Zamfara'],
]);

function slugify(str) {
  return String(str)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeStateSlug(rawName) {
  const cleaned = String(rawName || '')
    .toLowerCase()
    .replace(/\s+state$/i, '')
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return STATE_NAME_TO_SLUG.get(cleaned) || slugify(cleaned);
}

function ringCentroid(ring) {
  let area = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x0, y0] = ring[j];
    const [x1, y1] = ring[i];
    const f = x0 * y1 - x1 * y0;
    area += f;
    cx += (x0 + x1) * f;
    cy += (y0 + y1) * f;
  }
  if (Math.abs(area) < 1e-9) {
    let sx = 0;
    let sy = 0;
    for (const [x, y] of ring) {
      sx += x;
      sy += y;
    }
    return [sx / ring.length, sy / ring.length];
  }
  area *= 0.5;
  return [cx / (6 * area), cy / (6 * area)];
}

function geometryCentroid(geom) {
  if (geom.type === 'Polygon') {
    return ringCentroid(geom.coordinates[0]);
  }
  if (geom.type === 'MultiPolygon') {
    let bestRing = geom.coordinates[0][0];
    let bestLen = bestRing.length;
    for (const poly of geom.coordinates) {
      if (poly[0].length > bestLen) {
        bestRing = poly[0];
        bestLen = poly[0].length;
      }
    }
    return ringCentroid(bestRing);
  }
  return [8.67, 9.08];
}

function pointInRing(pt, ring) {
  const [x, y] = pt;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInPolygon(pt, coords) {
  if (!pointInRing(pt, coords[0])) return false;
  for (let i = 1; i < coords.length; i++) {
    if (pointInRing(pt, coords[i])) return false;
  }
  return true;
}

function pointInGeometry(pt, geom) {
  if (geom.type === 'Polygon') return pointInPolygon(pt, geom.coordinates);
  if (geom.type === 'MultiPolygon') {
    return geom.coordinates.some((poly) => pointInPolygon(pt, poly));
  }
  return false;
}

async function fetchJson(url) {
  console.log(`Fetching ${url}...`);
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`);
  }
  return res.json();
}

function buildCompactTopo(featureCollection, objectName, keepRatio = 0.25) {
  const rawTopo = topology({ [objectName]: featureCollection }, 1e5);
  const pre = presimplify(rawTopo);
  const minWeight = quantile(pre, 1 - keepRatio);
  return simplify(pre, minWeight);
}

async function main() {
  await fs.mkdir(OUT_LGA_DIR, { recursive: true });

  const [adm1, adm2] = await Promise.all([fetchJson(ADM1_URL), fetchJson(ADM2_URL)]);

  console.log(`Loaded ADM1: ${adm1.features.length} features, ADM2: ${adm2.features.length} features`);

  // Normalize ADM1 states
  const stateFeatures = adm1.features.map((f) => {
    const rawName = f.properties.shapeName || f.properties.NAME_1 || f.properties.name;
    const slug = normalizeStateSlug(rawName);
    const name = CANONICAL_STATE_NAMES.get(slug) || rawName;
    const centroid = geometryCentroid(f.geometry).map((n) => Number(n.toFixed(4)));
    return {
      type: 'Feature',
      id: slug,
      properties: {
        slug,
        name,
        centroid,
      },
      geometry: f.geometry,
    };
  });

  // Sort states alphabetically
  stateFeatures.sort((a, b) => a.properties.name.localeCompare(b.properties.name));

  // Build simplified states TopoJSON
  const statesFC = { type: 'FeatureCollection', features: stateFeatures };
  const statesTopo = buildCompactTopo(statesFC, 'states', 0.35);
  await fs.writeFile(
    path.join(OUT_GEO_DIR, 'states.topo.json'),
    JSON.stringify(statesTopo),
    'utf8'
  );

  // Match each ADM2 LGA feature to its parent state via point-in-polygon (fallback nearest centroid)
  const lgasByState = new Map();
  for (const sf of stateFeatures) {
    lgasByState.set(sf.properties.slug, []);
  }

  const lgaIndex = [];
  const usedSlugsByState = new Map();

  for (const f of adm2.features) {
    const rawName = (f.properties.shapeName || f.properties.NAME_2 || f.properties.name || '').trim();
    if (!rawName) continue;
    const centroid = geometryCentroid(f.geometry);

    let parentState = stateFeatures.find((sf) => pointInGeometry(centroid, sf.geometry));
    if (!parentState) {
      // Fallback: nearest state centroid
      let bestDist = Infinity;
      for (const sf of stateFeatures) {
        const [sx, sy] = sf.properties.centroid;
        const d = (sx - centroid[0]) ** 2 + (sy - centroid[1]) ** 2;
        if (d < bestDist) {
          bestDist = d;
          parentState = sf;
        }
      }
    }

    const stateSlug = parentState.properties.slug;
    const stateName = parentState.properties.name;

    if (!usedSlugsByState.has(stateSlug)) usedSlugsByState.set(stateSlug, new Set());
    const used = usedSlugsByState.get(stateSlug);
    let baseSlug = slugify(rawName);
    let lgaSlug = baseSlug;
    let suffix = 2;
    while (used.has(lgaSlug)) {
      lgaSlug = `${baseSlug}-${suffix++}`;
    }
    used.add(lgaSlug);

    const roundedCentroid = [Number(centroid[0].toFixed(4)), Number(centroid[1].toFixed(4))];

    const normalizedFeature = {
      type: 'Feature',
      id: `${stateSlug}__${lgaSlug}`,
      properties: {
        slug: lgaSlug,
        name: rawName,
        stateSlug,
        stateName,
        centroid: roundedCentroid,
      },
      geometry: f.geometry,
    };

    lgasByState.get(stateSlug).push(normalizedFeature);
    lgaIndex.push({
      slug: lgaSlug,
      name: rawName,
      stateSlug,
      stateName,
      centroid: roundedCentroid,
    });
  }

  // Write per-state LGA TopoJSON files
  for (const [stateSlug, features] of lgasByState.entries()) {
    features.sort((a, b) => a.properties.name.localeCompare(b.properties.name));
    const fc = { type: 'FeatureCollection', features };
    const topo = buildCompactTopo(fc, 'lgas', 0.45);
    await fs.writeFile(
      path.join(OUT_LGA_DIR, `${stateSlug}.topo.json`),
      JSON.stringify(topo),
      'utf8'
    );
  }

  // Write compact LGA index
  lgaIndex.sort((a, b) => a.name.localeCompare(b.name) || a.stateName.localeCompare(b.stateName));
  await fs.writeFile(OUT_LGA_INDEX, JSON.stringify(lgaIndex, null, 2), 'utf8');

  // Verify states TopoJSON parses cleanly via topojson-client
  const verifyStates = feature(statesTopo, statesTopo.objects.states);
  const statesBytes = (await fs.stat(path.join(OUT_GEO_DIR, 'states.topo.json'))).size;

  console.log(`✓ Generated states.topo.json (${verifyStates.features.length} states, ${(statesBytes / 1024).toFixed(1)} KB)`);
  console.log(`✓ Generated ${lgasByState.size} per-state LGA TopoJSON files (${lgaIndex.length} total LGAs)`);
  console.log(`✓ Generated src/packs/nigeria/lgaIndex.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
