// Terrain analysis for the online map (PC web / PWA / Android WebView):
//   경사도와 사면 방향을 DEM 기반 반투명 colour image로 표시한다. 두 분석 레이어는 동시에 표시하지 않는다.
// DEM: AWS Open Data Terrain Tiles (terrarium PNG, free, no key) — the same public DEM the offline download already uses.
// The region bbox is mosaicked at the highest zoom that stays within MAX_TILES tiles (z14 ≈ 7 m/px at 43°N), the gradient
// is computed in the browser (Horn 3×3) and added to the existing map object as an image source, so it drapes on 3D
// terrain. No server, no paid API.
(function (root) {
  'use strict';

  const DEM_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
  const SOURCE = 'powderline-terrain-analysis', LAYER = 'powderline-terrain-analysis';
  const ASPECT_SOURCE = 'powderline-terrain-aspect', ASPECT_LAYER = 'powderline-terrain-aspect';
  const MAX_Z = 14, MIN_Z = 10, MAX_TILES = 36, TILE = 256;
  const SLOPE_OPACITY = 0.55, ASPECT_OPACITY = 0.48;
  const FLAT_DEG = 5; // 평탄 지역은 사면 방향을 표시하지 않는다.

  // Downhill bearing, clockwise from north. The half-sector offset makes each colour cover ±22.5°.
  const ASPECT = [
    { label: '북', short: 'N', hex: '#2563EB', rgb: [37, 99, 235] },
    { label: '북동', short: 'NE', hex: '#06B6D4', rgb: [6, 182, 212] },
    { label: '동', short: 'E', hex: '#22C55E', rgb: [34, 197, 94] },
    { label: '남동', short: 'SE', hex: '#84CC16', rgb: [132, 204, 22] },
    { label: '남', short: 'S', hex: '#FACC15', rgb: [250, 204, 21] },
    { label: '남서', short: 'SW', hex: '#F97316', rgb: [249, 115, 22] },
    { label: '서', short: 'W', hex: '#EF4444', rgb: [239, 68, 68] },
    { label: '북서', short: 'NW', hex: '#A855F7', rgb: [168, 85, 247] }
  ];

  // Slope classes (°). Below 10° nothing is drawn so the base map stays readable.
  const SLOPE = [
    { from: 10, label: '10–20°', rgb: [74, 222, 128] },
    { from: 20, label: '20–30°', rgb: [250, 204, 21] },
    { from: 30, label: '30–35°', rgb: [249, 115, 22] },
    { from: 35, label: '35–40°', rgb: [239, 68, 68] },
    { from: 40, label: '40°+', rgb: [168, 85, 247] }
  ];

  const lng2x = (lng, z) => (lng + 180) / 360 * 2 ** z;
  const lat2y = (lat, z) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z; };
  const x2lng = (x, z) => x / 2 ** z * 360 - 180;
  const y2lat = (y, z) => 180 / Math.PI * Math.atan(Math.sinh(Math.PI - 2 * Math.PI * y / 2 ** z));
  const deg = rad => rad * 180 / Math.PI;
  const aspectIndex = (gx, gy) => Math.floor((((deg(Math.atan2(-gx, gy)) + 360) % 360) + 22.5) / 45) % ASPECT.length;

  function grid(bbox) {
    for (let z = MAX_Z; z >= MIN_Z; z--) {
      const x0 = Math.floor(lng2x(bbox[0], z)), x1 = Math.floor(lng2x(bbox[2], z));
      const y0 = Math.floor(lat2y(bbox[3], z)), y1 = Math.floor(lat2y(bbox[1], z));
      if ((x1 - x0 + 1) * (y1 - y0 + 1) <= MAX_TILES || z === MIN_Z) return { z, x0, x1, y0, y1 };
    }
  }

  async function loadTile(z, x, y) {
    try {
      const res = await fetch(DEM_URL.replace('{z}', z).replace('{x}', x).replace('{y}', y), { mode: 'cors' });
      if (!res.ok) return null;
      return await createImageBitmap(await res.blob());
    } catch { return null; }
  }

  // Gradient for every DEM pixel: gx = rise per metre towards east, gy = rise per metre towards south.
  async function analyse(bbox) {
    const g = grid(bbox), nx = g.x1 - g.x0 + 1, ny = g.y1 - g.y0 + 1, w = nx * TILE, h = ny * TILE;
    const jobs = [];
    for (let ty = 0; ty < ny; ty++) for (let tx = 0; tx < nx; tx++) jobs.push(loadTile(g.z, g.x0 + tx, g.y0 + ty).then(img => ({ img, tx, ty })));
    const tiles = await Promise.all(jobs);
    if (!tiles.some(t => t.img)) throw new Error('dem-unavailable');
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    for (const t of tiles) if (t.img) { ctx.drawImage(t.img, t.tx * TILE, t.ty * TILE); t.img.close?.(); }
    const px = ctx.getImageData(0, 0, w, h).data;
    const elev = new Float32Array(w * h);
    for (let i = 0, p = 0; i < elev.length; i++, p += 4) elev[i] = px[p + 3] ? px[p] * 256 + px[p + 1] + px[p + 2] / 256 - 32768 : NaN;
    const gx = new Float32Array(w * h), gy = new Float32Array(w * h);
    const at = (x, y) => elev[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
    for (let y = 0; y < h; y++) {
      const lat = y2lat(g.y0 + (y + 0.5) / TILE, g.z);
      const m = 40075016.686 * Math.cos(lat * Math.PI / 180) / (TILE * 2 ** g.z); // ground metres per pixel
      for (let x = 0; x < w; x++) {
        const a = at(x - 1, y - 1), b = at(x, y - 1), c = at(x + 1, y - 1), d = at(x - 1, y), f = at(x + 1, y), gg = at(x - 1, y + 1), hh = at(x, y + 1), ii = at(x + 1, y + 1);
        const i = y * w + x;
        gx[i] = ((c + 2 * f + ii) - (a + 2 * d + gg)) / (8 * m);
        gy[i] = ((gg + 2 * hh + ii) - (a + 2 * b + c)) / (8 * m);
      }
    }
    const lngAt = x => x2lng(g.x0 + x / TILE, g.z), latAt = y => y2lat(g.y0 + y / TILE, g.z);
    const corners = [[lngAt(0), latAt(0)], [lngAt(w), latAt(0)], [lngAt(w), latAt(h)], [lngAt(0), latAt(h)]];
    const metres = 40075016.686 * Math.cos((bbox[1] + bbox[3]) / 2 * Math.PI / 180) / (TILE * 2 ** g.z);
    return { w, h, gx, gy, corners, lngAt, latAt, zoom: g.z, metres };
  }

  function colourSlope(r) {
    const canvas = document.createElement('canvas');
    canvas.width = r.w; canvas.height = r.h;
    const ctx = canvas.getContext('2d'), img = ctx.createImageData(r.w, r.h), out = img.data;
    for (let i = 0, p = 0; i < r.gx.length; i++, p += 4) {
      const s = deg(Math.atan(Math.hypot(r.gx[i], r.gy[i])));
      if (!Number.isFinite(s)) continue;
      let rgb = null;
      for (let k = SLOPE.length - 1; k >= 0; k--) if (s >= SLOPE[k].from) { rgb = SLOPE[k].rgb; break; }
      if (!rgb) continue;
      out[p] = rgb[0]; out[p + 1] = rgb[1]; out[p + 2] = rgb[2]; out[p + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(URL.createObjectURL(b)) : reject(new Error('encode'))), 'image/png'));
  }

  // Continuous per-pixel aspect raster. Adjacent pixels in the same 45° sector share exactly one fixed colour.
  function colourAspect(r) {
    const canvas = document.createElement('canvas');
    canvas.width = r.w; canvas.height = r.h;
    const ctx = canvas.getContext('2d'), img = ctx.createImageData(r.w, r.h), out = img.data;
    for (let i = 0, p = 0; i < r.gx.length; i++, p += 4) {
      const gx = r.gx[i], gy = r.gy[i];
      if (!Number.isFinite(gx) || !Number.isFinite(gy)) continue;
      const slope = deg(Math.atan(Math.hypot(gx, gy)));
      if (slope < FLAT_DEG) continue;
      // Downhill = −gradient: east component −gx, north component +gy (gy is rise towards south).
      const rgb = ASPECT[aspectIndex(gx, gy)].rgb;
      out[p] = rgb[0]; out[p + 1] = rgb[1]; out[p + 2] = rgb[2]; out[p + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(URL.createObjectURL(b)) : reject(new Error('encode'))), 'image/png'));
  }

  function legendHtml(on, r, status, open) {
    let title = '', bar = '', items = '', note = '';
    if (on.slope) {
      const step = 100 / SLOPE.length;
      title = '경사도';
      bar = SLOPE.map((c, i) => `rgb(${c.rgb.join(',')}) ${(i * step).toFixed(1)}% ${((i + 1) * step).toFixed(1)}%`).join(',');
      items = SLOPE.map(c => `<span class="terrain-legend-item"><i style="background:rgb(${c.rgb.join(',')})"></i>${c.label}</span>`).join('');
      note = `10° 미만 표시 안 함${r ? ` · DEM ${Math.round(r.metres)} m/px` : ''}`;
    } else if (on.aspect) {
      const step = 100 / ASPECT.length;
      title = '사면 방향';
      bar = ASPECT.map((c, i) => `${c.hex} ${(i * step).toFixed(1)}% ${((i + 1) * step).toFixed(1)}%`).join(',');
      items = ASPECT.map(c => `<span class="terrain-legend-item" title="${c.label}"><i style="background:${c.hex}"></i>${c.short}</span>`).join('');
      note = `내리막 방향 · 5° 미만 투명${r ? ` · DEM ${Math.round(r.metres)} m/px` : ''}`;
    }
    let html = title ? `<button type="button" class="terrain-legend-head" data-terrain-legend-toggle aria-expanded="${open}">
        <span class="terrain-legend-title">${title}</span>
        <span class="terrain-legend-bar" style="background:linear-gradient(90deg,${bar})" aria-hidden="true"></span>
        <span class="material-symbols-outlined terrain-legend-chevron" aria-hidden="true">expand_more</span></button>
      <div class="terrain-legend-body"${open ? '' : ' hidden'}>
        <div class="terrain-legend-items${on.aspect ? ' is-aspect' : ''}">${items}</div>
        <div class="terrain-legend-note">${note}</div></div>` : '';
    if (status) html += `<div class="terrain-legend-status">${status}</div>`;
    return html;
  }

  function create(map, options = {}) {
    const analyses = new Map();    // region key -> Promise<analysis>
    const slopeImages = new Map(); // region key -> Promise<blob url>
    const aspectImages = new Map();// region key -> Promise<blob url>
    let on = { slope: false, aspect: false }, token = 0, legendOpen = false, legendArgs = null; // legend starts collapsed
    const shown = { slope: '', aspect: '' };
    const shownUrls = { slope: '', aspect: '' };
    const legend = document.createElement('div');
    legend.className = 'terrain-legend';
    legend.hidden = true;
    legend.setAttribute('aria-live', 'polite');
    legend.addEventListener('click', event => {
      if (!event.target.closest('[data-terrain-legend-toggle]')) return;
      legendOpen = !legendOpen;
      if (legendArgs) setLegend(...legendArgs);
    });
    map.getContainer().appendChild(legend);

    // Keep the legend 10 px below the visible top course card. Measuring the live boxes avoids overlap when the
    // viewport, font metrics, safe area or translated mobile layout changes.
    function visibleAnchor(selectors) {
      for (const selector of selectors) {
        const el = document.querySelector(selector);
        if (!el || el.hidden || getComputedStyle(el).display === 'none' || getComputedStyle(el).visibility === 'hidden') continue;
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) return el;
      }
      return null;
    }
    function positionLegend() {
      const container = map.getContainer(), mapRect = container.getBoundingClientRect();
      const anchor = visibleAnchor(['.mobile-hud-course-banner', '.map-topbar']);
      const top = anchor ? anchor.getBoundingClientRect().bottom - mapRect.top + 10 : 12;
      legend.style.top = `${Math.max(10, Math.round(top))}px`;
    }
    const legendResize = typeof ResizeObserver === 'function' ? new ResizeObserver(positionLegend) : null;
    legendResize?.observe(map.getContainer());
    const courseCard = document.querySelector('.mobile-hud-course-banner');
    if (courseCard) legendResize?.observe(courseCard);
    window.addEventListener('resize', positionLegend, { passive: true });
    positionLegend();

    function remember(cache, key, value, limit) {
      cache.set(key, value);
      while (cache.size > limit) {
        const [oldKey, old] = cache.entries().next().value;
        cache.delete(oldKey);
        if (cache === slopeImages || cache === aspectImages) old.then(url => {
          if (url !== shownUrls.slope && url !== shownUrls.aspect) URL.revokeObjectURL(url);
        }).catch(() => {});
      }
    }
    function drop(layer, source, kind) {
      try { if (map.getLayer(layer)) map.removeLayer(layer); if (map.getSource(source)) map.removeSource(source); } catch { /* style switching */ }
      shown[kind] = '';
    }
    const overlayIndex = layers => layers.findIndex(l => l.id === (options.firstOverlayLayer || 'ski-runs'));
    // Analysis colour: below contours / labels and always below ski runs, lifts and routes.
    function analysisPlacement() {
      const layers = map.getStyle()?.layers || [];
      const end = overlayIndex(layers);
      const base = (end >= 0 ? layers.slice(0, end) : layers).filter(l => l.id !== LAYER && l.id !== ASPECT_LAYER);
      const hit = base.find(l => /contour/i.test(l.id)) || base.find(l => l.type === 'symbol');
      if (hit) return { before: hit.id };
      if ((map.getSlots?.() || []).includes('middle')) return { slot: 'middle' };
      return { before: end >= 0 ? layers[end].id : undefined };
    }
    function retryWhenIdle() { map.once('idle', () => { void refresh(); }); }
    function showAnalysis(kind, key, url, r) {
      const source = kind === 'slope' ? SOURCE : ASPECT_SOURCE;
      const layerId = kind === 'slope' ? LAYER : ASPECT_LAYER;
      const opacity = kind === 'slope' ? SLOPE_OPACITY : ASPECT_OPACITY;
      if (map.getSource(source) && shown[kind] === key && shownUrls[kind] === url) return;
      drop(layerId, source, kind);
      try {
        map.addSource(source, { type: 'image', url, coordinates: r.corners });
        const where = analysisPlacement(), layer = { id: layerId, type: 'raster', source, paint: { 'raster-opacity': opacity, 'raster-fade-duration': 0 } };
        if (where.slot) layer.slot = where.slot;
        map.addLayer(layer, where.before);
        shown[kind] = key; shownUrls[kind] = url;
      } catch { drop(layerId, source, kind); retryWhenIdle(); }
    }
    // setLegend(null) hides it.
    function setLegend(state, r, status = '') {
      const any = Boolean(state && (state.slope || state.aspect));
      legendArgs = any ? [state, r, status] : null;
      legend.hidden = !any;
      legend.classList.toggle('is-open', Boolean(any && legendOpen));
      legend.innerHTML = any ? legendHtml(state, r, status, legendOpen) : '';
      positionLegend();
    }

    async function refresh() {
      const my = ++token, want = { ...on }; // fixed for this run: a later change starts a new run
      const region = options.getRegion?.();
      const available = options.isAvailable ? options.isAvailable() : true;
      if (!want.slope) drop(LAYER, SOURCE, 'slope');
      if (!want.aspect) drop(ASPECT_LAYER, ASPECT_SOURCE, 'aspect');
      if (!(want.slope || want.aspect) || !available || !region?.bbox) {
        drop(LAYER, SOURCE, 'slope'); drop(ASPECT_LAYER, ASPECT_SOURCE, 'aspect'); setLegend(null); return;
      }
      const key = `${region.id}|${region.bbox.map(v => v.toFixed(4)).join(',')}`;
      if (!analyses.has(key)) remember(analyses, key, analyse(region.bbox), 2);
      if ((want.slope && shown.slope !== key) || (want.aspect && shown.aspect !== key)) setLegend(want, null, '지형 분석 중…');
      try {
        const r = await analyses.get(key);
        if (my !== token) return;
        if (want.slope) {
          if (!slopeImages.has(key)) remember(slopeImages, key, colourSlope(r), 3);
          const url = await slopeImages.get(key);
          if (my !== token) return;
          showAnalysis('slope', key, url, r);
        }
        if (want.aspect) {
          if (!aspectImages.has(key)) remember(aspectImages, key, colourAspect(r), 3);
          const url = await aspectImages.get(key);
          if (my !== token) return;
          showAnalysis('aspect', key, url, r);
        }
        setLegend(want, r);
      } catch (error) {
        if (my !== token) return;
        analyses.delete(key); slopeImages.delete(key); aspectImages.delete(key);
        drop(LAYER, SOURCE, 'slope'); drop(ASPECT_LAYER, ASPECT_SOURCE, 'aspect');
        setLegend(want, null, '지형 데이터를 불러오지 못했습니다.');
        console.warn('Terrain analysis:', error);
      }
    }

    return {
      setLayers(next) {
        const requested = { slope: Boolean(next?.slope), aspect: Boolean(next?.aspect) };
        const previousMode = on.aspect ? 'aspect' : on.slope ? 'slope' : '';
        // When both checkboxes arrive checked, the newly enabled mode wins. Rendering always remains exclusive.
        if (requested.slope && requested.aspect) on = !on.slope ? { slope: true, aspect: false } : { slope: false, aspect: true };
        else on = requested;
        const nextMode = on.aspect ? 'aspect' : on.slope ? 'slope' : '';
        if (nextMode !== previousMode) legendOpen = false;
        return refresh();
      },
      getLayers: () => ({ ...on }),
      refresh
    };
  }

  root.PowderlineTerrain = { create, _test: { grid, lng2x, lat2y, x2lng, y2lat, SLOPE, ASPECT, FLAT_DEG, aspectIndex, colourAspect, legendHtml } };
})(window);
