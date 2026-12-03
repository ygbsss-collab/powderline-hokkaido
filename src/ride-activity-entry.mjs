import {importRideFile} from '../dist/ride-activity-import.mjs';
import {listRideActivities} from '../dist/ride-activity-store.mjs';
import {saveRideOnRecording} from '../dist/ride-on-activity.mjs';
import {analyzeAndSaveRideActivity, RIDE_ANALYSIS_VERSION} from '../dist/ride-activity-analysis.mjs';

async function analyzeLocally(activity) {
  if (!activity || activity.summary?.analysisVersion === RIDE_ANALYSIS_VERSION
    && activity.summary.liftReferenceStatus !== 'unavailable') return;
  try { await analyzeAndSaveRideActivity(activity.id); }
  catch (error) { console.warn('RideActivity analysis deferred:', error); }
}

async function saveAndAnalyzeRideOn(recording, details) {
  const result = await saveRideOnRecording(recording, details);
  await analyzeLocally(result.activity);
  return result;
}

if (typeof window !== 'undefined') window.PowderlineRideActivity = Object.freeze({saveRideOnRecording: saveAndAnalyzeRideOn});

const $ = id => document.getElementById(id);
const formatBytes = value => value < 1024 ? `${value} B` : value < 1024 * 1024
  ? `${(value / 1024).toFixed(1)} KB` : `${(value / (1024 * 1024)).toFixed(1)} MB`;

function svgPreview(activity, container) {
  container.replaceChildren();
  const tracks = activity.tracks.map(track => track.points).filter(points => points.length);
  const all = tracks.flat();
  if (!all.length) return;
  let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
  for (const point of all) {
    west = Math.min(west, point.lng); east = Math.max(east, point.lng);
    south = Math.min(south, point.lat); north = Math.max(north, point.lat);
  }
  const dx = Math.max(east - west, 0.00001);
  const dy = Math.max(north - south, 0.00001);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 320 160');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `${activity.name} GPS 경로`);
  for (const track of activity.tracks) {
    const cuts = new Set(track.breaks.map(item => item.afterPointIndex));
    let part = [];
    const draw = () => {
      if (part.length < 2) return;
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      const stride = Math.max(1, Math.ceil(part.length / 2000));
      const previewPoints = part.filter((_, index) => index % stride === 0 || index === part.length - 1);
      line.setAttribute('points', previewPoints.map(point => `${12 + (point.lng - west) / dx * 296},${148 - (point.lat - south) / dy * 136}`).join(' '));
      line.setAttribute('fill', 'none');
      line.setAttribute('stroke', '#2aa9c2');
      line.setAttribute('stroke-width', '3');
      line.setAttribute('stroke-linecap', 'round');
      line.setAttribute('stroke-linejoin', 'round');
      svg.append(line);
    };
    track.points.forEach((point, index) => {
      part.push(point);
      if (cuts.has(index)) { draw(); part = []; }
    });
    draw();
  }
  container.append(svg);
}

async function renderActivities() {
  const list = $('myRideImportList');
  const activities = await listRideActivities();
  list.replaceChildren();
  if (!activities.length) {
    const empty = document.createElement('p');
    empty.textContent = '기기에 저장된 라이딩 기록이 없습니다.';
    list.append(empty);
    return;
  }
  for (const activity of activities) {
    const details = document.createElement('details');
    const heading = document.createElement('summary');
    heading.textContent = `${activity.name} · ${activity.source.format} · ${activity.tracks.reduce((sum, track) => sum + track.points.length, 0)}점`;
    const info = document.createElement('p');
    info.textContent = activity.analysisState === 'MISSING_TIME'
      ? '시각 정보 없음 · 경로 미리보기만 가능'
      : '기기에 저장됨 · 구간 분석은 이후 단계에서 제공';
    const preview = document.createElement('div');
    preview.className = 'my-ride-route-preview';
    svgPreview(activity, preview);
    details.append(heading, info, preview);
    list.append(details);
  }
}

function messageFor(error) {
  if (error?.code === 'UNSUPPORTED_FORMAT') return 'FIT, TCX 또는 GPX 파일을 선택해 주세요.';
  if (error?.code === 'INVALID_SIZE') return '비어 있거나 100 MB를 넘는 파일은 가져올 수 없습니다.';
  if (error?.code === 'NO_TRACK') return 'GPS 트랙 좌표가 없습니다.';
  if (error?.code?.startsWith('INVALID_')) return '파일 형식 또는 데이터가 손상되었습니다.';
  return '가져오기에 실패했습니다. 저장 공간과 파일을 확인해 주세요.';
}

async function initialize() {
  const input = $('myRideImportFile');
  const status = $('myRideImportStatus');
  if (!input || !status) return;
  const dialog = $('myRideImportDialog');
  const openButton = $('myRideOpenBtn');
  const closeButton = $('myRideCloseBtn');
  openButton?.addEventListener('click', () => { dialog.hidden = false; input.focus(); });
  closeButton?.addEventListener('click', () => { dialog.hidden = true; openButton.focus(); });
  dialog?.addEventListener('click', event => { if (event.target === dialog) { dialog.hidden = true; openButton.focus(); } });
  dialog?.addEventListener('keydown', event => { if (event.key === 'Escape') { dialog.hidden = true; openButton.focus(); } });
  try {
    await renderActivities();
    void listRideActivities().then(async activities => {
      for (const activity of activities) await analyzeLocally(activity);
    }).catch(error => console.warn('RideActivity analysis deferred:', error));
  }
  catch { status.textContent = '기기 저장소를 열 수 없습니다.'; }
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    input.disabled = true;
    status.textContent = `${file.name} 확인 중…`;
    try {
      const result = await importRideFile(file);
      await analyzeLocally(result.activity);
      status.textContent = result.status === 'duplicate'
        ? '이미 가져온 파일입니다.'
        : `${result.activity.name} 저장 완료 · ${formatBytes(result.storedBytes)} · ${Math.round(result.durationMs)}ms`;
      await renderActivities();
    } catch (error) {
      status.textContent = messageFor(error);
      console.warn('MY RIDE import failed:', error?.code || error?.name || 'unknown');
    } finally {
      input.disabled = false;
    }
  });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, {once: true});
  else void initialize();
}
