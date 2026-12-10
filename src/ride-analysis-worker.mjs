// MY RIDE analysis Web Worker (built to dist/ride-analysis-worker.js by scripts/build-ride-import.mjs).
// All GPS segment analysis and ride statistics run here, off the screen thread, on the user's device.
// Protocol (ride-analysis-runner.mjs is the other side):
//   app -> {type: 'start', id | activity, catalog, reference?}
//          id: read the stored record from IndexedDB; activity: a not yet saved record (import preview).
//          reference given: analyse with it at once (GPS-only re-run); else reply with the matched map regions.
//   worker -> {type: 'regions', regions}     app -> {type: 'lifts', reference}   (lift data is loaded by the app)
//   worker -> {type: 'stage', stage}         'lift-match' (only with lift lines) | 'gps' | 'stats'
//   worker -> {type: 'result', segments, summary} | {type: 'error', message}
//   app -> {type: 'commit'}   (stored records only, and only while the job is still current: in time, not cancelled)
//   worker -> {type: 'saved'} | {type: 'save-error', missing, message}
// The worker writes only after the app approved the result: saveRideActivityAnalysis reads the latest record inside
// one readwrite transaction and replaces only segments / summary (GPS, name and the separate edit store untouched);
// a record deleted meanwhile is not created again (the transaction aborts).
import {analyzeRideActivity, matchedLiftRegions} from '../dist/ride-activity-analysis.mjs';
import {getRideActivity, saveRideActivityAnalysis} from '../dist/ride-activity-store.mjs';

let activity = null, recordId = null, result = null, committing = false;

function analyse(reference) {
  const {segments, summary} = analyzeRideActivity(activity, {...reference, onStage: stage => self.postMessage({type: 'stage', stage})});
  result = {segments, summary};
  self.postMessage({type: 'result', segments, summary});
}

async function commit() {
  if (!recordId || !result || committing) return; // nothing to save, or already saving (one write per job)
  committing = true;
  try {
    await saveRideActivityAnalysis(recordId, result);
    self.postMessage({type: 'saved'});
  } catch (error) {
    let missing = false;
    try { missing = !(await getRideActivity(recordId)); } catch { /* cannot tell */ }
    self.postMessage({type: 'save-error', missing, message: String(error?.message || error)});
  }
}

self.onmessage = async ({data}) => {
  try {
    if (data?.type === 'start') {
      recordId = data.activity ? null : data.id;
      activity = data.activity || await getRideActivity(data.id);
      if (!activity) throw new Error(`RideActivity ${data.id} was not found`);
      if (data.reference) analyse(data.reference);
      else self.postMessage({type: 'regions', regions: matchedLiftRegions(activity, data.catalog || [])});
    } else if (data?.type === 'lifts' && activity) analyse(data.reference);
    else if (data?.type === 'commit') await commit();
  } catch (error) {
    self.postMessage({type: 'error', message: String(error?.message || error)});
  }
};
