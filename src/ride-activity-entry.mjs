import {convertRideFile, RideImportError} from '../dist/ride-activity-import.mjs';
import {listRideActivities, getRideActivity, getRideActivityByFingerprint, fingerprintFile, saveRideActivity} from '../dist/ride-activity-store.mjs';
import {saveRideOnRecording} from '../dist/ride-on-activity.mjs';
import {analyzeAndSaveRideActivity, analyzeRideActivity, loadLiftReference, RIDE_ANALYSIS_VERSION} from '../dist/ride-activity-analysis.mjs';
import * as V from '../dist/ride-activity-view.mjs';
import * as RideMap from './ride-activity-map.mjs';

// ---- ①~④ pipeline (unchanged behaviour) ----
const needsAnalysis = activity => Boolean(activity)
  && !(activity.summary?.analysisVersion === RIDE_ANALYSIS_VERSION && activity.summary.liftReferenceStatus !== 'unavailable');

async function analyzeLocally(activity) {
  if (!needsAnalysis(activity)) return null;
  try { return await analyzeAndSaveRideActivity(activity.id); }
  catch (error) { console.warn('RideActivity analysis deferred:', error); return null; }
}

async function saveAndAnalyzeRideOn(recording, details) {
  const result = await saveRideOnRecording(recording, details);
  await analyzeLocally(result.activity);
  invalidate();
  return result;
}

// ---- MY RIDE screens (Stitch: 1 account entry, 2 list, 10 import, 3 details) ----
const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const icon = (name, extra = '') => `<span class="material-symbols-outlined${extra ? ` ${extra}` : ''}" aria-hidden="true">${name}</span>`;
const val = (value, unit) => value == null ? '<span class="mr-na">—</span>' : `${esc(value)}${unit ? `<small>${esc(unit)}</small>` : ''}`;
const MAX_FILE_BYTES = 100 * 1024 * 1024;

const ALL_FILTERS = () => ({query: '', order: 'desc', year: 'all'});
const state = {view: 'list', activities: null, detailId: null, filters: ALL_FILTERS(),
  pending: null, importing: false, returnFocus: null, sizes: new Map(), runModal: null, chart: null};
let screen = null;

function invalidate() { state.activities = null; if (screen && !screen.hidden) void render({focus: false}); else void refreshEntry(); }

async function loadActivities() {
  if (!state.activities) state.activities = await listRideActivities();
  return state.activities;
}

function sizeOf(activity) {
  const key = `${activity.id}:${activity.summary?.analysisVersion ?? 0}:${activity.name}`;
  if (!state.sizes.has(key)) state.sizes.set(key, V.approxBytes(activity) ?? 0);
  return state.sizes.get(key);
}

async function refreshEntry() {
  const cards = document.querySelectorAll('[data-mr-entry]');
  if (!cards.length) return;
  let count = '—', bytes = '—';
  try {
    const list = await loadActivities();
    count = `${list.length}개`;
    bytes = V.formatBytes(list.reduce((sum, a) => sum + sizeOf(a), 0));
  } catch { /* storage unavailable: keep dashes */ }
  cards.forEach(card => {
    card.querySelector('[data-mr-count]').textContent = count;
    card.querySelector('[data-mr-bytes]').textContent = bytes;
  });
}

// ---- shared pieces ----
// No back button of its own: POWDERLINE's back (phone / browser back -> app.js -> handleBack, Esc) is the only back.
function header({kicker, title, actions = ''}) {
  return `<header class="mr-header"><div class="mr-header-in">
    <div class="mr-header-left"><div><span class="mr-kicker">${esc(kicker)}</span><h1 id="mrTitle" class="mr-title" tabindex="-1">${esc(title)}</h1></div></div>
    <div class="mr-header-right">${actions}</div></div></header>`;
}
// Features of later steps: visible as in Stitch, but disabled and labelled "준비 중" (never pretend to work).
const soon = (label, iconName) => `<button type="button" class="mr-round mr-soon" disabled aria-disabled="true" title="${esc(label)} · 다음 단계에서 제공" aria-label="${esc(label)} (준비 중)">${icon(iconName)}</button>`;

function routeSvg(activity, {w = 320, h = 180, cls = 'mr-route', label = 'GPS 경로'} = {}) {
  const g = V.routeGeometry(activity, {w, h});
  if (!g) return `<div class="${cls} mr-route-empty">${icon('location_off')}<span>표시할 GPS 좌표가 없습니다</span></div>`;
  const lines = g.lines.map(line => {
    const style = V.SEGMENT_STYLE[line.type] || {color: '#38BDF8', dash: null};
    const width = line.type === 'RUN' || line.type == null ? 3 : 2.2;
    return `<polyline points="${line.coords.map(c => c.join(',')).join(' ')}" stroke="${style.color}" stroke-width="${width}"${style.dash ? ` stroke-dasharray="${style.dash}"` : ''} fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  }).join('');
  const dot = (p, color) => p ? `<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="${color}" stroke="#0F1418" stroke-width="2"/>` : '';
  return `<svg class="${cls}" viewBox="0 0 ${g.w} ${g.h}" role="img" aria-label="${esc(activity.name)} ${esc(label)}">${lines}${dot(g.end, '#38BDF8')}${dot(g.start, '#10B981')}</svg>`;
}

function legend(activity) {
  if (!activity.segments.length || !V.hasTime(activity)) return '';
  const counts = V.segmentCounts(activity);
  const types = V.SEGMENT_ORDER.filter(t => counts[t] || t === 'RUN' || t === 'LIFT');
  return `<div class="mr-legend">${types.map(t => `<span><i style="background:${V.SEGMENT_STYLE[t].color}"></i>${V.SEGMENT_STYLE[t].label}</span>`).join('')}</div>`;
}

// Elevation / speed charts on one real-time axis [x0, x1] (recorded time): a pointer on either moves the cursor on both.
// Lines break at GPS gaps / pauses (gapBefore) and at missing values; nothing is interpolated.
function chart(series, key, color, x0, x1, {fill = false} = {}) {
  if (series.filter(p => p[key] != null).length < 2) return '<div class="mr-chart-empty">데이터 없음</div>';
  let y0 = Infinity, y1 = -Infinity;
  for (const p of series) if (p[key] != null) { y0 = Math.min(y0, p[key]); y1 = Math.max(y1, p[key]); }
  if (y1 - y0 < 1) { y0 -= 1; y1 += 1; }
  const X = x => ((x - x0) / Math.max(x1 - x0, 1) * 300).toFixed(1), Y = y => (86 - (y - y0) / (y1 - y0) * 78).toFixed(1);
  const parts = []; let cur = [];
  for (const p of series) {
    if (p.gapBefore || p[key] == null) { if (cur.length > 1) parts.push(cur); cur = []; }
    if (p[key] != null) cur.push([X(p.x), Y(p[key])]);
  }
  if (cur.length > 1) parts.push(cur);
  const areas = fill ? parts.map(c => `<path d="M${c[0][0]},90 L${c.map(q => q.join(',')).join(' L')} L${c.at(-1)[0]},90 Z" fill="${color}" fill-opacity="0.14"/>`).join('') : '';
  return `<div class="mr-chart-box" data-chart="${key}"><svg viewBox="0 0 300 90" class="mr-chart" preserveAspectRatio="none" aria-hidden="true">${areas}${parts.map(c =>
    `<polyline points="${c.map(q => q.join(',')).join(' ')}" stroke="${color}" stroke-width="2" fill="none" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`).join('')}</svg>
    <i class="mr-cursor" hidden></i></div>`;
}

// ---- 2. list ----
function rideCard(activity) {
  const s = activity.summary || {};
  const resort = V.resortOf(activity);
  const status = activity.analysisState === 'MISSING_TIME' ? '<span class="mr-badge">시각 정보 없음</span>'
    : needsAnalysis(activity) ? '<span class="mr-badge">분석 대기</span>' : '';
  return `<button type="button" class="mr-card mr-ride-card" data-action="open-detail" data-id="${esc(activity.id)}">
    <div class="mr-ride-thumb">${routeSvg(activity, {w: 320, h: 160, cls: 'mr-thumb-svg'})}
      <div class="mr-thumb-tags"><span class="mr-source ${V.isExternal(activity) ? 'mr-source-ext' : ''}">${esc(V.sourceLabel(activity))}</span>${status}</div>
      <span class="mr-thumb-note">GPS 경로 썸네일</span></div>
    <div class="mr-ride-body">
      <div><div class="mr-ride-meta"><span class="mr-resort">${esc(resort?.name || '위치 미확인')}</span><span class="mr-date">${V.dateLabel(activity)}</span></div>
      <h3 class="mr-ride-name">${esc(activity.name)}</h3></div>
      <div class="mr-ride-stats">
        <div><span>활주 거리</span><b>${val(V.km(s.runDistanceM), 'km')}</b></div>
        <div><span>최고 속도</span><b>${val(V.kmh(s.maxSpeedMps), 'km/h')}</b></div>
        <div><span>하강 고도</span><b class="mr-accent">${val(V.whole(s.descentM), 'm')}</b></div>
        <div><span>라이딩</span><b>${val(s.rideCount, '회')}</b></div>
      </div></div></button>`;
}

function listView(all) {
  const f = state.filters;
  const years = V.yearsOf(all);
  if (f.year !== 'all' && !years.includes(Number(f.year))) f.year = 'all'; // the last record of that year was deleted
  const shown = V.filterActivities(all, f); // search covers season ("25/26"), date, resort and title
  const stats = V.seasonStats(shown);
  const isAll = !f.query.trim() && f.order === 'desc' && f.year === 'all';
  const scope = f.query.trim() ? `검색 결과 ${shown.length}건` : f.year !== 'all' ? `${f.year}년 ${shown.length}건` : `전체 ${all.length}건`;
  return `${header({kicker: 'MY RIDE', title: '내 라이딩 기록'})}
  <main class="mr-main">
    <section class="mr-card mr-stats-compact">
      <div class="mr-row"><div class="mr-h2">${icon('analytics', 'mr-accent')}<h2>누적 통계</h2><span class="mr-scope">${scope}</span></div>
        <div class="mr-filter">${years.length ? `<label class="mr-year${f.year !== 'all' ? ' is-on' : ''}"><select data-input="year" aria-label="연도 선택">
          <option value="all"${f.year === 'all' ? ' selected' : ''}>연도</option>${years.map(y => `<option value="${y}"${String(y) === String(f.year) ? ' selected' : ''}>${y}년</option>`).join('')}
        </select>${icon('expand_more')}</label>` : ''}
        <button type="button" class="mr-chip ${isAll ? 'is-on' : ''}" aria-pressed="${isAll}" data-action="all">전체</button></div></div>
      <div class="mr-stat-row">
        <div><span>라이딩 일수</span><b>${val(stats.days, '일')}</b></div>
        <div><span>활주 거리</span><b class="mr-accent">${val(V.km(stats.runDistanceM), 'km')}</b></div>
        <div><span>하강 고도</span><b>${val(V.whole(stats.descentM), 'm')}</b></div>
        <div><span>라이딩 횟수</span><b>${val(stats.rideCount, '회')}</b></div>
      </div>
    </section>
    <section class="mr-card mr-pad mr-import-banner">
      <div class="mr-banner-text"><div class="mr-icon-box">${icon('upload_file')}</div>
        <div><h3>외부 GPS 기록 가져오기</h3><p>FIT · TCX · GPX 파일을 불러와 RIDE ON 기록과 동일하게 분석합니다.</p></div></div>
      <button type="button" class="mr-btn mr-btn-primary" data-action="open-import">${icon('add')}<span>파일 가져오기</span></button>
    </section>
    ${!all.length ? `<section class="mr-card mr-empty">
      <div class="mr-empty-icon">${icon('route')}</div>
      <h3>아직 저장된 라이딩 기록이 없습니다</h3>
      <p>슬로프에서 RIDE ON으로 직접 기록하거나, GPS 워치·타 앱의 FIT, TCX, GPX 파일을 가져와 상세 분석을 시작하세요.</p>
      <button type="button" class="mr-btn mr-btn-primary" data-action="open-import">${icon('upload_file')}<span>외부 GPS 기록 가져오기</span></button>
    </section>` : `<section class="mr-controls">
      <div class="mr-search-row">
        <label class="mr-search">${icon('search')}<input type="search" data-input="query" value="${esc(f.query)}" placeholder="시즌(25/26), 날짜, 스키장명, 제목 검색" aria-label="라이딩 기록 검색"></label>
        <button type="button" class="mr-tool" data-action="sort">${icon('swap_vert', 'mr-accent')}<span>${f.order === 'desc' ? '최신순' : '오래된 순'}</span></button>
      </div>
    </section>
    <section class="mr-ride-grid" aria-live="polite">${shown.length ? shown.map(rideCard).join('') : '<p class="mr-none">조건에 맞는 기록이 없습니다.</p>'}</section>`}
  </main>`;
}

// ---- 10. import ----
function importView() {
  const p = state.pending;
  let preview = '';
  if (p?.error) preview = `<section class="mr-card mr-pad mr-alert" role="alert">${icon('error', 'mr-err')}<div><b>${esc(p.fileName)}</b><p>${esc(p.error)}</p></div></section>`;
  else if (p?.busy) preview = `<section class="mr-card mr-pad mr-alert" role="status">${icon('progress_activity', 'mr-spin mr-accent')}<div><b>${esc(p.fileName)}</b><p>${esc(p.busy)}</p></div></section>`;
  else if (p?.duplicate) preview = `<section class="mr-card mr-pad mr-alert" role="status">${icon('info', 'mr-accent')}<div><b>${esc(p.fileName)}</b><p>이미 가져온 파일입니다. (${esc(p.duplicate.name)})</p>
      <button type="button" class="mr-link" data-action="open-detail" data-id="${esc(p.duplicate.id)}">기존 기록 열기</button></div></section>`;
  else if (p?.activity) {
    const a = p.activity, s = a.summary || {}, resort = V.resortOf(a);
    preview = `<section class="mr-card mr-pad mr-stack mr-preview">
      <div class="mr-row"><div class="mr-file">${icon('check_circle', 'mr-ok')}<span>${esc(p.fileName)}</span></div><span class="mr-mono">${V.formatBytes(p.fileBytes)}</span></div>
      <div class="mr-sub mr-pad-sm mr-stack-sm">
        <div class="mr-row"><span class="mr-label mr-accent">${resort ? `${esc(resort.name)} · 날짜 자동 인식됨` : '스키장 미인식 · 날짜 자동 인식됨'}</span><span class="mr-mono mr-warn">외부 GPS</span></div>
        <label class="mr-field"><span>자동 생성된 라이딩 제목 (수정 가능)</span><input type="text" data-input="title" maxlength="80" value="${esc(p.title)}"></label>
        <span class="mr-small">${V.dateLabel(a, {weekday: true})} · GPS ${V.pointCount(a).toLocaleString('ko-KR')}점</span>
      </div>
      ${a.analysisState !== 'READY' ? `<p class="mr-note">${icon('schedule')}시각 정보가 없는 기록입니다. 전체 경로 표시만 지원하며 통계·구간 분석은 제공되지 않습니다.</p>` : ''}
      <div class="mr-stat-grid">
        <div class="mr-stat"><span>활주 거리</span><b class="mr-accent">${val(V.km(s.runDistanceM), 'km')}</b></div>
        <div class="mr-stat"><span>최고 속도</span><b>${val(V.kmh(s.maxSpeedMps), 'km/h')}</b></div>
        <div class="mr-stat"><span>하강 고도</span><b>${val(V.whole(s.descentM), 'm')}</b></div>
        <div class="mr-stat"><span>라이딩 횟수</span><b>${val(s.rideCount, '회')}</b></div>
      </div>
      <div class="mr-sub mr-preview-route">${routeSvg(a, {w: 320, h: 150})}${legend(a)}</div>
    </section>`;
  }
  const canSave = Boolean(p?.activity) && !state.importing;
  return `${header({kicker: 'IMPORT GPS RIDE', title: '외부 GPS 기록 가져오기'})}
  <main class="mr-main mr-main-dock">
    <section class="mr-card mr-pad mr-stack">
      <div class="mr-row"><h2 class="mr-h2-text">표준 GPS 파일 선택</h2><span class="mr-mono mr-accent">FIT · TCX · GPX</span></div>
      <label class="mr-drop${state.importing ? ' is-disabled' : ''}">
        <input type="file" accept=".fit,.tcx,.gpx" class="mr-sr" data-input="file" ${state.importing || p?.busy ? 'disabled' : ''}>
        <span class="mr-drop-icon">${icon('upload_file')}</span>
        <b>기기에서 GPS 파일 선택하기</b>
        <span>특정 워치 제조사나 앱에 종속되지 않으며, 모든 표준 FIT, TCX, GPX 파일을 지원합니다. (최대 100 MB)</span>
      </label>
    </section>
    ${preview}
    <section class="mr-card-low mr-pad mr-info">${icon('layers', 'mr-accent')}
      <div><b>RIDE ON 기록과 동일한 통합 관리</b>
      <p>가져온 외부 GPS 기록은 이 기기 내부(IndexedDB)에만 저장되며, RIDE ON 직접 기록과 동일하게 구간 분석과 상세 통계를 제공합니다. 3D 리플레이, 사진 앨범, SNS 공유 카드는 다음 단계에서 제공됩니다.</p></div>
    </section>
  </main>
  <footer class="mr-dock mr-dock-2">
    <button type="button" class="mr-btn mr-btn-ghost" data-action="back" ${state.importing ? 'disabled' : ''}>취소</button>
    <button type="button" class="mr-btn mr-btn-primary" data-action="save-import" ${canSave ? '' : 'disabled'}>${state.importing ? '저장 중…' : 'MY RIDE에 저장'}</button>
  </footer>`;
}

// ---- 3. details ----
// Derived per-ride data (per-run statistics, chart series) is computed once per ride + analysis version: re-renders,
// the run modal and the map reuse it instead of re-reading every GPS point.
const derivedCache = new Map();
function derived(a) {
  const key = `${a.id}:${a.summary?.analysisVersion ?? 0}:${a.segments.length}`;
  if (!derivedCache.has(key)) {
    if (derivedCache.size > 4) derivedCache.delete(derivedCache.keys().next().value);
    derivedCache.set(key, {runs: V.runList(a), series: V.telemetrySeries(a, {maxPoints: 600})});
  }
  return derivedCache.get(key);
}

function detailView(a) {
  const s = a.summary || {};
  const resort = V.resortOf(a);
  const untimed = a.analysisState !== 'READY';
  const range = V.elevationRange(a);
  const hr = V.heartRate(a);
  const shares = V.timeShares(a.summary);
  const {runs, series} = derived(a);
  const xs = series.map(p => p.x);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  state.chart = untimed || !series.length ? null : {series, x0, x1};
  const openRun = state.runModal != null ? runs[state.runModal] : null;
  const stat = (label, value, cls = '', hl = false) => `<div class="mr-stat${hl ? ' mr-stat-hl' : ''}"><span>${label}</span><b class="${cls}">${value}</b></div>`;
  const time = ms => esc(V.formatDuration(ms));
  const notice = untimed ? `<p class="mr-note">${icon('schedule')}시각 정보가 없는 기록입니다. 전체 경로 표시만 지원하며 통계·구간 분석·리플레이는 제공되지 않습니다.</p>`
    : needsAnalysis(a) ? `<p class="mr-note">${icon('progress_activity', 'mr-spin')}구간 분석 중입니다…</p>`
    : s.liftReferenceStatus && s.liftReferenceStatus !== 'available' ? `<p class="mr-note">${icon('info')}리프트 데이터가 없는 지역이라 리프트는 이동 패턴으로만 구분했습니다.</p>` : '';
  return `${header({kicker: 'RIDE DETAILS', title: '라이딩 상세 분석',
    actions: `<button type="button" class="mr-pill mr-soon" disabled aria-disabled="true" title="편집 · 다음 단계에서 제공">${icon('edit')}<span>편집</span></button>${soon('기록 관리 메뉴', 'more_vert')}`})}
  <main class="mr-main mr-main-dock">
    <section class="mr-card mr-hero-lite">
      <div class="mr-row"><div class="mr-ride-meta"><span class="mr-resort">${esc(resort?.name || '위치 미확인')}</span><span class="mr-date">${V.dateLabel(a, {weekday: true})}</span></div>
        <span class="mr-source ${V.isExternal(a) ? 'mr-source-ext' : ''}">${a.source.format === 'RIDE_ON' ? 'RIDE ON' : esc(V.sourceLabel(a))}</span></div>
      <h2>${esc(a.name)}</h2>
      ${untimed ? '' : `<div class="mr-key-stats">
        <div><span>활주 거리</span><b class="mr-accent">${val(V.km(s.runDistanceM), 'km')}</b></div>
        <div><span>최고 고도</span><b>${val(V.whole(s.highestElevationM), 'm')}</b></div>
        <div><span>최고 속도</span><b>${val(V.kmh(s.maxSpeedMps), 'km/h')}</b></div>
        <div><span>라이딩</span><b>${val(s.rideCount, '회')}</b></div>
        <div><span>하이크업</span><b class="mr-ok">${esc(V.formatShortDuration(s.ascentDurationMs))}</b></div>
      </div>`}
    </section>
    ${notice}
    <section class="mr-card mr-map-card">
      <div class="mr-card-head"><div class="mr-h2">${icon('terrain', 'mr-accent')}<h3>GPS 경로</h3></div>${legend(a)}</div>
      <div class="mr-map-slot" data-map-slot="ride">${routeSvg(a, {w: 400, h: 240})}</div>
      <div class="mr-map-foot"><span class="mr-chip-mono">${range ? `PEAK ${V.whole(range.max)}m → BASE ${V.whole(range.min)}m` : '고도 정보 없음'}</span>
        <button type="button" class="mr-tool" data-action="map-fit" title="기록 전체가 보이도록 지도 위치 초기화">${icon('fit_screen', 'mr-accent')}<span>전체 보기</span></button>
        <button type="button" class="mr-btn mr-btn-primary mr-soon" disabled aria-disabled="true" title="3D 리플레이 · 다음 단계에서 제공">${icon('play_arrow', 'mr-fill')}<span>리플레이 준비 중</span></button></div>
    </section>
    ${untimed ? '' : `<section class="mr-card mr-pad mr-stack">
      <div class="mr-row"><h3 class="mr-h2-text">라이딩 통계 (TELEMETRY)</h3>${hr ? '<span class="mr-label mr-ok">심박 데이터 기록됨</span>' : ''}</div>
      <div class="mr-stat-grid mr-stat-4">
        ${stat('총 이동 거리', val(V.km(s.totalDistanceM), 'km'), 'mr-mid')}
        ${stat('실제 활주 거리', val(V.km(s.runDistanceM), 'km'), 'mr-mid mr-accent', true)}
        ${stat('최고 속도', val(V.kmh(s.maxSpeedMps), 'km/h'), 'mr-mid')}
        ${stat('평균 활주 속도', val(V.kmh(s.averageRunSpeedMps), 'km/h'), 'mr-mid')}
        ${stat('누적 하강 고도', val(V.whole(s.descentM), 'm'), 'mr-mid mr-accent')}
        ${stat('최고 고도', val(V.whole(s.highestElevationM), 'm'), 'mr-mid')}
        ${stat('라이딩 횟수', val(s.rideCount, '회'), 'mr-mid')}
        ${stat('리프트 탑승 횟수', val(s.liftCount, '회'), 'mr-mid mr-warn')}
        ${stat('전체 이용 시간', time(s.totalElapsedMs), 'mr-time')}
        ${stat('실제 활주 시간', time(s.runDurationMs), 'mr-time mr-accent')}
        ${stat('리프트 탑승 시간', time(s.liftDurationMs), 'mr-time mr-warn')}
        ${stat('하이크업 시간', time(s.ascentDurationMs), 'mr-time mr-ok')}
        ${stat('정지 및 휴식 시간', time(s.stopDurationMs), 'mr-time mr-muted')}
        ${stat('미분류 시간', time(s.unknownDurationMs), 'mr-time mr-unknown')}
        ${stat('일시정지 시간', time(s.pauseDurationMs), 'mr-time mr-muted')}
        ${stat('GPS 단절 시간', time(s.gpsGapDurationMs), 'mr-time mr-gap')}
      </div>
      ${hr ? `<div class="mr-sub mr-pad-sm mr-row"><div class="mr-h2">${icon('favorite', 'mr-err mr-fill')}<div><b class="mr-block">심박수 (HEART RATE)</b><span class="mr-small">기록 파일의 심박 데이터</span></div></div>
        <div class="mr-right"><b class="mr-block">평균 ${hr.avg} bpm</b><span class="mr-small">최대 ${hr.max} bpm</span></div></div>` : ''}
    </section>
    <section class="mr-card mr-pad mr-stack-lg">
      <div><div class="mr-row"><h3 class="mr-h2-text">시간 비율 분석</h3><span class="mr-mono">${shares ? `TOTAL ${V.formatShortDuration(shares.total)}` : ''}</span></div>
        ${shares ? `<div class="mr-ratio">${shares.items.filter(i => i.ms > 0).map(i => `<div style="width:${i.pct}%;background:${V.SEGMENT_STYLE[i.type].color}" title="${V.SEGMENT_STYLE[i.type].label} ${i.pct}%"></div>`).join('')}</div>
        <div class="mr-ratio-legend">${shares.items.filter(i => i.ms > 0).map(i => `<span><i style="background:${V.SEGMENT_STYLE[i.type].color}"></i>${V.SEGMENT_STYLE[i.type].label} ${i.pct}%</span>`).join('')}</div>`
        : '<p class="mr-small">구간 분석 결과가 없습니다.</p>'}</div>
      <div class="mr-readout" data-readout aria-live="polite">그래프를 터치하거나 드래그하면 시각별 고도와 속도를 표시합니다.</div>
      <div class="mr-chart-grid">
        <div class="mr-sub mr-pad-sm"><div class="mr-row"><b>고도 변화 그래프</b><span class="mr-mono mr-accent">${range ? `${V.whole(range.min)}m – ${V.whole(range.max)}m` : '—'}</span></div>${chart(series, 'elevation', '#38BDF8', x0, x1, {fill: true})}</div>
        <div class="mr-sub mr-pad-sm"><div class="mr-row"><b>속도 변화 그래프</b><span class="mr-mono mr-ok">${s.maxSpeedMps != null ? `MAX ${V.kmh(s.maxSpeedMps)} km/h` : '—'}</span></div>${chart(series, 'speed', '#10B981', x0, x1)}</div>
      </div>
    </section>
    <section class="mr-card mr-pad mr-stack">
      <div class="mr-row"><h3 class="mr-h2-text">개별 라이딩 구간 (RUNS)</h3><span class="mr-mono">총 ${runs.length}개 구간</span></div>
      <div class="mr-runs">${runs.length ? runs.map((r, i) => `<button type="button" class="mr-sub mr-pad-sm mr-row mr-run-item" data-action="open-run" data-run="${i}" aria-haspopup="dialog">
        <div class="mr-h2"><span class="mr-run-no">R${r.index}</span><div><b class="mr-block">${r.startedAt ? `${new Date(r.startedAt).toTimeString().slice(0, 5)} 출발` : `활주 ${r.index}`}</b>
          <span class="mr-small">거리 ${V.km(r.distanceM) ?? '—'}km · 하강 ${V.whole(r.dropM) ?? '—'}m · ${V.formatDuration(r.durationMs)}</span></div></div>
        <div class="mr-right"><b class="mr-accent mr-block">${V.kmh(r.maxSpeedMps) ?? '—'} km/h</b><span class="mr-small">최고 속도</span></div></button>`).join('')
        : '<p class="mr-small">분석된 활주 구간이 없습니다.</p>'}</div>
    </section>`}
    <section class="mr-card mr-pad mr-stack-sm">
      <div class="mr-row"><h3 class="mr-h2-text">라이딩 메모</h3><button type="button" class="mr-link mr-soon" disabled aria-disabled="true" title="메모 수정 · 다음 단계에서 제공">메모 수정 (준비 중)</button></div>
      <p class="mr-small">등록된 메모가 없습니다.</p>
    </section>
  </main>
  <footer class="mr-dock mr-dock-4">
    ${[['photo_library', '사진 앨범'], ['edit_note', '라이딩 메모'], ['3d_rotation', '3D 리플레이'], ['share', 'SNS 공유']].map(([i, l]) =>
      `<button type="button" class="mr-dock-item mr-soon" disabled aria-disabled="true" title="${l} · 다음 단계에서 제공">${icon(i)}<span>${l}</span><small>준비 중</small></button>`).join('')}
  </footer>
  ${openRun ? runModal(openRun) : ''}`;
}

// 4:05 / 1:02:30 (no leading zero hour) so a duration fits a small tile.
const compactDuration = ms => {
  if (ms == null || !Number.isFinite(ms)) return '—';
  const t = Math.round(ms / 1000), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, sec = String(t % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
};

// One RUN in a POWDERLINE-style modal: the shared 3D map shows only this run; back / Esc / 닫기 / backdrop close it.
function runModal(r) {
  const tile = (label, value, cls = '') => `<div><span>${label}</span><b class="${cls}">${value}</b></div>`;
  return `<div class="mr-modal" data-backdrop role="presentation">
    <section class="mr-dialog" role="dialog" aria-modal="true" aria-labelledby="mrRunTitle">
      <header class="mr-dialog-head"><h2 id="mrRunTitle" tabindex="-1"><span class="mr-run-no">R${r.index}</span>${r.startedAt ? `${new Date(r.startedAt).toTimeString().slice(0, 5)} 출발` : `활주 ${r.index}`}</h2>
        <span class="mr-dialog-actions"><button type="button" class="mr-dialog-close" data-action="map-fit" aria-label="구간 전체 보기" title="구간 전체 보기">${icon('fit_screen')}</button>
        <button type="button" class="mr-dialog-close" data-action="close-run" aria-label="닫기">${icon('close')}</button></span></header>
      <div class="mr-map-slot mr-map-slot-run" data-map-slot="run"><div class="mr-route-empty">${icon('map')}<span>3D 지도를 표시할 수 없습니다</span></div></div>
      <div class="mr-key-stats mr-run-stats">
        ${tile('거리', val(V.km(r.distanceM), 'km'), 'mr-accent')}
        ${tile('소요 시간', esc(compactDuration(r.durationMs)))}
        ${tile('최고 속도', val(V.kmh(r.maxSpeedMps), 'km/h'))}
        ${tile('평균 속도', val(V.kmh(r.averageSpeedMps), 'km/h'))}
        ${tile('하강 고도', val(V.whole(r.descentM), 'm'))}
      </div>
    </section></div>`;
}

// ---- render / navigation ----
async function render({focus = true} = {}) {
  if (!screen || screen.hidden) return;
  let html;
  try {
    if (state.view === 'import') html = importView();
    else if (state.view === 'detail') {
      const activity = (await loadActivities()).find(a => a.id === state.detailId) || await getRideActivity(state.detailId);
      if (!activity) { state.view = 'list'; return render({focus}); }
      html = detailView(activity);
      state.mapActivity = activity;
      queueAnalysis(activity);
    } else {
      const all = await loadActivities();
      html = listView(all);
      all.forEach(queueAnalysis);
    }
  } catch (error) {
    console.warn('MY RIDE render failed:', error);
    html = `${header({kicker: 'MY RIDE', title: '내 라이딩 기록'})}<main class="mr-main"><section class="mr-card mr-pad mr-alert" role="alert">${icon('error', 'mr-err')}<div><b>기기 저장소를 열 수 없습니다.</b><p>브라우저 저장 공간 설정을 확인해 주세요.</p></div></section></main>`;
  }
  if (screen.hidden) return;
  const searching = document.activeElement?.dataset?.input === 'query';
  screen.innerHTML = html;
  screen.dataset.view = state.view;
  placeMap();
  if (searching) { const q = screen.querySelector('[data-input="query"]'); q?.focus(); q?.setSelectionRange(q.value.length, q.value.length); }
  else if (state.runModal != null) screen.querySelector('#mrRunTitle')?.focus({preventScroll: true});
  else if (focus) { screen.scrollTop = 0; screen.querySelector('#mrTitle')?.focus({preventScroll: true}); }
  void refreshEntry();
}

// The one shared 3D map goes into the run modal when it is open, else into the ride detail; on other screens it stays
// detached (kept for the next ride, no new map load) until MY RIDE closes.
function placeMap() {
  if (state.view !== 'detail' || !state.mapActivity) return;
  const runSlot = screen.querySelector('[data-map-slot="run"]');
  const run = runSlot && state.runModal != null ? derived(state.mapActivity).runs[state.runModal] : null;
  if (run) RideMap.show(runSlot, state.mapActivity, {range: run.range});
  else RideMap.show(screen.querySelector('[data-map-slot="ride"]'), state.mapActivity);
}

// Synced chart cursor: the pointer's x on either chart -> one recorded time -> both cursors + the readout.
function moveCursor(box, clientX) {
  const c = state.chart;
  if (!c) return;
  const rect = box.getBoundingClientRect();
  const f = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(rect.width, 1)));
  const hit = V.sampleAt(c.series, c.x0 + f * (c.x1 - c.x0));
  if (!hit) return;
  const at = hit.sample ? (hit.sample.x - c.x0) / Math.max(c.x1 - c.x0, 1) : f;
  screen.querySelectorAll('.mr-chart-box .mr-cursor').forEach(cursor => { cursor.hidden = false; cursor.style.left = `${(at * 100).toFixed(2)}%`; cursor.classList.toggle('is-gap', hit.gap); });
  const out = screen.querySelector('[data-readout]');
  if (!out) return;
  if (hit.gap) { out.innerHTML = `<b>${icon('signal_disconnected')}GPS 단절 · 일시정지 구간</b><span>기록된 값이 없습니다</span>`; return; }
  const q = hit.sample;
  out.innerHTML = `<b>${esc(new Date(q.x).toTimeString().slice(0, 8))}</b><span>고도 <b>${q.elevation == null ? '—' : `${esc(V.whole(q.elevation))} m`}</b></span><span>속도 <b>${q.speed == null ? '—' : `${esc(V.kmh(q.speed))} km/h`}</b></span>`;
}

function openRun(index) {
  const run = state.mapActivity && derived(state.mapActivity).runs[index];
  if (!run || state.view !== 'detail') return;
  screen.querySelector('.mr-modal')?.remove();
  state.runModal = index;
  screen.insertAdjacentHTML('beforeend', runModal(run));
  placeMap();
  screen.querySelector('#mrRunTitle')?.focus({preventScroll: true});
}

function closeRun() {
  if (state.runModal == null) return false;
  const index = state.runModal;
  state.runModal = null;
  screen.querySelector('.mr-modal')?.remove();
  placeMap(); // the same map goes back to the ride detail with the whole route
  screen.querySelector(`[data-run="${index}"]`)?.focus({preventScroll: true});
  return true;
}

const analysing = new Set();
function queueAnalysis(activity) {
  if (!needsAnalysis(activity) || analysing.has(activity.id)) return;
  analysing.add(activity.id);
  void analyzeLocally(activity).then(updated => {
    analysing.delete(activity.id);
    if (!updated) return;
    state.activities = null;
    if (screen && !screen.hidden && (state.view === 'list' || state.detailId === activity.id)) void render({focus: false});
  });
}

function open(origin) {
  if (!screen) return;
  state.returnFocus = origin || document.activeElement;
  state.view = 'list';
  state.openedView = document.body.dataset.mobileView;
  screen.hidden = false;
  document.body.classList.add('my-ride-open');
  void render();
}

function close() {
  if (!screen || screen.hidden) return;
  screen.hidden = true;
  RideMap.destroy(); // frees the one MY RIDE map (WebGL context) with the screen
  state.runModal = null; state.mapActivity = null; state.chart = null;
  screen.replaceChildren();
  state.pending = null;
  document.body.classList.remove('my-ride-open');
  state.returnFocus?.focus?.({preventScroll: true});
  void refreshEntry();
}

function go(view, extra = {}) { Object.assign(state, {runModal: null}, extra, {view}); void render(); }

// Back (POWDERLINE phone / browser back through app.js, Esc, import "취소"): import/detail -> list -> close.
function handleBack() {
  if (!screen || screen.hidden) return false;
  if (state.importing) return true; // never leave while the record is being written
  if (closeRun()) return true; // run modal -> ride detail
  if (state.view === 'list') close();
  else go('list', {pending: null});
  return true;
}

async function choose(file) {
  if (!file) return;
  const fileName = file.name;
  const step = async busy => { state.pending = {fileName, busy}; await render({focus: false}); };
  await step('파일 확인 중…');
  try {
    const format = (fileName.split('.').pop() || '').toUpperCase();
    if (!['FIT', 'TCX', 'GPX'].includes(format)) throw new RideImportError('UNSUPPORTED_FORMAT', 'unsupported');
    if (!file.size || file.size > MAX_FILE_BYTES) throw new RideImportError('INVALID_SIZE', 'size');
    const fingerprint = await fingerprintFile(format, file);
    const existing = await getRideActivityByFingerprint(fingerprint);
    if (existing) { state.pending = {fileName, duplicate: existing}; return; }
    const activity = await convertRideFile(file, {fingerprint});
    let analysed = activity;
    if (activity.analysisState === 'READY') {
      await step('구간 분석 중…');
      analysed = {...activity, ...analyzeRideActivity(activity, await loadLiftReference(activity))};
    }
    state.pending = {fileName, fileBytes: file.size, activity: analysed, title: activity.name};
  } catch (error) {
    state.pending = {fileName, error: messageFor(error)};
    console.warn('MY RIDE import failed:', error?.code || error?.name || 'unknown');
  } finally {
    if (state.view === 'import') await render({focus: false});
  }
}

async function saveImport() {
  const p = state.pending;
  if (!p?.activity || state.importing) return;
  state.importing = true;
  await render({focus: false});
  try {
    const name = (p.title || '').trim() || p.activity.name;
    const result = await saveRideActivity({...p.activity, name});
    state.activities = null; state.importing = false;
    go('detail', {detailId: result.activity.id, pending: null});
  } catch (error) {
    state.importing = false;
    state.pending = {fileName: p.fileName, error: messageFor(error)};
    console.warn('MY RIDE save failed:', error?.name || 'unknown');
    await render({focus: false});
  }
}

function messageFor(error) {
  if (error?.code === 'UNSUPPORTED_FORMAT') return 'FIT, TCX 또는 GPX 파일을 선택해 주세요.';
  if (error?.code === 'INVALID_SIZE') return '비어 있거나 100 MB를 넘는 파일은 가져올 수 없습니다.';
  if (error?.code === 'NO_TRACK') return 'GPS 트랙 좌표가 없습니다.';
  if (typeof error?.code === 'string' && error.code.startsWith('INVALID_')) return '파일 형식 또는 데이터가 손상되었습니다.';
  if (error?.name === 'QuotaExceededError') return '기기 저장 공간이 부족합니다.';
  return '가져오기에 실패했습니다. 저장 공간과 파일을 확인해 주세요.';
}

let searchTimer = 0;
function bind() {
  screen.addEventListener('click', event => {
    if (event.target.matches?.('.mr-modal[data-backdrop]')) { closeRun(); return; }
    const el = event.target.closest('[data-action]');
    if (!el || el.disabled) return;
    const {action, id} = el.dataset;
    if (action === 'close') close();
    else if (action === 'back') handleBack();
    else if (action === 'open-import') go('import', {pending: null});
    else if (action === 'open-detail') go('detail', {detailId: id, pending: null});
    else if (action === 'open-run') openRun(Number(el.dataset.run));
    else if (action === 'close-run') closeRun();
    else if (action === 'map-fit') RideMap.fit({animate: true});
    else if (action === 'all') { state.filters = ALL_FILTERS(); void render({focus: false}); }
    else if (action === 'sort') { state.filters.order = state.filters.order === 'desc' ? 'asc' : 'desc'; void render({focus: false}); }
    else if (action === 'save-import') void saveImport();
  });
  screen.addEventListener('input', event => {
    const input = event.target;
    if (input.dataset.input === 'query') {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => { state.filters.query = input.value; void render({focus: false}); }, 200);
    } else if (input.dataset.input === 'title' && state.pending) state.pending.title = input.value;
  });
  screen.addEventListener('change', event => {
    const input = event.target;
    if (input.dataset.input === 'year') { state.filters.year = input.value; void render({focus: false}); return; }
    if (input.dataset.input !== 'file') return;
    const file = input.files?.[0];
    input.value = '';
    void choose(file);
  });
  // Charts: touch / pen drag (pointer capture) and mouse hover or drag move the shared cursor; vertical scroll stays free.
  let dragging = null;
  screen.addEventListener('pointerdown', event => {
    const box = event.target.closest('.mr-chart-box');
    if (!box) return;
    dragging = box;
    try { box.setPointerCapture(event.pointerId); } catch { /* not capturable */ }
    moveCursor(box, event.clientX);
  });
  screen.addEventListener('pointermove', event => {
    const box = dragging || (event.pointerType === 'mouse' ? event.target.closest('.mr-chart-box') : null);
    if (box) moveCursor(box, event.clientX);
  });
  const endDrag = () => { dragging = null; };
  screen.addEventListener('pointerup', endDrag);
  screen.addEventListener('pointercancel', endDrag);
  screen.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); handleBack(); } });
  document.addEventListener('click', event => {
    const entry = event.target.closest('[data-mr-open]');
    if (entry) {
      event.preventDefault();
      if ($('pcAccountModal') && !$('pcAccountModal').hidden) $('pcAccountCloseBtn')?.click();
      open(entry);
      return;
    }
    if (event.target.closest('.mobile-hud-bottom-nav .mobile-nav-item')) close(); // another tab leaves MY RIDE
  });
}

function initialize() {
  screen = $('myRideScreen');
  if (!screen) return;
  bind();
  void refreshEntry();
  // The app switched to another screen (tab, deep link, notification): leave MY RIDE.
  new MutationObserver(() => { if (document.body.dataset.mobileView !== state.openedView) close(); })
    .observe(document.body, {attributes: true, attributeFilter: ['data-mobile-view']});
}

if (typeof window !== 'undefined') {
  window.PowderlineRideActivity = Object.freeze({saveRideOnRecording: saveAndAnalyzeRideOn});
  window.PowderlineMyRide = Object.freeze({open, close, handleBack, isOpen: () => Boolean(screen && !screen.hidden),
    mapStats: RideMap.stats}); // diagnostics: the one shared map (instances / creations / shown lines)
}
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, {once: true});
  else initialize();
}
