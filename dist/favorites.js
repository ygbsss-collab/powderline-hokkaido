// Powderline favourites (PWA / Android, later PC web): data + account sync + popup (Stitch "POWDERLINE 즐겨찾기 UI 디자인").
// One record per region and account: {region_id, is_favorite, updated_at, dirty}. A removed favourite stays as
// is_favorite:false so an offline removal is not undone by another device (last write wins per region).
// Device copy: localStorage powderline.favorites.v1.<userId>; server: public.merge_user_favorites (RLS: own rows only).
// app.js passes the hooks (init) and the signed-in account (setAccount); weather values come from PowderlineWeather.favoriteDays.
(root => {
  'use strict';
  const PREFIX = 'powderline.favorites.v1.';

  // ---- data (also used by scripts/test-favorites.mjs) ----
  const ms = v => { const t = Date.parse(v || ''); return Number.isFinite(t) ? t : 0; };
  // Newer updated_at wins per region; a tie keeps the local record.
  function merge(local, server) {
    const out = new Map(local.map(r => [r.region_id, r]));
    for (const s of server) {
      const l = out.get(s.region_id);
      if (!l || ms(s.updated_at) > ms(l.updated_at)) out.set(s.region_id, {region_id: s.region_id, is_favorite: Boolean(s.is_favorite), updated_at: s.updated_at, dirty: false});
    }
    return [...out.values()];
  }
  const favoriteIds = list => list.filter(r => r.is_favorite)
    .sort((a, b) => ms(a.updated_at) - ms(b.updated_at) || a.region_id.localeCompare(b.region_id)).map(r => r.region_id);
  // Ski condition score (0-100, never shown) at the selected altitude; both tabs sort by it, highest first.
  //   next 48 h snowfall 35: 0 cm -> 0, >= 30 cm -> 35 (linear)    past 48 h snowfall 25: 0 cm -> 0, >= 30 cm -> 25
  //   rain 20: past + next 48 h, 0 mm -> 20, >= 20 mm -> 0          wind 15: current, <= 5 m/s -> 15, >= 15 m/s -> 0
  //   temperature 5: current, <= -3 °C -> 5, >= +3 °C -> 0
  // Any of these values missing -> null (listed last).
  const fin = v => typeof v === 'number' && Number.isFinite(v);
  const part = (v, from, to) => Math.max(0, Math.min(1, (v - from) / (to - from)));
  function score(s) {
    if (!s || ![s.next?.snow, s.past?.snow, s.next?.rain, s.past?.rain, s.wind, s.temp].every(fin)) return null;
    return 35 * part(s.next.snow, 0, 30) + 25 * part(s.past.snow, 0, 30) + 20 * (1 - part(s.past.rain + s.next.rain, 0, 20))
      + 15 * (1 - part(s.wind, 5, 15)) + 5 * (1 - part(s.temp, -3, 3));
  }
  function byScore(rows) {
    const v = r => (fin(r.score) ? r.score : -1);
    return [...rows].sort((a, b) => v(b) - v(a)); // stable: ties keep the list order
  }

  let userId = '', records = [], hooks = null, syncing = null, again = false, serverMissing = false;
  const read = id => {
    try {
      const v = JSON.parse(root.localStorage.getItem(PREFIX + id) || 'null');
      return Array.isArray(v?.items) ? v.items.filter(r => r?.region_id) : [];
    } catch { return []; }
  };
  const save = (id, items) => {
    try { root.localStorage.setItem(PREFIX + id, JSON.stringify({v: 1, items})); } catch (e) { console.warn('Favorites cache write failed:', e); }
  };
  const isFavorite = id => records.some(r => r.region_id === id && r.is_favorite);
  function setFavorite(id, on) {
    if (!userId || !id) return false;
    const old = records.find(r => r.region_id === id);
    const at = new Date(Math.max(Date.now(), old ? ms(old.updated_at) + 1 : 0)).toISOString();
    records = [...records.filter(r => r.region_id !== id), {region_id: id, is_favorite: on, updated_at: at, dirty: true}];
    save(userId, records);
    render();
    void sync();
    return true;
  }
  // Called by app.js whenever the account / client may have changed. Records are shown only to their own account.
  function setAccount(id) {
    id = id || '';
    if (id !== userId) { userId = id; records = id ? read(id) : []; serverMissing = false; render(); }
    if (id) void sync();
  }
  // Signed out: synced records leave the device; unsynced changes stay under their account and are sent at its next login.
  function forget(id) {
    if (!id) return;
    const left = (id === userId ? records : read(id)).filter(r => r.dirty);
    if (left.length) save(id, left);
    else { try { root.localStorage.removeItem(PREFIX + id); } catch { /* storage unavailable */ } }
    if (id === userId) { userId = ''; records = []; render(); }
  }
  async function syncOnce() {
    const client = hooks?.client?.(), id = userId;
    if (!client || !id || serverMissing || root.navigator?.onLine === false) return;
    const sent = records.filter(r => r.dirty).slice(0, 200);
    try {
      const {data, error} = await client.rpc('merge_user_favorites',
        {p_items: sent.map(({region_id, is_favorite, updated_at}) => ({region_id, is_favorite, updated_at}))});
      if (id !== userId) return; // account changed meanwhile
      if (error) {
        if (['PGRST202', '42883', '42P01'].includes(error.code)) serverMissing = true; // not installed: device copy only
        return;
      }
      // Changes made during the request stay; everything else is what the server holds now.
      const done = new Set(sent.map(r => `${r.region_id}|${r.updated_at}`));
      records = merge(records.filter(r => r.dirty && !done.has(`${r.region_id}|${r.updated_at}`)), Array.isArray(data) ? data : []);
      save(id, records);
      render();
    } catch (e) { console.warn('Favorites sync failed:', e?.message || e); }
  }
  function sync() {
    if (syncing) { again = true; return syncing; }
    syncing = (async () => { do { again = false; await syncOnce(); } while (again); })().finally(() => { syncing = null; });
    return syncing;
  }

  // ---- UI ----
  const STAR = 'M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z';
  const STAR_LINE = 'm22 9.24-7.19-.62L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21 12 17.27 18.18 21l-1.63-7.03zM12 15.4l-3.76 2.27 1-4.28-3.32-2.88 4.38-.38L12 6.1l1.71 4.04 4.38.38-3.32 2.88 1 4.28z';
  const star = (on, size) => `<svg class="fav-star" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${on ? STAR : STAR_LINE}"/></svg>`;
  const el = id => root.document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));
  const COUNTRY = {KR: '한국', JP: '일본'};
  let tab = 'resorts', weatherToken = 0;
  const isOpen = () => Boolean(el('favoritesModal') && !el('favoritesModal').hidden);
  // Star buttons name the select they belong to (data-fav-star-for): home #homeRegionSelect, PC sidebar #region.
  const valueOf = selectId => el(selectId)?.value || '';
  let opener = null;
  const shown = () => favoriteIds(records).filter(id => hooks.region(id));
  const country = id => COUNTRY[hooks.country(id)] || '기타';
  // Card marked in each tab: none on a fresh open; set by 지도 보기 / 날씨 상세보기 (never taken from the home selection).
  let marked = {resorts: '', weather: ''}, returnTo = null, keep = null;
  const current = (which, id) => (id && marked[which] === id ? ' fav-current' : '');

  const emptyHtml = () => `<div class="fav-empty">${star(false, 32)}<h2>등록된 스키장이 없습니다</h2><p>스키장 선택 박스의 별 아이콘을 눌러 자주 가는 스키장을 즐겨찾기에 추가해 보세요.</p></div>`;
  // Card bottom: three equal cells (현재 / 과거 2일 / 향후 2일), fixed lines so every card has the same size.
  const icon = n => `<span class="material-symbols-outlined" aria-hidden="true">${n}</span>`;
  const amount = (v, unit) => `${v >= 10 ? Math.round(v) : Math.round(v * 10) / 10}${unit}`;
  const amountLine = (v, sym, unit, cls) => (!fin(v) ? `<span class="fav-v none">-</span>`
    : `<span class="fav-v ${v >= 0.05 ? cls : 'none'}">${icon(sym)}${v >= 0.05 ? amount(v, unit) : `0${unit}`}</span>`);
  const windowCell = (label, w) => `<span class="fav-cell2"><span class="fav-k">${label}</span>${amountLine(w?.snow, 'ac_unit', 'cm', 'snow')}${amountLine(w?.rain, 'water_drop', 'mm', 'rain')}</span>`;
  function cellsHtml(s) {
    const now = `<span class="fav-cell2"><span class="fav-k">현재</span>`
      + `<span class="fav-v${fin(s?.temp) ? '' : ' none'}">${s?.icon ? icon(s.icon) : ''}${fin(s?.temp) ? `${Math.round(s.temp)}°C` : '-'}</span>`
      + `<span class="fav-v${fin(s?.wind) ? '' : ' none'}">${icon('air')}${fin(s?.wind) ? `${s.wind.toFixed(1)}m/s` : '-'}</span></span>`;
    return `<span class="fav-cells2">${now}${windowCell('과거 2일', s?.past)}${windowCell('향후 2일', s?.next)}</span>`;
  }
  function resortHtml(r) {
    const id = r.id, name = esc(hooks.region(id).label);
    return `<li class="fav-row${current('resorts', id)}"><span class="fav-pick"><span class="fav-name">${name}</span></span>
      <button type="button" class="fav-map" data-fav-map="${esc(id)}">지도 보기</button>${cellsHtml(r.summary)}</li>`;
  }
  // Rows of both tabs: day cards + summary at one altitude, with the score.
  const loadRows = (ids, point) => Promise.all(ids.map(async id => {
    let s = null;
    try { s = await root.PowderlineWeather?.favoriteDays?.(id, point); } catch { /* shown as - / 데이터 없음 */ }
    return {...s, id, score: score(s?.summary)};
  }));
  let resortToken = 0;
  async function renderResorts(ids) {
    const token = ++resortToken;
    const rows = await loadRows(ids, alt);
    if (token !== resortToken || !isOpen()) return;
    const list = el('favPanelResorts'), top = list.scrollTop;
    list.innerHTML = `<ul class="fav-list">${byScore(rows).filter(r => hooks.region(r.id)).map(resortHtml).join('')}</ul>`;
    list.scrollTop = keep ? keep.resorts : top;
    keep = null;
  }
  // Weather tab: one altitude for every region (하단 / 중단 / 상단, first 상단); the day cards are the detail page's own.
  const ALTS = [['base', '하단'], ['mid', '중단'], ['summit', '상단']];
  let alt = 'summit', daysScroll = null;
  const meters = v => (typeof v === 'number' && Number.isFinite(v) ? `${Math.round(v).toLocaleString('en-US')}m` : '--');
  const altText = r => (!r.point ? '고도 데이터 없음' : `${r.center ? '대표 지점' : ALTS.find(a => a[0] === r.point)[1]} ${meters(r.elevation)}`);
  const altHtml = () => {
    const i = ALTS.findIndex(a => a[0] === alt);
    return `<div class="fav-alt"><div class="fav-alt-head"><span>고도 선택</span><b>${ALTS[i][1]}</b></div>
      <div class="wx-slider-row"><div class="wx-slider-track"><div class="wx-slider-fill" style="width:${i * 50}%;background-size:${i ? 20000 / (i * 100) : 100}% 100%"></div></div>
      <input id="favAltRange" class="altitude-range-slider" type="range" min="0" max="2" step="1" value="${i}" aria-label="고도 선택" aria-valuetext="${ALTS[i][1]}"></div>
      </div>`;
  };
  const weatherHtml = r => `<article class="fav-wx${current('weather', r.id)}"><div class="fav-wx-head"><span><span class="fav-name">${esc(hooks.region(r.id).label)}</span><span class="fav-wx-alt">${altText(r)}</span></span>
    <button type="button" class="fav-detail" data-fav-detail="${esc(r.id)}">날씨 상세보기</button></div>
    ${r.cards?.length ? `<div class="wx-days">${r.cards.join('')}</div>` : '<p class="fav-wx-empty">데이터 없음</p>'}</article>`;
  // Every region's day strip scrolls together (same dates in the same columns).
  function syncStrips(panel) {
    const strips = [...panel.querySelectorAll('.wx-days')];
    if (!strips.length) return;
    if (daysScroll == null) { // first view: today at the left edge, as on the detail page
      const s = strips[0], today = s.querySelector('.wx-day[aria-pressed="true"]');
      daysScroll = today ? Math.max(0, today.offsetLeft - s.offsetLeft - 16) : 0;
    }
    // PC: one shared horizontal scrollbar under the list (hidden elsewhere by .fav-pc-only), mapped by ratio.
    const bar = panel.querySelector('.fav-wx-hbar'), inner = bar?.firstElementChild;
    const stripMax = () => Math.max(0, strips[0].scrollWidth - strips[0].clientWidth);
    const barMax = () => (bar ? Math.max(0, bar.scrollWidth - bar.clientWidth) : 0);
    let fromBar = false;
    const toBar = () => {
      if (!bar || !bar.clientWidth) return;
      inner.style.width = `${Math.round(bar.clientWidth * strips[0].scrollWidth / Math.max(1, strips[0].clientWidth))}px`;
      const v = stripMax() ? Math.round(daysScroll / stripMax() * barMax()) : 0;
      if (Math.abs(bar.scrollLeft - v) > 1) bar.scrollLeft = v;
    };
    for (const s of strips) {
      s.scrollLeft = daysScroll;
      s.addEventListener('scroll', () => {
        daysScroll = s.scrollLeft;
        for (const o of strips) if (o !== s && o.scrollLeft !== daysScroll) o.scrollLeft = daysScroll;
        if (!fromBar) toBar();
      }, {passive: true});
    }
    if (!bar) return;
    bar.addEventListener('scroll', () => {
      if (!barMax()) return;
      const v = Math.round(bar.scrollLeft / barMax() * stripMax());
      if (Math.abs(v - daysScroll) <= 1) return;
      daysScroll = v;
      fromBar = true;
      for (const o of strips) o.scrollLeft = v;
      requestAnimationFrame(() => { fromBar = false; });
    }, {passive: true});
    toBar();
    new ResizeObserver(toBar).observe(bar);
  }

  function render() {
    if (!hooks || !root.document) return;
    for (const btn of root.document.querySelectorAll('[data-fav-star-for]')) {
      const id = valueOf(btn.dataset.favStarFor), on = isFavorite(id);
      btn.disabled = !id || !userId;
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('aria-label', on ? '즐겨찾기 해제' : '즐겨찾기 등록');
      btn.innerHTML = star(on, 19);
    }
    if (isOpen()) renderModal();
  }
  function renderModal() {
    const ids = shown();
    root.document.querySelectorAll('#favoritesModal [data-fav-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.favTab === tab)));
    const list = el('favPanelResorts'), weather = el('favPanelWeather');
    list.hidden = tab !== 'resorts';
    weather.hidden = tab !== 'weather';
    if (!ids.length) { weatherToken++; list.innerHTML = weather.innerHTML = emptyHtml(); return; }
    if (tab === 'weather') void renderWeather(ids);
    else void renderResorts(ids);
  }
  // Rows sorted by the selected altitude's next-24 h snowfall (no data last); re-sorted on every altitude change.
  async function renderWeather(ids) {
    const token = ++weatherToken;
    const rows = await loadRows(ids, alt);
    if (token !== weatherToken || !isOpen()) return;
    const panel = el('favPanelWeather');
    const top = panel.querySelector('.fav-wx-list')?.scrollTop || 0; // altitude change: the list stays where it was
    panel.innerHTML = `${altHtml()}<div class="fav-wx-list">${byScore(rows).filter(r => hooks.region(r.id)).map(weatherHtml).join('')}</div>
      <div class="fav-wx-hbar fav-pc-only" aria-label="날짜 가로 스크롤"><div></div></div>`;
    syncStrips(panel);
    panel.querySelector('.fav-wx-list').scrollTop = keep ? keep.weather : top;
    keep = null;
  }
  function onAltInput(event) {
    if (event.target.id !== 'favAltRange') return;
    const next = ALTS[Number(event.target.value)]?.[0];
    if (!next || next === alt) return;
    alt = next;
    void renderWeather(shown());
  }
  function open() {
    const modal = el('favoritesModal');
    if (!modal || !modal.hidden) return;
    if (returnTo) { resume(); return; } // PC: back from the map (지도 보기) through the list button
    tab = 'resorts';
    alt = 'summit';
    daysScroll = null;
    marked = {resorts: '', weather: ''};
    returnTo = keep = null;
    modal.hidden = false;
    renderModal();
    el('favoritesCloseBtn')?.focus({preventScroll: true});
    void sync();
  }
  function close() {
    const modal = el('favoritesModal');
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    weatherToken++;
    el('favPanelWeather').innerHTML = '';
    (opener || el('homeFavoritesOpenBtn'))?.focus?.({preventScroll: true});
  }
  function onClick(event) {
    const t = event.target;
    if (t === el('favoritesModal') || t.closest('#favoritesCloseBtn')) { close(); return; }
    const d = t.closest('[data-fav-tab],[data-fav-map],[data-fav-remove],[data-fav-detail]')?.dataset;
    if (!d) return;
    if (d.favTab) { tab = d.favTab; renderModal(); return; }
    if (d.favRemove) { setFavorite(d.favRemove, false); return; }
    // 지도 보기 / 날씨 상세보기: the card is marked and the popup comes back (same tab, marking, altitude, scroll) on back.
    const id = d.favMap || d.favDetail;
    marked[tab] = id;
    keep = {resorts: el('favPanelResorts').scrollTop, weather: el('favPanelWeather').querySelector('.fav-wx-list')?.scrollTop || 0};
    returnTo = d.favMap ? 'map' : 'weather';
    close();
    if (hooks.select(id) === false) { returnTo = keep = null; return; }
    if (d.favMap) hooks.openMap();
    else if ((hooks.openDetail?.(id) ?? (root.PowderlineWeather?.open?.(), root.PowderlineWeather?.isOpen?.())) !== true) {
      returnTo = keep = null;
    }
  }
  const returnsFrom = kind => returnTo === kind;
  function resume() {
    const modal = el('favoritesModal');
    if (!returnTo || !modal) return false;
    returnTo = null;
    modal.hidden = false;
    renderModal();
    el('favoritesCloseBtn')?.focus({preventScroll: true});
    return true;
  }
  function init(h) {
    hooks = h;
    const doc = root.document;
    doc.addEventListener('click', e => {
      const starBtn = e.target.closest?.('[data-fav-star-for]');
      if (starBtn) { const id = valueOf(starBtn.dataset.favStarFor); if (id) setFavorite(id, !isFavorite(id)); return; }
      const openBtn = e.target.closest?.('[data-fav-open]');
      if (openBtn) { opener = openBtn; open(); }
    });
    el('favoritesModal')?.addEventListener('click', onClick);
    el('favoritesModal')?.addEventListener('input', onAltInput);
    doc.addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen()) close(); });
    // Weather detail closed (back button / gesture / ESC): back to the weather tab. Deferred so the same ESC / back
    // event does not also close the popup again.
    doc.addEventListener('powderline:weather-closed', () => { if (returnTo === 'weather') setTimeout(resume, 0); });
    // Left the map some other way than back (menu, another screen): no return any more.
    new MutationObserver(() => { if (returnTo === 'map' && doc.body.dataset.mobileView !== 'map') returnTo = keep = null; })
      .observe(doc.body, {attributes: true, attributeFilter: ['data-mobile-view']});
    root.addEventListener('online', () => void sync());
    doc.addEventListener('visibilitychange', () => { if (doc.visibilityState === 'visible') void sync(); });
    render();
  }

  root.PowderlineFavorites = {init, setAccount, forget, render, close, resume, returnsFrom, isFavorite, setFavorite, sync,
    list: () => favoriteIds(records), _test: {merge, favoriteIds, byScore, score, setHooks: h => { hooks = h; }, records: () => records}};
})(typeof window !== 'undefined' ? window : globalThis);
