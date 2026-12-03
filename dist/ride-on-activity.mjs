import {RIDE_ACTIVITY_SCHEMA_VERSION, normalizeRideActivity, rideOnFingerprint, saveRideActivity} from './ride-activity-store.mjs';

const finiteOrNull = value => value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value);
const nonnegativeOrNull = value => {
  const number = finiteOrNull(value);
  return number !== null && number >= 0 ? number : null;
};

export function convertRideOnRecording(recording, {name, finishedAt = new Date().toISOString()} = {}) {
  if (!recording?.id || !Array.isArray(recording.points) || !recording.points.length) return null;
  const points = recording.points.map((point, index) => ({
    sourceIndex: index,
    sourceSegmentIndex: Number.isInteger(point.sourceSegmentIndex) && point.sourceSegmentIndex >= 0 ? point.sourceSegmentIndex : 0,
    lat: point.lat, lng: point.lng, time: point.time ?? null,
    elevationM: finiteOrNull(point.elevation ?? point.altitude),
    accuracyM: nonnegativeOrNull(point.accuracy),
    speedMps: nonnegativeOrNull(point.speed),
    heartRateBpm: null,
    distanceM: null
  }));
  const breaks = [];
  for (let index = 1; index < points.length; index++) {
    if (points[index].sourceSegmentIndex !== points[index - 1].sourceSegmentIndex) {
      breaks.push({afterPointIndex: index - 1, kind: 'RECORDING_PAUSE', time: points[index].time});
    }
  }
  return normalizeRideActivity({
    schemaVersion: RIDE_ACTIVITY_SCHEMA_VERSION,
    id: recording.id,
    ownerId: recording.ownerId ?? null,
    name: name || `RIDE ON ${recording.startedAt || points[0].time || ''}`.trim(),
    source: {format: 'RIDE_ON', fingerprint: rideOnFingerprint(recording.id), fileName: null},
    startedAt: recording.startedAt ?? points[0].time,
    endedAt: finishedAt,
    regionId: recording.region ?? null,
    linkedRouteId: recording.id,
    tracks: [{sourceTrackIndex: 0, points, breaks}],
    segments: []
  });
}

export async function saveRideOnRecording(recording, details = {}, indexedDb = globalThis.indexedDB) {
  const activity = convertRideOnRecording(recording, details);
  return activity ? saveRideActivity(activity, indexedDb) : {status: 'empty', activity: null};
}
