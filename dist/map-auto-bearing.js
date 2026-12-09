// Auto bearing (2026-12-07): the camera bearing that puts the higher ground at the top of the screen and the lower
// ground at the bottom. One calculation for every map (main map regions / courses, admin route preview, MY RIDE).
// Mapbox bearing B = the compass direction shown at the top of the screen, so B = azimuth from the low area to the high
// area. Points are [lng, lat, elevationM] (or {lng, lat, ele | elevation | elevationM | z}). null = keep the default.
(function (root) {
  'use strict';
  const M_PER_DEG_LAT = 110540, M_PER_DEG_LNG = 111320;
  const finite = value => value != null && value !== '' && Number.isFinite(Number(value));
  function toPoint(p) {
    if (Array.isArray(p)) return finite(p[0]) && finite(p[1]) && finite(p[2]) ? [Number(p[0]), Number(p[1]), Number(p[2])] : null;
    if (!p || typeof p !== 'object') return null;
    const lng = p.lng ?? p.lon, z = [p.ele, p.elevation, p.elevationM, p.z].find(finite);
    return finite(lng) && finite(p.lat) && z != null ? [Number(lng), Number(p.lat), Number(z)] : null;
  }
  const normalize = b => { const v = ((b % 360) + 540) % 360 - 180; return Math.round((v === -180 ? 180 : v) * 10) / 10; };
  // Azimuth (clockwise from north, degrees) and ground distance (m) from a to b; local flat-earth approximation.
  function azimuth(a, b) {
    const cos = Math.cos(((a[1] + b[1]) / 2) * Math.PI / 180);
    const dx = (b[0] - a[0]) * M_PER_DEG_LNG * cos, dy = (b[1] - a[1]) * M_PER_DEG_LAT;
    return {bearing: normalize(Math.atan2(dx, dy) * 180 / Math.PI), distanceM: Math.hypot(dx, dy)};
  }
  const centroid = list => [0, 1, 2].map(i => list.reduce((sum, p) => sum + p[i], 0) / list.length);
  // Highest vs lowest ground: the centroid of the top `share` of points against the bottom `share` (at least one point
  // each, so a short track uses its single highest and lowest fix; a larger share damps GPS / DEM spikes).
  // minRiseM: smaller elevation differences keep the default; minSpanM: high and low almost above each other too.
  function elevationBearing(points, {share = 0.05, minRiseM = 30, minSpanM = 80} = {}) {
    const list = (points || []).map(toPoint).filter(Boolean);
    if (list.length < 2) return null;
    list.sort((a, b) => a[2] - b[2]);
    const k = Math.max(1, Math.min(Math.floor(list.length / 2), Math.round(list.length * share)));
    const low = centroid(list.slice(0, k)), high = centroid(list.slice(-k));
    const riseM = high[2] - low[2];
    if (!(riseM >= minRiseM)) return null;
    const {bearing, distanceM} = azimuth(low, high);
    if (!(distanceM >= minSpanM)) return null;
    return {bearing, riseM: Math.round(riseM), spanM: Math.round(distanceM), high, low, count: list.length};
  }
  const nearKm = (p, center, km) => !center || azimuth(center, p).distanceM <= km * 1000;
  // Lift / run / station vertices with elevation from POWDERLINE ski data (OpenSkiData GeoJSON). Only the resort around
  // `center` (radiusKm) when it has enough points, so a far neighbouring ski area in the same region does not decide.
  function skiDataPoints(geojson, {center = null, radiusKm = 4, minPoints = 20} = {}) {
    const all = [];
    const take = coords => { for (const c of coords) { const p = toPoint(c); if (p) all.push(p); } };
    for (const f of geojson?.features || []) {
      const g = f?.geometry;
      if (!g) continue;
      if (g.type === 'Point') take([g.coordinates]);
      else if (g.type === 'LineString') take(g.coordinates);
      else if (g.type === 'MultiLineString' || g.type === 'Polygon') g.coordinates.forEach(take);
      else if (g.type === 'MultiPolygon') g.coordinates.forEach(poly => poly.forEach(take));
    }
    const near = center ? all.filter(p => nearKm(p, center, radiusKm)) : all;
    return near.length >= minPoints ? near : all;
  }
  // DEM samples (Mapbox terrain must be on and its tiles loaded): a grid around `center`, or along `coords`.
  // Unloaded tiles return null and are skipped; too few samples -> null bearing -> default kept.
  function demGrid(map, center, {radiusM = 2500, steps = 9} = {}) {
    if (!map?.queryTerrainElevation || !center) return [];
    const out = [], cos = Math.cos(center[1] * Math.PI / 180);
    for (let i = 0; i < steps; i++) for (let j = 0; j < steps; j++) {
      const dx = (i / (steps - 1) * 2 - 1) * radiusM, dy = (j / (steps - 1) * 2 - 1) * radiusM;
      const lng = center[0] + dx / (M_PER_DEG_LNG * cos), lat = center[1] + dy / M_PER_DEG_LAT;
      let z = null;
      try { z = map.queryTerrainElevation([lng, lat], {exaggerated: false}); } catch { z = null; }
      if (finite(z)) out.push([lng, lat, Number(z)]);
    }
    return out;
  }
  function demAlong(map, coords, {max = 80} = {}) {
    if (!map?.queryTerrainElevation || !coords?.length) return [];
    const step = Math.max(1, Math.ceil(coords.length / max)), out = [];
    for (let i = 0; i < coords.length; i += step) {
      const c = coords[i];
      let z = null;
      try { z = map.queryTerrainElevation([c[0], c[1]], {exaggerated: false}); } catch { z = null; }
      if (finite(z)) out.push([c[0], c[1], Number(z)]);
    }
    return out;
  }
  // Check: with map bearing B, how far "up the screen" the high point lies from the low point (1 = straight up).
  function screenUp(bearing, high, low) {
    const a = azimuth(low, high).bearing;
    return Math.cos((a - bearing) * Math.PI / 180);
  }
  const api = {elevationBearing, skiDataPoints, demGrid, demAlong, azimuth, screenUp, normalize};
  root.PowderlineAutoBearing = api;
})(typeof window !== 'undefined' ? window : globalThis);
