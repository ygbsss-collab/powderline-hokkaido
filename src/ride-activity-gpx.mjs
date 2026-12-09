// MY RIDE "GPX 경로 내보내기": a stored RideActivity -> GPX 1.1 text (2026-12-09).
// Only recorded fixes are written (lat / lon, elevation, time when stored): no interpolated or invented points.
// Each stored track is one <trk>; its breaks (GPX segment / recording pause / FIT timer stop) start a new <trkseg>,
// so gaps stay gaps when the file is opened elsewhere. FIT laps are not breaks in the track, so they do not split it.
// Works the same for RIDE ON, PARTY RIDE (both are personal RIDE ON recordings) and imported FIT / TCX / GPX records.

const SPLIT_KINDS_IGNORED = new Set(['LAP']);

const xml = value => String(value).replace(/[<>&"']/g, c => ({'<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;'}[c]));
const finite = value => value != null && value !== '' && Number.isFinite(Number(value));

function isoTime(value) {
  if (value == null || value === '') return null;
  const date = new Date(typeof value === 'number' || /^\d+$/.test(String(value)) ? Number(value) : value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

// Point indexes after which a new segment starts.
function splitPoints(track) {
  const after = new Set();
  for (const b of track.breaks || []) {
    if (!SPLIT_KINDS_IGNORED.has(b?.kind) && Number.isInteger(b?.afterPointIndex)) after.add(b.afterPointIndex);
  }
  return after;
}

function trkpt(p) {
  const ele = finite(p.elevationM) ? `<ele>${Number(p.elevationM).toFixed(1)}</ele>` : '';
  const time = isoTime(p.time);
  return `      <trkpt lat="${Number(p.lat).toFixed(7)}" lon="${Number(p.lng).toFixed(7)}">${ele}${time ? `<time>${time}</time>` : ''}</trkpt>`;
}

export function rideActivityToGpx(activity, {title} = {}) {
  const name = title || activity?.name || 'POWDERLINE ride';
  const tracks = [];
  for (const track of activity?.tracks || []) {
    const points = track.points || [];
    const after = splitPoints(track);
    const segments = [];
    let current = [];
    points.forEach((p, index) => {
      if (finite(p?.lat) && finite(p?.lng)) current.push(trkpt(p));
      if (after.has(index) && current.length) { segments.push(current); current = []; }
    });
    if (current.length) segments.push(current);
    if (segments.length) tracks.push(segments);
  }
  if (!tracks.length) return null;
  const startTime = isoTime(activity.startedAt) || isoTime(activity.tracks?.[0]?.points?.find(p => p.time)?.time);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="POWDERLINE" xmlns="http://www.topografix.com/GPX/1/1">',
    `  <metadata><name>${xml(name)}</name>${startTime ? `<time>${startTime}</time>` : ''}</metadata>`,
    ...tracks.map(segments => [
      '  <trk>',
      `    <name>${xml(name)}</name>`,
      ...segments.map(seg => ['    <trkseg>', ...seg, '    </trkseg>'].join('\n')),
      '  </trk>'
    ].join('\n')),
    '</gpx>',
    ''
  ].join('\n');
}

// "라이딩 제목_날짜.gpx": characters that file systems refuse become '-'; the date is the ride's local date.
export function rideGpxFileName(title, date) {
  const safe = String(title || 'POWDERLINE').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 80) || 'POWDERLINE';
  const d = date ? new Date(date) : null;
  const day = d && !Number.isNaN(d.getTime())
    ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : '';
  return `${safe}${day ? `_${day}` : ''}.gpx`;
}
