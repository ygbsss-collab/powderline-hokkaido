// MY RIDE 3D map: ONE Mapbox GL map (the main map's engine, satellite style and terrain via window.PowderlineMapEngine)
// shared by the ride detail and the run modal. It is created on first use, moved between the two slots, and only its
// GeoJSON data and camera change when another ride or run is shown, so there is no second map load (billing) and no
// second WebGL context. close() of MY RIDE calls destroy(), which frees it. The main map is never touched.
import {SEGMENT_STYLE, routeFeatures} from '../dist/ride-activity-view.mjs';

const LINE_SOURCE = 'mr-ride-lines', END_SOURCE = 'mr-ride-ends';
let map = null, host = null, ready = false;
let wanted = null, appliedKey = null;
let creations = 0, lineCount = 0, lineTypes = [];

const engine = () => (typeof window !== 'undefined' ? window.PowderlineMapEngine : null);
const gl = () => (typeof window !== 'undefined' ? window.mapboxgl : null);

export function available() {
  const lib = gl();
  if (!lib?.Map || !engine()) return false;
  try { return typeof lib.supported === 'function' ? lib.supported() : true; } catch { return false; }
}

export const stats = () => ({instances: map ? 1 : 0, creations, ready, key: appliedKey, lines: lineCount, types: lineTypes,
  slot: host?.parentNode?.dataset?.mapSlot || null});

const colorMatch = () => ['match', ['get', 'type'], ...Object.entries(SEGMENT_STYLE).flatMap(([type, style]) => [type, style.color]), '#38BDF8'];
const empty = () => ({type: 'FeatureCollection', features: []});

function addLayers() {
  if (!map.getSource(LINE_SOURCE)) map.addSource(LINE_SOURCE, {type: 'geojson', data: empty(), tolerance: 0.6});
  if (!map.getSource(END_SOURCE)) map.addSource(END_SOURCE, {type: 'geojson', data: empty()});
  const add = layer => { if (!map.getLayer(layer.id)) map.addLayer(layer); };
  add({id: 'mr-ride-casing', type: 'line', source: LINE_SOURCE, layout: {'line-join': 'round', 'line-cap': 'round'},
    paint: {'line-color': '#0A0F12', 'line-width': 6, 'line-opacity': 0.55}});
  add({id: 'mr-ride-line', type: 'line', source: LINE_SOURCE, filter: ['!=', ['get', 'type'], 'LIFT'],
    layout: {'line-join': 'round', 'line-cap': 'round'}, paint: {'line-color': colorMatch(), 'line-width': 3.2}});
  add({id: 'mr-ride-lift', type: 'line', source: LINE_SOURCE, filter: ['==', ['get', 'type'], 'LIFT'],
    paint: {'line-color': SEGMENT_STYLE.LIFT.color, 'line-width': 2.6, 'line-dasharray': [2, 1.4]}});
  add({id: 'mr-ride-end', type: 'circle', source: END_SOURCE,
    paint: {'circle-radius': 5, 'circle-color': ['get', 'color'], 'circle-stroke-color': '#0F1418', 'circle-stroke-width': 2}});
}

function apply({animate = false} = {}) {
  if (!map || !ready || !wanted) return;
  if (appliedKey !== wanted.key) {
    const route = routeFeatures(wanted.activity, {range: wanted.range});
    map.getSource(LINE_SOURCE)?.setData(route ? {type: 'FeatureCollection', features: route.lines.map(line => ({
      type: 'Feature', properties: {type: line.type}, geometry: {type: 'LineString', coordinates: line.coords}}))} : empty());
    map.getSource(END_SOURCE)?.setData(route ? {type: 'FeatureCollection', features: [
      {type: 'Feature', properties: {color: '#10B981'}, geometry: {type: 'Point', coordinates: route.start}},
      {type: 'Feature', properties: {color: '#38BDF8'}, geometry: {type: 'Point', coordinates: route.end}}]} : empty());
    appliedKey = wanted.key;
    lineCount = route?.lines.length || 0;
    lineTypes = [...new Set(route?.lines.map(line => line.type) || [])];
    wanted.bounds = route?.bounds || null;
  }
  fit({animate});
}

// The whole shown route inside the map box, tilted like the main map's 3D view.
export function fit({animate = false} = {}) {
  if (!map || !wanted?.bounds) return;
  map.resize();
  const [[west, south], [east, north]] = wanted.bounds;
  const box = host.getBoundingClientRect();
  const pad = Math.max(16, Math.min(40, Math.round(Math.min(box.width, box.height) * 0.12)));
  try {
    map.fitBounds([[west, south], [east, north]], {padding: pad, pitch: 50, bearing: 0, maxZoom: 16, duration: animate ? 600 : 0});
  } catch { /* zero-size container (hidden): fitted again on the next show() */ }
}

function create(center) {
  creations++;
  host = document.createElement('div');
  host.className = 'mr-map3d';
  map = new (gl().Map)({container: host, style: engine().style(), center, zoom: 12, pitch: 50, bearing: 0,
    maxPitch: 75, antialias: false, fadeDuration: 0, attributionControl: true,
    pixelRatio: Math.min(window.devicePixelRatio || 1, 2)}); // 3x phones: 2x is sharp enough for a small map, far less GPU fill
  map.addControl(new (gl().NavigationControl)({visualizePitch: true}), 'top-right');
  map.on('style.load', () => {
    try { engine().applyTerrain(map); } catch { /* terrain unavailable: the flat map still shows the route */ }
    addLayers();
    ready = true;
    appliedKey = null;
    apply();
  });
}

// Shows `activity` (or only `range` of it, one run) in `slot`. Returns false when no map can be shown (the slot keeps
// its fallback content). The same map object moves between slots; nothing is recreated.
export function show(slot, activity, {range = null} = {}) {
  if (!slot || !activity || !available()) return false;
  const key = `${activity.id}:${activity.summary?.analysisVersion ?? 0}:${range ? `${range.trackIndex}/${range.start}-${range.end}` : 'all'}`;
  const moved = host?.parentNode !== slot;
  if (!map) {
    const first = activity.tracks.flatMap(track => track.points)[0];
    try { create(first ? [first.lng, first.lat] : [142.5, 43.3]); } catch (error) { console.warn('MY RIDE map unavailable:', error); destroy(); return false; }
  }
  if (moved) slot.replaceChildren(host);
  const changed = wanted?.key !== key;
  wanted = changed ? {activity, range, key} : wanted;
  if (ready) changed ? apply() : moved ? fit() : map.resize();
  return true;
}

export function destroy() {
  try { map?.remove(); } catch { /* already gone */ }
  map = null; host = null; ready = false; wanted = null; appliedKey = null;
}
