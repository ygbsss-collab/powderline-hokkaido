// Garmin Connect link for MY RIDE: UI state only for now.
// The real flow (OAuth, token storage, Activity API -> FIT import) plugs in at the three actions below;
// the MY RIDE screen only reads `status` and calls connect / importActivities / disconnect.
//
// status: 'disconnected' (미연동) | 'connected' (연동됨) | 'syncing' (동기화 중)

const listeners = new Set();
const garmin = {status: 'disconnected', notice: null};

function set(patch) {
  Object.assign(garmin, patch);
  listeners.forEach(fn => fn(garmin));
}

export const GARMIN_STATUS = Object.freeze({DISCONNECTED: 'disconnected', CONNECTED: 'connected', SYNCING: 'syncing'});

export function garminState() { return garmin; }

export function onGarminChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

// Placeholder notice (Korean source text; translated by the MY RIDE screen).
const NOT_READY = 'Garmin 연동은 준비 중입니다. 지금은 FIT 파일을 내보내 "외부 GPS 기록 가져오기"로 불러올 수 있습니다.';

// TODO(garmin): start OAuth, persist the link, then set({status: 'connected'}).
export async function connectGarmin() {
  set({notice: NOT_READY});
}

// TODO(garmin): fetch recent ski/snowboard activities and hand each FIT file to the MY RIDE importer.
export async function importGarminActivities() {
  if (garmin.status !== GARMIN_STATUS.CONNECTED) return;
  set({status: GARMIN_STATUS.SYNCING, notice: null});
  try {
    // await fetch activities + import here
  } finally {
    set({status: GARMIN_STATUS.CONNECTED});
  }
}

// TODO(garmin): revoke the token on the server, then clear the link.
export async function disconnectGarmin() {
  set({status: GARMIN_STATUS.DISCONNECTED, notice: null});
}

export function clearGarminNotice() { if (garmin.notice) set({notice: null}); }
// 'connected' is set only by connectGarmin after a real link: nothing else may show the card as connected.
