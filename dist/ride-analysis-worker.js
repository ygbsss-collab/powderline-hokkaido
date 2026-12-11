(() => {
  // dist/ride-activity-store.mjs
  var RIDE_ACTIVITY_SCHEMA_VERSION = 1;
  var DATABASE_NAME = "powderline.rideActivity";
  var DATABASE_VERSION = 3;
  var STORE_NAME = "activities";
  var EDIT_STORE = "activityEdits";
  var RIDE_EDIT_LIMITS = Object.freeze({ title: 80, memo: 2e3, photoBytes: 500 * 1024, photoLongSide: 1920 });
  var FORMATS = /* @__PURE__ */ new Set(["RIDE_ON", "FIT", "TCX", "GPX", "GARMIN"]);
  var SEGMENT_TYPES = /* @__PURE__ */ new Set(["LIFT", "RUN", "STOP", "ASCENT", "UNKNOWN"]);
  var WINTER_ACTIVITY = /SKI|SNOW|WINTER/i;
  function rideSportKind(activity2) {
    const type = activity2?.source?.activityType;
    return typeof type === "string" && type.trim() && !WINTER_ACTIVITY.test(type) ? "general" : "winter";
  }
  function requiredText(value, field) {
    if (typeof value !== "string" || !value.trim()) throw new TypeError(`${field} is required`);
    return value.trim();
  }
  function optionalText(value) {
    return value == null || value === "" ? null : String(value);
  }
  function numberOrNull(value, field, { min = -Infinity, max = Infinity } = {}) {
    if (value == null || value === "") return null;
    const number = Number(value);
    if (!Number.isFinite(number) || number < min || number > max) throw new TypeError(`${field} is invalid`);
    return number;
  }
  function isoOrNull(value, field) {
    if (value == null || value === "") return null;
    const time = new Date(value);
    if (Number.isNaN(time.getTime())) throw new TypeError(`${field} is invalid`);
    return time.toISOString();
  }
  function indexOrNull(value, field) {
    if (value == null) return null;
    if (!Number.isInteger(value) || value < 0) throw new TypeError(`${field} is invalid`);
    return value;
  }
  var GARMIN_STAT_FIELDS = [
    "durationS",
    "movingDurationS",
    "distanceM",
    "calories",
    "avgHeartRateBpm",
    "maxHeartRateBpm",
    "avgSpeedMps",
    "maxSpeedMps",
    "ascentM",
    "descentM"
  ];
  function garminStatValues(input) {
    const out = {};
    for (const field of GARMIN_STAT_FIELDS) {
      const value = Number(input?.[field]);
      if (input?.[field] != null && input[field] !== "" && Number.isFinite(value) && value >= 0 && value < 1e9) out[field] = value;
    }
    return out;
  }
  function normalizeGarminStats(input) {
    if (!input || typeof input !== "object") return null;
    const stats = garminStatValues(input);
    const laps = Array.isArray(input.laps) ? input.laps.slice(0, 500).map((lap) => ({
      startTime: (() => {
        try {
          return isoOrNull(lap?.startTime, "lap.startTime");
        } catch {
          return null;
        }
      })(),
      ...garminStatValues(lap)
    })).filter((lap) => Object.keys(lap).length > 1 || lap.startTime) : [];
    const sources = Array.isArray(input.sources) ? input.sources.filter((source) => ["summary", "fit"].includes(source)) : [];
    if (!Object.keys(stats).length && !laps.length) return null;
    return {
      ...stats,
      ...laps.length ? { laps } : {},
      sources: [...new Set(sources)],
      ...optionalText(input.deviceName) ? { deviceName: optionalText(input.deviceName).slice(0, 80) } : {}
    };
  }
  function normalizePoint(point, index) {
    if (!point || typeof point !== "object") throw new TypeError("point is invalid");
    const lat = numberOrNull(point.lat, "point.lat", { min: -90, max: 90 });
    const lng = numberOrNull(point.lng, "point.lng", { min: -180, max: 180 });
    if (lat === null || lng === null) throw new TypeError("point coordinates are required");
    return {
      sourceIndex: indexOrNull(point.sourceIndex ?? index, "point.sourceIndex"),
      sourceSegmentIndex: indexOrNull(point.sourceSegmentIndex, "point.sourceSegmentIndex"),
      time: isoOrNull(point.time, "point.time"),
      lat,
      lng,
      elevationM: numberOrNull(point.elevationM, "point.elevationM"),
      accuracyM: numberOrNull(point.accuracyM, "point.accuracyM", { min: 0 }),
      speedMps: numberOrNull(point.speedMps, "point.speedMps", { min: 0 }),
      heartRateBpm: numberOrNull(point.heartRateBpm, "point.heartRateBpm", { min: 0 }),
      distanceM: numberOrNull(point.distanceM, "point.distanceM", { min: 0 })
    };
  }
  function normalizeTrack(track, trackIndex) {
    if (!track || !Array.isArray(track.points)) throw new TypeError("track.points must be an array");
    const points = track.points.map(normalizePoint);
    const breaks = (track.breaks ?? []).map((entry) => {
      const afterPointIndex = indexOrNull(entry?.afterPointIndex, "break.afterPointIndex");
      if (afterPointIndex === null || afterPointIndex >= points.length) throw new TypeError("break.afterPointIndex is invalid");
      return {
        afterPointIndex,
        kind: requiredText(entry.kind, "break.kind"),
        time: isoOrNull(entry.time, "break.time")
      };
    });
    return { sourceTrackIndex: indexOrNull(track.sourceTrackIndex ?? trackIndex, "track.sourceTrackIndex"), points, breaks };
  }
  function normalizeRideActivity(input) {
    if (!input || typeof input !== "object") throw new TypeError("RideActivity is required");
    if (input.schemaVersion !== RIDE_ACTIVITY_SCHEMA_VERSION) throw new TypeError("Unsupported RideActivity schemaVersion");
    const format = requiredText(input.source?.format, "source.format").toUpperCase();
    if (!FORMATS.has(format)) throw new TypeError("Unsupported source format");
    const tracks = (input.tracks ?? []).map(normalizeTrack);
    const garmin = optionalText(input.source?.provider) === "garmin";
    if (!garmin && (!tracks.length || !tracks.some((track) => track.points.length))) throw new TypeError("At least one point is required");
    const fingerprint = requiredText(input.source?.fingerprint, "source.fingerprint");
    const segments = (input.segments ?? []).map((segment) => {
      if (!SEGMENT_TYPES.has(segment?.type)) throw new TypeError("Unsupported segment type");
      return {
        type: segment.type,
        trackIndex: indexOrNull(segment.trackIndex, "segment.trackIndex"),
        startPoint: indexOrNull(segment.startPoint, "segment.startPoint"),
        endPoint: indexOrNull(segment.endPoint, "segment.endPoint"),
        confidence: numberOrNull(segment.confidence, "segment.confidence", { min: 0, max: 1 }),
        method: optionalText(segment.method),
        liftId: optionalText(segment.liftId)
        // which registered lift a LIFT segment rode (recorded or estimated); null otherwise
      };
    });
    const pointCount = tracks.reduce((sum, track) => sum + track.points.length, 0);
    const timedCount = tracks.reduce((sum, track) => sum + track.points.filter((point) => point.time !== null).length, 0);
    return {
      schemaVersion: RIDE_ACTIVITY_SCHEMA_VERSION,
      id: requiredText(input.id, "id"),
      ownerId: optionalText(input.ownerId),
      name: requiredText(input.name, "name"),
      source: {
        format,
        fingerprint,
        fileName: optionalText(input.source.fileName),
        // Garmin automatic import keeps the original activity type and name (absent for other sources)
        ...optionalText(input.source.provider) ? { provider: optionalText(input.source.provider) } : {},
        ...optionalText(input.source.activityType) ? { activityType: optionalText(input.source.activityType) } : {},
        ...optionalText(input.source.activityName) ? { activityName: optionalText(input.source.activityName) } : {},
        ...optionalText(input.source.activityKey) ? { activityKey: optionalText(input.source.activityKey) } : {},
        ...optionalText(input.source.fileFingerprint) ? { fileFingerprint: optionalText(input.source.fileFingerprint) } : {}
      },
      importedAt: isoOrNull(input.importedAt, "importedAt") ?? (/* @__PURE__ */ new Date()).toISOString(),
      startedAt: isoOrNull(input.startedAt, "startedAt"),
      endedAt: isoOrNull(input.endedAt, "endedAt"),
      timezone: optionalText(input.timezone),
      regionId: optionalText(input.regionId),
      linkedRouteId: optionalText(input.linkedRouteId),
      tracks,
      segments,
      analysisState: pointCount === 0 && garmin ? "NO_GPS" : pointCount < 2 ? "INSUFFICIENT_POINTS" : timedCount !== pointCount ? "MISSING_TIME" : "READY",
      summary: input.summary ?? null,
      ...normalizeGarminStats(input.garminStats) ? { garminStats: normalizeGarminStats(input.garminStats) } : {}
    };
  }
  function openRideActivityDatabase(indexedDb = globalThis.indexedDB) {
    if (!indexedDb?.open) return Promise.reject(new Error("IndexedDB is unavailable"));
    return new Promise((resolve, reject) => {
      const request = indexedDb.open(DATABASE_NAME, DATABASE_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        const store = db.objectStoreNames.contains(STORE_NAME) ? request.transaction.objectStore(STORE_NAME) : db.createObjectStore(STORE_NAME, { keyPath: "id" });
        if (!store.indexNames.contains("startedAt")) store.createIndex("startedAt", "startedAt");
        if (store.indexNames.contains("sourceFingerprint") && store.index("sourceFingerprint").unique) store.deleteIndex("sourceFingerprint");
        if (!store.indexNames.contains("sourceFingerprint")) store.createIndex("sourceFingerprint", "source.fingerprint", { unique: false });
        if (!store.indexNames.contains("ownerFingerprint")) store.createIndex("ownerFingerprint", ["ownerId", "source.fingerprint"], { unique: true });
        if (!store.indexNames.contains("ownerId")) store.createIndex("ownerId", "ownerId");
        if (!db.objectStoreNames.contains(EDIT_STORE)) db.createObjectStore(EDIT_STORE, { keyPath: "activityId" });
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("IndexedDB upgrade is blocked by another tab"));
    });
  }
  async function runTransaction(indexedDb, mode, operation) {
    const db = await openRideActivityDatabase(indexedDb);
    return new Promise((resolve, reject) => {
      let result2;
      let tx;
      try {
        tx = db.transaction(STORE_NAME, mode);
        const request = operation(tx.objectStore(STORE_NAME));
        request.onsuccess = () => {
          result2 = request.result;
        };
        tx.oncomplete = () => {
          db.close();
          resolve(result2);
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error || request.error || new Error("IndexedDB transaction aborted"));
        };
      } catch (error) {
        db.close();
        reject(error);
      }
    });
  }
  function getRideActivity(id, indexedDb = globalThis.indexedDB) {
    return runTransaction(indexedDb, "readonly", (store) => store.get(id));
  }
  async function saveRideActivityAnalysis(id, { segments, summary }, indexedDb = globalThis.indexedDB) {
    const db = await openRideActivityDatabase(indexedDb);
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const request = store.get(id);
      let updated;
      request.onsuccess = () => {
        if (!request.result) {
          tx.abort();
          return;
        }
        try {
          updated = normalizeRideActivity({ ...request.result, segments, summary });
          store.put(updated);
        } catch (error) {
          tx.abort();
          reject(error);
        }
      };
      tx.oncomplete = () => {
        db.close();
        resolve(updated);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error || new Error(`RideActivity ${id} was not found or analysis could not be saved`));
      };
    });
  }

  // dist/ride-activity-analysis.mjs
  var RIDE_ANALYSIS_VERSION = 6;
  var GPS_LIFT_METHOD = "lift_gps_estimate_v6";
  var RAD = Math.PI / 180;
  var EARTH_M = 6371e3;
  var MAX_GAP_MS = 12e4;
  var MAX_ACCURACY_M = 60;
  var MAX_SPEED_MPS = 45;
  var finite = (value) => value == null ? null : Number.isFinite(Number(value)) ? Number(value) : null;
  var meters = (a, b) => {
    const x = (b.lng - a.lng) * RAD * Math.cos((a.lat + b.lat) * RAD / 2);
    const y = (b.lat - a.lat) * RAD;
    return EARTH_M * Math.hypot(x, y);
  };
  var pointFromCoordinate = (coordinate) => ({ lng: coordinate[0], lat: coordinate[1] });
  function prepareLiftLines(geojson) {
    const lifts = [];
    for (const feature of geojson?.features || []) {
      if (feature.properties?.powderlineType !== "lift") continue;
      const geometry = feature.geometry;
      const lines = geometry?.type === "LineString" ? [geometry.coordinates] : geometry?.type === "MultiLineString" ? geometry.coordinates : [];
      const segments = [];
      for (const line of lines) for (let index = 1; index < line.length; index++) {
        const a = pointFromCoordinate(line[index - 1]);
        const b = pointFromCoordinate(line[index]);
        if (![a.lat, a.lng, b.lat, b.lng].every(Number.isFinite)) continue;
        segments.push({
          a,
          b,
          minLat: Math.min(a.lat, b.lat),
          maxLat: Math.max(a.lat, b.lat),
          minLng: Math.min(a.lng, b.lng),
          maxLng: Math.max(a.lng, b.lng)
        });
      }
      if (!segments.length) continue;
      const longest = lines.reduce((best, line) => line.length > (best?.length || 0) ? line : best, null);
      const end = (coordinate) => ({ lng: coordinate[0], lat: coordinate[1], z: Number.isFinite(coordinate[2]) ? coordinate[2] : null });
      const lengthM = segments.reduce((sum, segment) => sum + meters(segment.a, segment.b), 0);
      lifts.push({
        id: String(feature.properties?.id || lifts.length),
        name: feature.properties?.name || null,
        segments,
        ends: [end(longest[0]), end(longest.at(-1))],
        lengthM
      });
    }
    return lifts;
  }
  var REGION_BOX_MARGIN_DEG = 5e-3;
  var REGION_CENTER_RADIUS_M = 4e4;
  function matchRegions(points, catalog = []) {
    const valid = points.filter((point) => Number.isFinite(point?.lat) && Number.isFinite(point?.lng));
    if (!valid.length || !catalog?.length) return [];
    const stride = Math.max(1, Math.ceil(valid.length / 2e3));
    const sample = valid.filter((_, index) => index % stride === 0);
    const scored = [];
    for (const region of catalog) {
      let count = 0;
      if (Array.isArray(region.bbox) && region.bbox.length === 4) {
        const [w, so, e, n] = region.bbox.map(Number);
        for (const q of sample) if (q.lng >= w - REGION_BOX_MARGIN_DEG && q.lng <= e + REGION_BOX_MARGIN_DEG && q.lat >= so - REGION_BOX_MARGIN_DEG && q.lat <= n + REGION_BOX_MARGIN_DEG) count++;
      } else if (Array.isArray(region.center)) {
        const center = { lng: Number(region.center[0]), lat: Number(region.center[1]) };
        for (const q of sample) if (meters(q, center) <= REGION_CENTER_RADIUS_M) count++;
      }
      if (count) scored.push({ region, count });
    }
    return scored.sort((a, b) => b.count - a.count).map((entry) => ({ ...entry.region, share: entry.count / sample.length }));
  }
  function headingCos(a, b, c, d) {
    const cos = Math.cos((a.lat + d.lat) / 2 * RAD);
    const x1 = (b.lng - a.lng) * cos, y1 = b.lat - a.lat, x2 = (d.lng - c.lng) * cos, y2 = d.lat - c.lat;
    const l1 = Math.hypot(x1, y1), l2 = Math.hypot(x2, y2);
    return l1 && l2 ? (x1 * x2 + y1 * y2) / (l1 * l2) : 0;
  }
  function distanceToLineSegment(point, segment) {
    const cos = Math.cos(point.lat * RAD);
    const scaleX = EARTH_M * RAD * cos;
    const scaleY = EARTH_M * RAD;
    const ax = (segment.a.lng - point.lng) * scaleX;
    const ay = (segment.a.lat - point.lat) * scaleY;
    const bx = (segment.b.lng - point.lng) * scaleX;
    const by = (segment.b.lat - point.lat) * scaleY;
    const vx = bx - ax, vy = by - ay;
    const t = Math.max(0, Math.min(1, -(ax * vx + ay * vy) / (vx * vx + vy * vy || 1)));
    return Math.hypot(ax + t * vx, ay + t * vy);
  }
  function matchingLift(a, b, lifts) {
    const mid = { lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2 };
    const motionX = (b.lng - a.lng) * Math.cos(mid.lat * RAD);
    const motionY = b.lat - a.lat;
    const motionLength = Math.hypot(motionX, motionY);
    if (!motionLength) return null;
    let winner = null;
    for (const lift of lifts) {
      let distanceA = Infinity, distanceB = Infinity, nearestMid = Infinity, alignment = 0;
      for (const segment of lift.segments) {
        if (mid.lat < segment.minLat - 1e-3 || mid.lat > segment.maxLat + 1e-3 || mid.lng < segment.minLng - 15e-4 || mid.lng > segment.maxLng + 15e-4) continue;
        distanceA = Math.min(distanceA, distanceToLineSegment(a, segment));
        distanceB = Math.min(distanceB, distanceToLineSegment(b, segment));
        const distanceMid = distanceToLineSegment(mid, segment);
        if (distanceMid < nearestMid) {
          nearestMid = distanceMid;
          const lineX = (segment.b.lng - segment.a.lng) * Math.cos(mid.lat * RAD);
          const lineY = segment.b.lat - segment.a.lat;
          alignment = Math.abs((motionX * lineX + motionY * lineY) / (motionLength * Math.hypot(lineX, lineY) || 1));
        }
      }
      if (distanceA <= 40 && distanceB <= 40 && alignment >= 0.72) {
        const distance = Math.max(distanceA, distanceB);
        if (!winner || distance < winner.distance) winner = { id: lift.id, distance, alignment };
      }
    }
    return winner;
  }
  function pointOutliers(points, boundaries) {
    const badPosition = /* @__PURE__ */ new Set(), badElevation = /* @__PURE__ */ new Set();
    for (let index = 1; index + 1 < points.length; index++) {
      if (boundaries.has(index - 1) || boundaries.has(index)) continue;
      const previous = points[index - 1], current = points[index], next = points[index + 1];
      const outer = meters(previous, next);
      if (outer < 30 && meters(previous, current) > 80 && meters(current, next) > 80) badPosition.add(index);
      const z0 = finite(previous.elevationM), z1 = finite(current.elevationM), z2 = finite(next.elevationM);
      if (z0 !== null && z1 !== null && z2 !== null && Math.abs(z0 - z2) < 8 && Math.abs(z1 - (z0 + z2) / 2) > 18) badElevation.add(index);
    }
    const last = points.length - 1;
    if (last > 0 && !boundaries.has(last - 1)) {
      const previous = points[last - 1], current = points[last];
      const before = finite(previous.elevationM), after = finite(current.elevationM);
      const durationMs = previous.time && current.time ? Date.parse(current.time) - Date.parse(previous.time) : null;
      if (before !== null && after !== null && durationMs > 0 && Math.abs(after - before) > Math.max(20, durationMs / 1e3 * 5)) badElevation.add(last);
    }
    return { badPosition, badElevation };
  }
  var FEATURE_HALF_WINDOW_MS = 15e3;
  var PEAK_HALF_WINDOW_MS = 5e3;
  var STATIONARY_MPS = 0.4;
  var LIFT_MIN_CLIMB_MPS = 0.15;
  var LIFT_MIN_MPS = 1.2;
  var LIFT_MAX_MPS = 13;
  var HIKE_MIN_CLIMB_MPS = 0.05;
  var HIKE_MAX_MPS = 1.8;
  var HIKE_STEEP_CLIMB_MPS = 0.1;
  var HIKE_STEEP_MIN_MPS = 0.15;
  var RUN_MIN_DROP_MPS = 0.15;
  var RUN_MIN_MPS = 1.2;
  var RUN_FAST_MPS = 4;
  var RUN_NO_ELEVATION_MPS = 4.5;
  var RUN_STEEP_DROP_MPS = 0.3;
  var RUN_MIN_GRADE = 0.02;
  var RUN_FAST_MIN_DROP_MPS = 0.03;
  var LIFT_CORRIDOR_M = 80;
  var GPS_LIFT_MIN_MPS = HIKE_MAX_MPS;
  var GPS_LIFT_MAX_MPS = 6.5;
  var GPS_LIFT_POINT_MIN_GRADE = 0.08;
  var GPS_LIFT_MIN_GRADE = 0.15;
  var GPS_LIFT_MIN_STRAIGHTNESS = 0.92;
  var GPS_LIFT_SEGMENT_STRAIGHTNESS = 0.9;
  var GPS_LIFT_MIN_DURATION_S = 90;
  var GPS_LIFT_MIN_CLIMB_M = 40;
  var GPS_LIFT_MIN_DISTANCE_M = 150;
  var GPS_LIFT_MAX_GAP_MS = 3 * 6e4;
  var GPS_LIFT_STOP_MOVE_M = 30;
  var GPS_LIFT_MIN_HEADING_COS = 0.9;
  var GPS_LIFT_GAP_SPEED_RATIO = 0.6;
  var GPS_LIFT_STOPPED_MIN_GRADE = GPS_LIFT_MIN_GRADE / 2;
  var GPS_LIFT_STOPPED_GRADE_RATIO = 0.75;
  var HIKE_MAX_LIFT_SHARE = 0.5;
  var LIFT_RIDE_MAX_GAP_MS = 15 * 6e4;
  var LIFT_SWITCH_MAX_GAP_MS = 3e4;
  var LIFT_MAX_DROP_M = 15;
  var HIKE_MAX_GAP_MS = Infinity;
  var HIKE_MAX_DROP_M = 15;
  var RUN_MAX_GAP_MS = Infinity;
  var RUN_MAX_CLIMB_M = 10;
  var MAX_MOVING_GAP_M = 1e3;
  var GAP_CONTINUES_M = 10;
  var MIN_TAIL_CHANGE_M = 10;
  var TAIL_STOP_MS = 6e4;
  var FILLER_MIN_MS = 3e4;
  var ELEVATION_HYSTERESIS_M = 3;
  var isExplicitPause = (kind) => /^(RECORDING_PAUSE|TIMER_STOP)/.test(kind || "");
  function makeEdges(track, totals) {
    const points = track.points;
    const boundaries = new Set(track.breaks.map((entry) => entry.afterPointIndex));
    const pauseKinds = new Map(track.breaks.filter((entry) => isExplicitPause(entry.kind)).map((entry) => [entry.afterPointIndex, entry.kind]));
    const boundaryKinds = new Map(track.breaks.map((entry) => [entry.afterPointIndex, entry.kind]));
    const { badPosition, badElevation } = pointOutliers(points, boundaries);
    const edges = [];
    for (let index = 0; index + 1 < points.length; index++) {
      const a = points[index], b = points[index + 1];
      const paused = pauseKinds.has(index);
      const timeA = a.time == null ? null : Date.parse(a.time);
      const timeB = b.time == null ? null : Date.parse(b.time);
      const durationMs = timeA === null || timeB === null || timeB <= timeA ? null : timeB - timeA;
      if (durationMs === null) totals.completeTime = false;
      else totals.totalElapsedMs += durationMs;
      const distanceM = meters(a, b);
      const poorAccuracy = [a.accuracyM, b.accuracyM].some((value) => value !== null && value > MAX_ACCURACY_M);
      const gap = durationMs !== null && durationMs > MAX_GAP_MS;
      const invalid = paused || gap || badPosition.has(index) || badPosition.has(index + 1) || poorAccuracy || durationMs !== null && distanceM / (durationMs / 1e3) > MAX_SPEED_MPS || durationMs === null && distanceM > 2e3;
      const zA = badElevation.has(index) ? null : finite(a.elevationM);
      const zB = badElevation.has(index + 1) ? null : finite(b.elevationM);
      let elevationDelta = zA === null || zB === null ? null : zB - zA;
      if (elevationDelta !== null && durationMs !== null && Math.abs(elevationDelta) > Math.max(20, durationMs / 1e3 * 5)) elevationDelta = null;
      if (!invalid) {
        totals.hasDistance = true;
        if (elevationDelta !== null) totals.hasElevationChange = true;
      }
      edges.push({
        index,
        distanceM: invalid ? 0 : distanceM,
        durationMs,
        elevationDelta,
        invalid,
        // An interruption is not riding time: an explicit recorder pause, or a GPS gap (> MAX_GAP_MS without a pause marker).
        interruption: paused ? "PAUSE" : gap ? "GPS_GAP" : null,
        boundaryKind: pauseKinds.get(index) ?? boundaryKinds.get(index) ?? null
      });
    }
    let reference = null;
    for (const [index, point] of points.entries()) {
      const elevation = badElevation.has(index) ? null : finite(point.elevationM);
      if (elevation === null) continue;
      const edge = edges[index - 1];
      if (reference === null || edge && (edge.invalid || edge.elevationDelta === null)) {
        reference = elevation;
        continue;
      }
      const change = elevation - reference;
      if (change >= ELEVATION_HYSTERESIS_M) {
        totals.ascentM += change;
        reference = elevation;
      } else if (change <= -ELEVATION_HYSTERESIS_M) {
        totals.descentM -= change;
        reference = elevation;
      }
    }
    for (const [index, point] of points.entries()) {
      if (badPosition.has(index) || point.accuracyM > MAX_ACCURACY_M) continue;
      const sensorSpeed = finite(point.speedMps);
      if (sensorSpeed !== null && sensorSpeed >= 0 && sensorSpeed <= MAX_SPEED_MPS) {
        totals.maxSensorSpeedMps = Math.max(totals.maxSensorSpeedMps ?? -Infinity, sensorSpeed);
      }
      if (badElevation.has(index)) continue;
      const elevation = finite(point.elevationM);
      if (elevation !== null) totals.highestElevationM = Math.max(totals.highestElevationM ?? -Infinity, elevation);
    }
    return { edges, badElevation, badPosition };
  }
  function medianEdgeSpeed(edges, fromPoint, toPoint) {
    const speeds = [];
    for (let k = fromPoint; k < toPoint; k++) if (edges[k].durationMs) speeds.push(edges[k].distanceM / (edges[k].durationMs / 1e3));
    if (!speeds.length) return null;
    speeds.sort((a, b) => a - b);
    const middle = speeds.length >> 1;
    return speeds.length % 2 ? speeds[middle] : (speeds[middle - 1] + speeds[middle]) / 2;
  }
  function pointFeatures(points, edges, badElevation, liftLines) {
    const count = points.length;
    const times = points.map((point) => point.time == null ? null : Date.parse(point.time));
    const z = points.map((point, index) => badElevation.has(index) ? null : finite(point.elevationM));
    const chunkOf = new Int32Array(count);
    for (let index = 1; index < count; index++) {
      const edge = edges[index - 1];
      chunkOf[index] = chunkOf[index - 1] + (edge.invalid || edge.durationMs === null ? 1 : 0);
    }
    const intervals = edges.filter((edge) => !edge.invalid && edge.durationMs).map((edge) => edge.durationMs).sort((a, b) => a - b);
    const medianMs = intervals.length ? intervals[Math.floor(intervals.length / 2)] : 1e3;
    const half = Math.max(FEATURE_HALF_WINDOW_MS, medianMs * 1.5);
    const peakHalf = Math.max(PEAK_HALF_WINDOW_MS, medianMs);
    const cumulative = new Float64Array(count);
    for (let index = 1; index < count; index++) cumulative[index] = cumulative[index - 1] + edges[index - 1].distanceM;
    const windowOf = (index, halfMs) => {
      let lo = index, hi = index;
      while (lo > 0 && chunkOf[lo - 1] === chunkOf[index] && times[index] - times[lo - 1] <= halfMs) lo--;
      while (hi + 1 < count && chunkOf[hi + 1] === chunkOf[index] && times[hi + 1] - times[index] <= halfMs) hi++;
      return [lo, hi];
    };
    const features = new Array(count).fill(null);
    for (let index = 0; index < count; index++) {
      if (times[index] === null) continue;
      const [lo, hi] = windowOf(index, half);
      let n = 0, st = 0, sz = 0;
      for (let k = lo; k <= hi; k++) if (z[k] !== null) {
        n++;
        st += (times[k] - times[index]) / 1e3;
        sz += z[k];
      }
      let climbMps = null;
      const zMean = n ? sz / n : null;
      if (n >= 2) {
        const tMean = st / n;
        let stt = 0, stz = 0;
        for (let k = lo; k <= hi; k++) if (z[k] !== null) {
          const dt = (times[k] - times[index]) / 1e3 - tMean;
          stt += dt * dt;
          stz += dt * (z[k] - zMean);
        }
        climbMps = stt > 0 ? stz / stt : null;
      }
      const spanS = (times[hi] - times[lo]) / 1e3;
      const [peakLo, peakHi] = windowOf(index, peakHalf);
      const peakSpanS = (times[peakHi] - times[peakLo]) / 1e3;
      const peakMps = peakSpanS > 0 ? medianEdgeSpeed(edges, peakLo, peakHi) : null;
      const feature = {
        zMean,
        climbMps,
        speedMps: null,
        peakMps,
        peakLo,
        peakHi,
        label: "UNKNOWN",
        liftId: null
      };
      features[index] = feature;
      if (!(spanS > 0)) continue;
      const displacementM = meters(points[lo], points[hi]);
      const speedMps = displacementM / spanS;
      feature.speedMps = speedMps;
      if (climbMps !== null && climbMps >= HIKE_STEEP_CLIMB_MPS && speedMps >= HIKE_STEEP_MIN_MPS && speedMps < STATIONARY_MPS) {
        feature.label = "ASCENT";
        continue;
      }
      if (speedMps < STATIONARY_MPS) {
        feature.label = "STOP";
        continue;
      }
      if (climbMps !== null && climbMps >= LIFT_MIN_CLIMB_MPS && speedMps >= LIFT_MIN_MPS && speedMps <= LIFT_MAX_MPS && displacementM >= 10) {
        const lift = matchingLift(points[lo], points[hi], liftLines);
        if (lift) {
          feature.label = "LIFT";
          feature.liftId = lift.id;
          continue;
        }
        const pathM = cumulative[hi] - cumulative[lo];
        if (speedMps > GPS_LIFT_MIN_MPS && speedMps <= GPS_LIFT_MAX_MPS && climbMps >= GPS_LIFT_POINT_MIN_GRADE * speedMps && pathM > 0 && displacementM / pathM >= GPS_LIFT_MIN_STRAIGHTNESS) {
          feature.label = "LIFT_GPS";
          continue;
        }
      }
      if (climbMps !== null && climbMps >= HIKE_MIN_CLIMB_MPS && speedMps <= HIKE_MAX_MPS) feature.label = "ASCENT";
      else if (climbMps !== null ? climbMps <= -RUN_MIN_DROP_MPS && speedMps >= RUN_MIN_MPS || climbMps <= -RUN_STEEP_DROP_MPS || speedMps >= RUN_FAST_MPS && climbMps <= -RUN_FAST_MIN_DROP_MPS : speedMps >= RUN_NO_ELEVATION_MPS) feature.label = "RUN";
    }
    return { features, times };
  }
  function distanceToLift(point, lift) {
    let best = Infinity;
    for (const segment of lift.segments) {
      if (point.lat < segment.minLat - 2e-3 || point.lat > segment.maxLat + 2e-3 || point.lng < segment.minLng - 3e-3 || point.lng > segment.maxLng + 3e-3) continue;
      best = Math.min(best, distanceToLineSegment(point, segment));
    }
    return best;
  }
  function trackContext(track, edges, features, times, liftLines) {
    const liftById = new Map(liftLines.map((lift) => [lift.id, lift]));
    const context = {
      points: track.points,
      edges,
      features,
      liftById,
      duration: (startPoint, endPoint) => {
        let sum = 0;
        for (let index = startPoint; index < endPoint; index++) sum += edges[index].durationMs || 0;
        return sum;
      },
      distance: (startPoint, endPoint) => {
        let sum = 0;
        for (let index = startPoint; index < endPoint; index++) sum += edges[index].distanceM;
        return sum;
      },
      z: (index) => features[index]?.zMean ?? null,
      movedM: (startPoint, endPoint) => {
        let sum = 0;
        for (let index = startPoint; index < endPoint; index++) if (features[index]?.label !== "STOP") sum += edges[index].distanceM;
        return sum;
      },
      stopped: (startPoint, endPoint) => {
        let sum = 0;
        for (let index = startPoint; index < endPoint; index++) if (features[index]?.label === "STOP") sum += edges[index].durationMs || 0;
        return sum;
      },
      zRange: (startPoint, endPoint) => {
        let min = Infinity, max = -Infinity;
        for (let index = startPoint; index <= endPoint; index++) {
          const value = features[index]?.zMean;
          if (value != null) {
            min = Math.min(min, value);
            max = Math.max(max, value);
          }
        }
        return min <= max ? { min, max } : null;
      },
      inCorridor: (startPoint, endPoint, liftId) => {
        const lift = liftById.get(liftId);
        if (!lift) return false;
        for (let index = startPoint; index <= endPoint; index++) {
          if (edges[index - 1]?.invalid && edges[index]?.invalid) continue;
          if (distanceToLift(track.points[index], lift) > LIFT_CORRIDOR_M) return false;
        }
        return true;
      }
    };
    return context;
  }
  var round = (value, digits = 0) => value == null ? null : Number(value.toFixed(digits));
  function clusterEvidence(context, cluster, type) {
    const absorbedS = {};
    for (const group of cluster) if (group.raw !== type || group.invalid) {
      const key = group.invalid ? "INVALID_GPS" : group.raw;
      absorbedS[key] = (absorbedS[key] || 0) + context.duration(group.start, group.end) / 1e3;
    }
    for (const key of Object.keys(absorbedS)) absorbedS[key] = round(absorbedS[key]);
    let maxGapS = 0;
    for (let index = 1, last = cluster[0]; index < cluster.length; index++) {
      if (cluster[index].raw !== type) continue;
      maxGapS = Math.max(maxGapS, context.duration(last.end, cluster[index].start) / 1e3);
      last = cluster[index];
    }
    const start = cluster[0].start, end = cluster.at(-1).end;
    const zStart = context.z(start), zEnd = context.z(end);
    return {
      parts: cluster.filter((group) => group.raw === type).length,
      absorbedS,
      maxGapS: round(maxGapS),
      durationS: round(context.duration(start, end) / 1e3),
      movingS: round((context.duration(start, end) - context.stopped(start, end)) / 1e3),
      restS: round(context.stopped(start, end) / 1e3),
      distanceM: round(context.distance(start, end)),
      elevationChangeM: zStart === null || zEnd === null ? null : round(zEnd - zStart)
    };
  }
  var PASSES = {
    LIFT: {
      method: "lift_corridor_climb_v4",
      maxGapMs: LIFT_RIDE_MAX_GAP_MS,
      join(context, cluster, next) {
        const last = cluster.at(-1), first = cluster[0];
        const zRef = context.z(last.end);
        const range = context.zRange(last.end, next.start);
        if (zRef === null || !range || range.min < zRef - LIFT_MAX_DROP_M) return false;
        if (next.liftId === first.liftId) return context.inCorridor(last.end, next.start, first.liftId);
        return context.duration(last.end, next.start) <= LIFT_SWITCH_MAX_GAP_MS && context.inCorridor(last.end, next.start, first.liftId) && context.inCorridor(last.end, next.start, next.liftId);
      },
      confirm(context, cluster) {
        const evidence = clusterEvidence(context, cluster, "LIFT");
        if (!(evidence.durationS >= 60 && evidence.distanceM >= 100 && evidence.elevationChangeM >= 15)) return null;
        const byLift = /* @__PURE__ */ new Map();
        for (const group of cluster) if (group.raw === "LIFT") byLift.set(group.liftId, (byLift.get(group.liftId) || 0) + context.duration(group.start, group.end));
        const liftId = [...byLift].sort((a, b) => b[1] - a[1])[0][0];
        return { liftId, evidence: { ...evidence, liftId, reason: "climb along the lift line in its direction; short stops / noise on the line absorbed" } };
      }
    },
    // GPS-estimated lift ride (stored as LIFT without liftId, method GPS_LIFT_METHOD); runs after the line-matched pass,
    // so a ride on a known line always wins. Uncertain candidates are left for the later passes / UNKNOWN.
    LIFT_GPS: {
      method: GPS_LIFT_METHOD,
      finalType: "LIFT",
      direction: 1,
      maxGapMs: GPS_LIFT_MAX_GAP_MS,
      join(context, cluster, next) {
        const from = cluster.at(-1).end, to = next.start;
        const zRef = context.z(from);
        const range = context.zRange(from, to);
        if (zRef === null || range === null || range.min < zRef - LIFT_MAX_DROP_M) return false;
        if (context.movedM(from, to) <= GPS_LIFT_STOP_MOVE_M) return true;
        const p = context.points;
        const ride = headingCos(p[cluster[0].start], p[from], p[from], p[to]);
        const ahead = headingCos(p[from], p[to], p[next.start], p[Math.min(next.end, p.length - 1)]);
        if (!(ride >= GPS_LIFT_MIN_HEADING_COS && ahead >= GPS_LIFT_MIN_HEADING_COS)) return false;
        const gapM = meters(p[from], p[to]), durationMs = context.duration(from, to), zEnd = context.z(to);
        if (!(gapM > 0 && durationMs > 0 && zEnd !== null)) return false;
        const netSpeed = gapM / (durationMs / 1e3);
        const rideMovingMs = context.duration(cluster[0].start, from) - context.stopped(cluster[0].start, from);
        const rideSpeed = rideMovingMs > 0 ? context.movedM(cluster[0].start, from) / (rideMovingMs / 1e3) : 0;
        if (netSpeed > GPS_LIFT_MIN_MPS && netSpeed >= GPS_LIFT_GAP_SPEED_RATIO * rideSpeed && netSpeed <= GPS_LIFT_MAX_MPS && zEnd >= zRef - ELEVATION_HYSTERESIS_M) return true;
        const z0 = context.z(cluster[0].start), rideM = meters(p[cluster[0].start], p[from]);
        const rideGrade = z0 !== null && rideM > 0 ? (zRef - z0) / rideM : 0;
        return zEnd - zRef >= Math.max(GPS_LIFT_STOPPED_MIN_GRADE, GPS_LIFT_STOPPED_GRADE_RATIO * rideGrade) * gapM;
      },
      confirm(context, cluster) {
        const evidence = clusterEvidence(context, cluster, "LIFT_GPS");
        const start = cluster[0].start, end = cluster.at(-1).end;
        const straightM = meters(context.points[start], context.points[end]);
        const movedM = context.movedM(start, end);
        const movingSpeed = evidence.movingS > 0 ? movedM / evidence.movingS : null;
        if (!(evidence.durationS >= GPS_LIFT_MIN_DURATION_S && movedM >= GPS_LIFT_MIN_DISTANCE_M && evidence.elevationChangeM >= GPS_LIFT_MIN_CLIMB_M && straightM >= GPS_LIFT_SEGMENT_STRAIGHTNESS * movedM && evidence.elevationChangeM >= GPS_LIFT_MIN_GRADE * straightM && movingSpeed !== null && movingSpeed <= GPS_LIFT_MAX_MPS)) return null;
        return { evidence: {
          ...evidence,
          straightM: round(straightM),
          reason: "no lift line matched: steep, steady, straight climb at lift speed (GPS estimate)"
        } };
      }
    },
    ASCENT: {
      method: "hike_climb_v4",
      direction: 1,
      maxGapMs: HIKE_MAX_GAP_MS,
      join(context, cluster, next) {
        const zRef = context.z(cluster.at(-1).end);
        const range = context.zRange(cluster.at(-1).end, next.start);
        if (zRef === null || range === null || range.min < zRef - HIKE_MAX_DROP_M) return false;
        return context.movedM(cluster.at(-1).end, next.start) <= MAX_MOVING_GAP_M || context.z(next.start) >= zRef + GAP_CONTINUES_M;
      },
      confirm(context, cluster) {
        const evidence = clusterEvidence(context, cluster, "ASCENT");
        if (!(evidence.movingS >= 60 && evidence.elevationChangeM >= 10)) return null;
        const liftLikeS = evidence.absorbedS.LIFT_GPS || 0;
        if (evidence.durationS > 0 && liftLikeS / evidence.durationS > HIKE_MAX_LIFT_SHARE) return null;
        return { evidence: { ...evidence, reason: "slow sustained climb off any lift line; rests without descent absorbed" } };
      }
    },
    RUN: {
      method: "descent_merge_v4",
      direction: -1,
      maxGapMs: RUN_MAX_GAP_MS,
      join(context, cluster, next) {
        const zRef = context.z(cluster.at(-1).end);
        const range = context.zRange(cluster.at(-1).end, next.start);
        if (zRef === null || range === null) return context.duration(cluster.at(-1).end, next.start) <= 6e4;
        if (range.max > zRef + RUN_MAX_CLIMB_M) return false;
        return context.movedM(cluster.at(-1).end, next.start) <= MAX_MOVING_GAP_M || context.z(next.start) <= zRef - GAP_CONTINUES_M;
      },
      confirm(context, cluster) {
        const evidence = clusterEvidence(context, cluster, "RUN");
        const ok = evidence.elevationChangeM === null ? evidence.durationS >= 30 && evidence.distanceM >= 200 : evidence.durationS >= 30 && evidence.distanceM >= 100 && evidence.elevationChangeM <= -20 && -evidence.elevationChangeM >= RUN_MIN_GRADE * evidence.distanceM;
        return ok ? { evidence: { ...evidence, reason: "continuous descent; stops without climbing absorbed until a lift, hike-up or interruption" } } : null;
      }
    }
  };
  function mergePass(groups, type, context) {
    const rules = PASSES[type];
    const out = [];
    for (let index = 0; index < groups.length; ) {
      const group = groups[index];
      if (group.final || group.raw !== type || group.invalid) {
        out.push(group);
        index++;
        continue;
      }
      const cluster = [group];
      let last = index;
      for (let next = index + 1; next < groups.length; next++) {
        const candidate = groups[next];
        if (candidate.interruption || candidate.final) break;
        if (context.duration(groups[last].end, candidate.start) > rules.maxGapMs) break;
        if (candidate.raw !== type || candidate.invalid) continue;
        if (!rules.join(context, cluster, candidate)) break;
        for (let k = last + 1; k <= next; k++) cluster.push(groups[k]);
        last = next;
      }
      while (rules.direction) {
        const parts = cluster.map((item, position) => item.raw === type && !item.invalid ? position : -1).filter((position) => position >= 0);
        let cut = -1;
        for (let k = parts.length - 1; k >= 1 && cut < 0; k--) {
          if (context.stopped(cluster[parts[k - 1]].end, cluster[parts[k]].start) >= TAIL_STOP_MS) cut = parts[k - 1];
        }
        if (cut < 0) break;
        const before = context.z(cluster[cut].end), after = context.z(cluster.at(-1).end);
        if (before === null || after === null || (after - before) * rules.direction >= MIN_TAIL_CHANGE_M) break;
        cluster.length = cut + 1;
        last = index + cluster.length - 1;
      }
      const verdict = rules.confirm(context, cluster);
      if (verdict) out.push({
        final: rules.finalType || type,
        start: group.start,
        end: groups[last].end,
        liftId: verdict.liftId ?? null,
        method: rules.method,
        evidence: verdict.evidence
      });
      else out.push(...cluster);
      index = last + 1;
    }
    return out;
  }
  function settleFiller(groups, context) {
    const out = [];
    let span = [];
    const flush = () => {
      let items = span.map((group) => ({ label: group.raw === "STOP" && !group.invalid ? "STOP" : "UNKNOWN", start: group.start, end: group.end, parts: 1 }));
      const coalesce = () => {
        const merged = [];
        for (const item of items) {
          const last = merged.at(-1);
          if (last && last.label === item.label) {
            last.end = item.end;
            last.parts += item.parts;
          } else merged.push({ ...item });
        }
        items = merged;
      };
      coalesce();
      for (; ; ) {
        let shortest = -1;
        for (let index = 0; index < items.length; index++) {
          const length = context.duration(items[index].start, items[index].end);
          if (items.length > 1 && length < FILLER_MIN_MS && (shortest < 0 || length < context.duration(items[shortest].start, items[shortest].end))) shortest = index;
        }
        if (shortest < 0) break;
        const before = items[shortest - 1], after = items[shortest + 1];
        const target = !before ? after : !after ? before : context.duration(before.start, before.end) >= context.duration(after.start, after.end) ? before : after;
        items[shortest].label = target.label;
        coalesce();
      }
      for (const item of items) {
        const durationS = context.duration(item.start, item.end) / 1e3;
        const type = item.label === "STOP" && durationS >= 10 ? "STOP" : "UNKNOWN";
        out.push({
          final: type,
          start: item.start,
          end: item.end,
          liftId: null,
          method: type === "STOP" ? "stationary_v4" : "unclassified_v4",
          evidence: {
            parts: item.parts,
            durationS: round(durationS),
            distanceM: round(context.distance(item.start, item.end)),
            reason: type === "STOP" ? "not moving over the time window" : "movement without enough evidence for lift, hike-up or run"
          }
        });
      }
      span = [];
    };
    for (const group of groups) {
      if (group.final) {
        flush();
        out.push(group);
      } else if (group.interruption) {
        flush();
        out.push({
          final: "UNKNOWN",
          start: group.start,
          end: group.end,
          liftId: null,
          interruption: group.interruption,
          method: group.interruption === "PAUSE" ? `recording_pause_v4:${group.boundaryKind}` : "gps_gap_v4",
          evidence: {
            durationS: round(context.duration(group.start, group.end) / 1e3),
            reason: group.interruption === "PAUSE" ? "explicit recorder pause" : `no GPS fix for more than ${MAX_GAP_MS / 1e3} s`
          }
        });
      } else span.push(group);
    }
    flush();
    return out;
  }
  function trackAnalysis(track, liftLines, totals) {
    const { edges, badElevation, badPosition } = makeEdges(track, totals);
    const { features, times } = pointFeatures(track.points, edges, badElevation, liftLines);
    const context = trackContext(track, edges, features, times, liftLines);
    context.badElevation = badElevation;
    context.badPosition = badPosition;
    for (const [index, edge] of edges.entries()) if (!edge.invalid && features[index]?.label !== "STOP") totals.totalDistanceM += edge.distanceM;
    return context;
  }
  var emptyTotals = () => ({
    totalDistanceM: 0,
    ascentM: 0,
    descentM: 0,
    highestElevationM: null,
    totalElapsedMs: 0,
    completeTime: true,
    hasDistance: false,
    hasElevationChange: false,
    maxSensorSpeedMps: null
  });
  function rangeStats(context, startPoint, endPoint) {
    const { points, features, badElevation, badPosition } = context;
    let maxSpeedMps = null, descentM = 0, reference = null, top = null, bottom = null;
    for (let index = startPoint; index <= endPoint; index++) {
      const point = points[index];
      if (!badPosition.has(index) && !(point.accuracyM > MAX_ACCURACY_M)) {
        const sensor = finite(point.speedMps);
        const feature = features[index];
        const peak = feature && index < endPoint ? medianEdgeSpeed(context.edges, Math.max(feature.peakLo, startPoint), Math.min(feature.peakHi, endPoint)) : null;
        for (const speed of [sensor, peak]) if (speed != null && speed >= 0 && speed <= MAX_SPEED_MPS) maxSpeedMps = Math.max(maxSpeedMps ?? 0, speed);
      }
      const elevation = badElevation.has(index) ? null : finite(point.elevationM);
      if (elevation === null) continue;
      top = top === null ? elevation : Math.max(top, elevation);
      bottom = bottom === null ? elevation : Math.min(bottom, elevation);
      const edge = context.edges[index - 1];
      if (reference === null || index > startPoint && edge && (edge.invalid || edge.elevationDelta === null)) {
        reference = elevation;
        continue;
      }
      const change = elevation - reference;
      if (change <= -ELEVATION_HYSTERESIS_M) {
        descentM -= change;
        reference = elevation;
      } else if (change >= ELEVATION_HYSTERESIS_M) reference = elevation;
    }
    const durationMs = context.duration(startPoint, endPoint);
    const stoppedMs = context.stopped(startPoint, endPoint);
    return {
      distanceM: context.distance(startPoint, endPoint),
      durationMs,
      movingMs: durationMs - stoppedMs,
      stoppedMs,
      maxSpeedMps,
      descentM: top === null ? null : descentM,
      dropM: top === null ? null : top - bottom
    };
  }
  var STATION_RADIUS_M = 60;
  var GAP_LIFT_CORRIDOR_M = 80;
  var BOARDING_WINDOW_MS = 5 * 6e4;
  var GAP_LIFT_MIN_SPEED_MPS = 0.8;
  var GAP_LIFT_MAX_SPEED_MPS = 12;
  var GAP_LIFT_BOARDING_MS = 3 * 6e4;
  function inferGapLifts(points, edges, badElevation, liftLines) {
    if (!liftLines.length) return [];
    const time = (index) => points[index]?.time ? Date.parse(points[index].time) : null;
    const z = (index) => badElevation.has(index) ? null : finite(points[index].elevationM);
    const ranges = [];
    const taken = (index) => ranges.some((range) => index >= range.start && index < range.end);
    for (const [g, edge] of edges.entries()) {
      if (edge.interruption !== "GPS_GAP" || taken(g)) continue;
      const a = points[g], b = points[g + 1];
      let best = null;
      for (const lift of liftLines) {
        if (distanceToLift(a, lift) > GAP_LIFT_CORRIDOR_M || distanceToLift(b, lift) > GAP_LIFT_CORRIDOR_M) continue;
        const [e0, e1] = lift.ends;
        const known = e0.z !== null && e1.z !== null && Math.abs(e0.z - e1.z) >= 10;
        const bottom = known ? e0.z < e1.z ? e0 : e1 : meters(a, e0) <= meters(a, e1) ? e0 : e1;
        const top = bottom === e0 ? e1 : e0;
        const za = z(g), zb = z(g + 1);
        if (!(za !== null && zb !== null && zb - za >= 15 || meters(b, bottom) - meters(a, bottom) >= 50)) continue;
        let start = -1;
        for (let k = g; k >= 0; k--) {
          if (k < g && (edges[k].invalid || time(g) - time(k) > BOARDING_WINDOW_MS)) break;
          if (distanceToLift(points[k], lift) > GAP_LIFT_CORRIDOR_M || za !== null && z(k) !== null && z(k) > za + 10) break;
          if (meters(points[k], bottom) <= STATION_RADIUS_M) {
            start = k;
            break;
          }
        }
        if (start < 0) continue;
        let end = -1, low = za ?? -Infinity;
        for (let k = g + 1; k < points.length; k++) {
          if (k > g + 1 && edges[k - 1].interruption === "PAUSE") break;
          if (distanceToLift(points[k], lift) > GAP_LIFT_CORRIDOR_M) break;
          const zk = z(k);
          if (zk !== null && zk < low - 10) break;
          if (zk !== null) low = Math.max(low, zk);
          if (meters(points[k], top) <= STATION_RADIUS_M) {
            end = k;
            break;
          }
        }
        if (end < 0) continue;
        const zs = z(start), ze = z(end);
        const liftRise = known ? top.z - bottom.z : null;
        if (zs === null || ze === null || ze - zs < Math.max(15, liftRise ? liftRise * 0.5 : 0)) continue;
        const elapsedMs = time(end) - time(start);
        if (!(elapsedMs >= lift.lengthM / GAP_LIFT_MAX_SPEED_MPS * 1e3 && elapsedMs <= lift.lengthM / GAP_LIFT_MIN_SPEED_MPS * 1e3 + GAP_LIFT_BOARDING_MS)) continue;
        const fit = meters(points[start], bottom) + meters(points[end], top);
        if (!best || fit < best.fit) best = {
          start,
          end,
          liftId: lift.id,
          liftName: lift.name,
          fit,
          evidence: {
            liftId: lift.id,
            liftName: lift.name,
            bottomStationM: Math.round(meters(points[start], bottom)),
            topStationM: Math.round(meters(points[end], top)),
            elevationChangeM: Math.round(ze - zs),
            liftRiseM: liftRise === null ? null : Math.round(liftRise),
            liftLengthM: Math.round(lift.lengthM),
            durationS: Math.round(elapsedMs / 1e3),
            gapsS: edges.slice(start, end).filter((e) => e.interruption === "GPS_GAP").map((e) => Math.round(e.durationMs / 1e3)),
            reason: "no GPS fixes on the lift: last fix at its bottom station, first fix at its top station, climb and time fit the lift"
          }
        };
      }
      if (best) ranges.push(best);
    }
    return ranges.sort((x, y) => x.start - y.start);
  }
  function prepareTrack(track, liftLines, totals) {
    const context = trackAnalysis(track, liftLines, totals);
    return { context, gapLifts: inferGapLifts(track.points, context.edges, context.badElevation, liftLines) };
  }
  function groupTrack({ context, gapLifts }, classify = true) {
    const { edges, features } = context;
    const edgeFeature = (index) => features[index]?.label ? features[index] : features[index + 1];
    let groups = [];
    for (const [index, edge] of edges.entries()) {
      const inferred = gapLifts.find((range) => range.start <= index && index < range.end);
      if (inferred) {
        if (index === inferred.start) groups.push({
          final: "LIFT",
          estimated: true,
          start: inferred.start,
          end: inferred.end,
          liftId: inferred.liftId,
          method: "lift_gap_stations_v5",
          evidence: inferred.evidence
        });
        continue;
      }
      const feature = edge.invalid ? null : edgeFeature(index);
      const raw = feature?.label || "UNKNOWN";
      const liftId = raw === "LIFT" ? feature.liftId : null;
      const last = groups.at(-1);
      if (last && !edge.invalid && !last.invalid && last.raw === raw && last.liftId === liftId) last.end = index + 1;
      else groups.push({ raw, liftId, start: index, end: index + 1, invalid: edge.invalid, interruption: edge.interruption, boundaryKind: edge.boundaryKind });
    }
    if (classify) for (const type of ["LIFT", "LIFT_GPS", "ASCENT", "RUN"]) groups = mergePass(groups, type, context);
    return { groups: settleFiller(groups, context), context };
  }
  function analyzeRideActivity(activity2, {
    liftGeojson = null,
    liftReferenceStatus = liftGeojson ? "available" : "unavailable",
    liftReference = null,
    onStage = null
  } = {}) {
    const general = rideSportKind(activity2) === "general";
    if (general) {
      liftGeojson = null;
      liftReferenceStatus = "not_applicable";
      liftReference = null;
    }
    const liftLines = prepareLiftLines(liftGeojson);
    const totals = emptyTotals();
    const segments = [];
    const classified = [];
    const runStats = [];
    let hasTimedEdges = false;
    let totalPeakMps = null;
    onStage?.(liftLines.length ? "lift-match" : "gps");
    const prepared = activity2.tracks.map((track) => prepareTrack(track, liftLines, totals));
    if (liftLines.length) onStage?.("gps");
    const grouped = prepared.map((item) => groupTrack(item, !general));
    onStage?.("stats");
    for (const [trackIndex] of activity2.tracks.entries()) {
      const { groups, context } = grouped[trackIndex];
      if (context.edges.some((edge) => edge.durationMs !== null)) hasTimedEdges = true;
      for (const feature of context.features) {
        if (feature?.peakMps != null && feature.peakMps <= MAX_SPEED_MPS) totalPeakMps = Math.max(totalPeakMps ?? 0, feature.peakMps);
      }
      for (const group of groups) {
        const durationMs = context.duration(group.start, group.end);
        const distanceM = context.distance(group.start, group.end);
        const stats = group.final === "RUN" ? rangeStats(context, group.start, group.end) : null;
        if (stats) runStats.push({
          distanceM: stats.distanceM,
          dropM: stats.dropM,
          descentM: stats.descentM,
          durationMs: stats.durationMs,
          movingMs: stats.movingMs,
          maxSpeedMps: stats.maxSpeedMps
        });
        classified.push({
          type: group.final,
          method: group.method || null,
          durationMs,
          distanceM,
          interruption: group.interruption || null,
          estimated: Boolean(group.estimated),
          stoppedMs: ["RUN", "ASCENT"].includes(group.final) ? context.stopped(group.start, group.end) : 0,
          maxSpeedMps: stats?.maxSpeedMps ?? null,
          descentM: stats?.descentM ?? null
        });
        if (!general) segments.push({
          type: group.final,
          trackIndex,
          startPoint: group.start,
          endPoint: group.end,
          confidence: group.interruption ? 0.1 : group.estimated ? 0.6 : { LIFT: 0.85, RUN: 0.8, ASCENT: 0.7, STOP: 0.7, UNKNOWN: 0.1 }[group.final],
          method: group.method,
          liftId: group.liftId || null,
          evidence: group.evidence
        });
      }
    }
    const of = (type) => classified.filter((group) => group.type === type);
    const sum = (groups, field = "durationMs") => groups.reduce((total, group) => total + (group[field] || 0), 0);
    const runGroups = of("RUN");
    const ascentGroups = of("ASCENT");
    const runDistanceM = sum(runGroups, "distanceM");
    const runDurationMs = sum(runGroups);
    const runMovingMs = runDurationMs - sum(runGroups, "stoppedMs");
    const runMaxSpeedMps = runGroups.reduce((max, group) => group.maxSpeedMps == null ? max : Math.max(max ?? 0, group.maxSpeedMps), null);
    const runDescentM = runGroups.some((group) => group.descentM != null) ? sum(runGroups, "descentM") : null;
    const totalMaxSpeedMps = totals.maxSensorSpeedMps === null ? totalPeakMps : totalPeakMps === null ? totals.maxSensorSpeedMps : Math.max(totals.maxSensorSpeedMps, totalPeakMps);
    const timed = (value) => hasTimedEdges ? value : null;
    const elapsedMs = totals.completeTime && hasTimedEdges ? totals.totalElapsedMs : null;
    const movingMs = elapsedMs === null ? null : Math.max(0, elapsedMs - sum(of("STOP")) - sum(classified.filter((group) => group.interruption)));
    const summary = {
      analysisVersion: RIDE_ANALYSIS_VERSION,
      sportKind: general ? "general" : "winter",
      liftReferenceStatus,
      liftReference,
      // which map regions / data sources the lifts came from
      // Whole recording (every valid point, including time that is not riding: walking, unknown movement, transport).
      totalDistanceM: totals.hasDistance ? totals.totalDistanceM : null,
      totalAscentM: totals.hasElevationChange ? totals.ascentM : null,
      totalDescentM: totals.hasElevationChange ? totals.descentM : null,
      totalMaxSpeedMps,
      highestElevationM: totals.highestElevationM,
      totalElapsedMs: totals.completeTime && hasTimedEdges ? totals.totalElapsedMs : null,
      // Riding only (confirmed RUN segments). maxSpeedMps / descentM are the run-only values shown as ride statistics.
      runDistanceM: timed(runDistanceM),
      runDurationMs: timed(runDurationMs),
      runMovingMs: timed(runMovingMs),
      averageRunSpeedMps: runMovingMs > 0 ? runDistanceM / (runMovingMs / 1e3) : null,
      runMaxSpeedMps: timed(runMaxSpeedMps),
      runDescentM: timed(runDescentM),
      maxSpeedMps: timed(runMaxSpeedMps),
      descentM: timed(runDescentM),
      ascentM: totals.hasElevationChange ? totals.ascentM : null,
      rideCount: timed(runGroups.length),
      liftCount: timed(of("LIFT").length),
      // recorded = GPS fixes along the lift; estimated = across a GPS gap from station evidence (no fixes on the lift)
      liftCountRecorded: timed(of("LIFT").filter((group) => !group.estimated).length),
      liftCountEstimated: timed(of("LIFT").filter((group) => group.estimated).length),
      liftDurationMs: timed(sum(of("LIFT"))),
      liftEstimatedDurationMs: timed(sum(of("LIFT").filter((group) => group.estimated))),
      // lift rides with no lift line (GPS estimate); the rest of liftCount matched a registered lift line
      liftCountGpsEstimated: timed(of("LIFT").filter((group) => group.method === GPS_LIFT_METHOD).length),
      // Hike-up: total time, of which moving and resting.
      ascentDurationMs: timed(sum(ascentGroups)),
      ascentMovingMs: timed(sum(ascentGroups) - sum(ascentGroups, "stoppedMs")),
      ascentRestMs: timed(sum(ascentGroups, "stoppedMs")),
      stopDurationMs: timed(sum(of("STOP"))),
      unknownDurationMs: timed(sum(of("UNKNOWN").filter((group) => !group.interruption))),
      pauseDurationMs: timed(sum(classified.filter((group) => group.interruption === "PAUSE"))),
      gpsGapDurationMs: timed(sum(classified.filter((group) => group.interruption === "GPS_GAP"))),
      runStats,
      // per RUN segment, in segment order (the run list reads these instead of computing them on screen)
      movingMs,
      averageSpeedMps: movingMs > 0 && totals.hasDistance ? totals.totalDistanceM / (movingMs / 1e3) : null
    };
    return { segments, summary };
  }
  var matchedLiftRegions = (activity2, catalog) => rideSportKind(activity2) === "general" ? [] : matchRegions(activity2.tracks.flatMap((track) => track.points), catalog).slice(0, 3).map((region) => ({ id: region.id, label: region.label, skiDataVersion: region.skiDataVersion || "" }));

  // src/ride-analysis-worker.mjs
  var activity = null;
  var recordId = null;
  var result = null;
  var committing = false;
  function analyse(reference) {
    const { segments, summary } = analyzeRideActivity(activity, { ...reference, onStage: (stage) => self.postMessage({ type: "stage", stage }) });
    result = { segments, summary };
    self.postMessage({ type: "result", segments, summary });
  }
  async function commit() {
    if (!recordId || !result || committing) return;
    committing = true;
    try {
      await saveRideActivityAnalysis(recordId, result);
      self.postMessage({ type: "saved" });
    } catch (error) {
      let missing = false;
      try {
        missing = !await getRideActivity(recordId);
      } catch {
      }
      self.postMessage({ type: "save-error", missing, message: String(error?.message || error) });
    }
  }
  self.onmessage = async ({ data }) => {
    try {
      if (data?.type === "start") {
        recordId = data.activity ? null : data.id;
        activity = data.activity || await getRideActivity(data.id);
        if (!activity) throw new Error(`RideActivity ${data.id} was not found`);
        if (data.reference) analyse(data.reference);
        else self.postMessage({ type: "regions", regions: matchedLiftRegions(activity, data.catalog || []) });
      } else if (data?.type === "lifts" && activity) analyse(data.reference);
      else if (data?.type === "commit") await commit();
    } catch (error) {
      self.postMessage({ type: "error", message: String(error?.message || error) });
    }
  };
})();
