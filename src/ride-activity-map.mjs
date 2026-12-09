// MY RIDE 3D map: ONE Mapbox GL map (the main map's engine, satellite style and terrain via window.PowderlineMapEngine)
// shared by the ride detail and the run modal. It is created on first use, moved between the two slots, and only its
// GeoJSON data and camera change when another ride or run is shown, so there is no second map load (billing) and no
// second WebGL context. close() of MY RIDE calls destroy(), which frees it. The main map is never touched.
import {SEGMENT_STYLE, routeFeatures} from '../dist/ride-activity-view.mjs';

const LINE_SOURCE = 'mr-ride-lines', END_SOURCE = 'mr-ride-ends', CURSOR_SOURCE = 'mr-ride-cursor';
let onSelect = null; // (properties of the tapped line) -> the screen shows that segment's details
let map = null, host = null, ready = false;
const parking = typeof document === 'undefined' ? null : document.createDocumentFragment();
let wanted = null, appliedKey = null;
let creations = 0, lineCount = 0, lineTypes = [], cursorShown = false, hiddenLayers = [];

const engine = () => (typeof window !== 'undefined' ? window.PowderlineMapEngine : null);
const gl = () => (typeof window !== 'undefined' ? window.mapboxgl : null);

export function available() {
  const lib = gl();
  if (!lib?.Map || !engine()) return false;
  try { return typeof lib.supported === 'function' ? lib.supported() : true; } catch { return false; }
}

export const stats = () => ({bearing: map ? Math.round(map.getBearing() * 10) / 10 : null, autoBearing: wanted?.bearing ?? null, instances: map ? 1 : 0, creations, ready, key: appliedKey, lines: lineCount, types: lineTypes, extras: wanted?.extras?.length ?? null, style: (() => { try { return map?.isStyleLoaded?.() ? map.getStyle()?.name || null : null; } catch { return null; } })(), hiddenLayers, cursorShown,
  slot: host?.parentNode?.dataset?.mapSlot || null});

const colorMatch = () => ['match', ['get', 'type'], ...Object.entries(SEGMENT_STYLE).flatMap(([type, style]) => [type, style.color]), '#38BDF8'];
const empty = () => ({type: 'FeatureCollection', features: []});

function addLayers() {
  if (!map.getSource(LINE_SOURCE)) map.addSource(LINE_SOURCE, {type: 'geojson', data: empty(), tolerance: 0.6});
  if (!map.getSource(END_SOURCE)) map.addSource(END_SOURCE, {type: 'geojson', data: empty()});
  if (!map.getSource(CURSOR_SOURCE)) map.addSource(CURSOR_SOURCE, {type: 'geojson', data: empty()});
  const add = layer => { if (!map.getLayer(layer.id)) map.addLayer(layer); };
  add({id: 'mr-ride-casing', type: 'line', source: LINE_SOURCE, layout: {'line-join': 'round', 'line-cap': 'round'},
    paint: {'line-color': '#0A0F12', 'line-width': 6, 'line-opacity': 0.55}});
  // one solid line per activity type (recorded and estimated alike), colours shared with the charts and time ratio
  add({id: 'mr-ride-line', type: 'line', source: LINE_SOURCE, filter: ['!=', ['get', 'estimated'], true],
    layout: {'line-join': 'round', 'line-cap': 'round'}, paint: {'line-color': colorMatch(), 'line-width': 3.2}});
  // Estimated sections use the same solid colour; the readout identifies inferred positions.
  add({id: 'mr-ride-est', type: 'line', source: LINE_SOURCE, filter: ['==', ['get', 'estimated'], true],
    paint: {'line-color': colorMatch(), 'line-width': 3}});
  add({id: 'mr-ride-hit', type: 'line', source: LINE_SOURCE, paint: {'line-color': '#000', 'line-opacity': 0, 'line-width': 18}}); // easy tapping
  add({id: 'mr-ride-end', type: 'circle', source: END_SOURCE,
    paint: {'circle-radius': 5, 'circle-color': ['get', 'color'], 'circle-stroke-color': '#0F1418', 'circle-stroke-width': 2}});
  add({id: 'mr-ride-cursor', type: 'circle', source: CURSOR_SOURCE,
    paint: {'circle-radius': 6, 'circle-color': '#F8FAFC', 'circle-stroke-color': '#0F1418', 'circle-stroke-width': 2.5}});
}

const lineFeature = line => ({type: 'Feature', properties: {type: line.type, t0: line.t0 ?? null, t1: line.t1 ?? null, estimated: Boolean(line.estimated)},
  geometry: {type: 'LineString', coordinates: line.coords}});
function setLines() {
  const lines = [...(wanted.route?.lines || []), ...(wanted.range ? [] : wanted.extras || [])];
  map.getSource(LINE_SOURCE)?.setData({type: 'FeatureCollection', features: lines.map(lineFeature)});
  lineCount = lines.length;
  lineTypes = [...new Set(lines.map(line => line.type))];
}

// Estimated lift rides drawn along their registered lift lines (added once the lift data is loaded; camera unchanged).
export function setExtras(activityId, extras) {
  if (!wanted || wanted.activity.id !== activityId) return;
  wanted.extras = extras;
  if (map && ready) setLines();
}

// The place of the charts' cursor time on the map (a recorded fix only); null hides it.
export function setCursor(lngLat) {
  if (!map || !ready) return;
  cursorShown = Boolean(lngLat);
  map.getSource(CURSOR_SOURCE)?.setData(lngLat ? {type: 'FeatureCollection', features: [{type: 'Feature', properties: {}, geometry: {type: 'Point', coordinates: lngLat}}]} : empty());
}
export function setSelectHandler(handler) { onSelect = handler; }
export function camera() {
  if (!map) return null;
  const center = map.getCenter();
  return {center: [center.lng, center.lat], zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch()};
}
export function restoreCamera(view) {
  if (map && view) map.jumpTo({...view, duration: 0});
}

function apply({animate = false} = {}) {
  if (!map || !ready || !wanted) return;
  if (appliedKey !== wanted.key) {
    const route = routeFeatures(wanted.activity, {range: wanted.range});
    wanted.route = route;
    setLines();
    setCursor(null);
    map.getSource(END_SOURCE)?.setData(route ? {type: 'FeatureCollection', features: [
      {type: 'Feature', properties: {color: '#10B981'}, geometry: {type: 'Point', coordinates: route.start}},
      {type: 'Feature', properties: {color: '#38BDF8'}, geometry: {type: 'Point', coordinates: route.end}}]} : empty());
    appliedKey = wanted.key;
    wanted.bounds = route?.bounds || null;
    wanted.bearing = autoBearing(wanted.activity, wanted.range);
  }
  fit({animate});
}

// Auto bearing of the shown points (map-auto-bearing.js): the route's highest ground at the top of the screen. Applied
// only by fit() (entry, slot change, the fit button); the chart cursor / map taps never move the camera. 0 = old default.
function autoBearing(activity, range) {
  const calc = typeof window !== 'undefined' ? window.PowderlineAutoBearing : null;
  if (!calc) return 0;
  const points = range ? (activity.tracks[range.trackIndex]?.points || []).slice(range.start, range.end + 1)
    : activity.tracks.flatMap(track => track.points);
  return calc.elevationBearing(points)?.bearing ?? 0;
}

// The whole shown route inside the map box, tilted like the main map's 3D view.
export function fit({animate = false} = {}) {
  if (!map || !wanted?.bounds) return;
  map.resize();
  const [[west, south], [east, north]] = wanted.bounds;
  const box = host.getBoundingClientRect();
  const pad = Math.max(16, Math.min(40, Math.round(Math.min(box.width, box.height) * 0.12)));
  try {
    map.fitBounds([[west, south], [east, north]], {padding: pad, pitch: 50, bearing: wanted.bearing ?? 0, maxZoom: 16, duration: animate ? 600 : 0});
  } catch { /* zero-size container (hidden): fitted again on the next show() */ }
}

// Only the GPS route: the Winter style's own slope layers (and lift / slope layers of a stored offline style) are hidden,
// and the imported Standard basemap's transit / aerialway labels are switched off. The style itself is not changed.
function hideMapLiftsAndSlopes() {
  for (const layer of map.getStyle()?.layers || []) {
    if (layer.id.startsWith('mr-ride-')) continue;
    if (/ski-run|piste|aerialway|ski-lift|lift-|-lift/i.test(`${layer.id} ${layer['source-layer'] || ''}`)) {
      try { map.setLayoutProperty(layer.id, 'visibility', 'none'); hiddenLayers.push(layer.id); } catch { /* imported layer */ }
    }
  }
  try { map.setConfigProperty('basemap', 'showTransitLabels', false); } catch { /* no Standard basemap import */ }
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
    hideMapLiftsAndSlopes();
    addLayers();
    map.on('click', 'mr-ride-hit', event => { const feature = event.features?.[0]; if (feature && onSelect) onSelect(feature.properties); });
    map.on('mouseenter', 'mr-ride-hit', () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'mr-ride-hit', () => { map.getCanvas().style.cursor = ''; });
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
  wanted = changed ? {activity, range, key, extras: wanted?.activity?.id === activity.id ? wanted.extras : null} : wanted;
  if (ready) changed ? apply() : moved ? fit() : map.resize();
  return true;
}

export function park() {
  if (!host || !parking) return;
  try { map?.stop(); } catch { /* no active camera animation */ }
  parking.appendChild(host);
}

export function destroy() {
  try { map?.remove(); } catch { /* already gone */ }
  map = null; host = null; ready = false; wanted = null; appliedKey = null;
}
