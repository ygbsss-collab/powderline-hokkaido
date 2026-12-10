// Runs one MY RIDE analysis in the Web Worker (dist/ride-analysis-worker.js) with the time limits of each stage.
// Jobs run one after another (never two workers at once); each job gets a fresh worker that is terminated at its end,
// so a failed or stuck job cannot affect the next one.
//
// Limits (one try each, except the lift data):
//   lift data      at most 2 tries per region, all regions together within 10 s (loadLiftData); on failure: no lift data
//   lift matching  5 s ('lift-match' stage) -> on timeout the worker is stopped and the GPS-based analysis runs once
//                  in a fresh worker without lift lines (lift data: unavailable)
//   GPS analysis   10 s ('gps' stage) -> failure
//   statistics     5 s ('stats' stage) -> failure
//   whole job      30 s -> failure
// A job settles once: a result or message arriving after a timeout / failure is ignored (the worker is terminated).
// Saving (stored records, {id}): the result must arrive within the limits above; then the runner approves it and the
// worker writes it (10 s save limit). A timed-out or cancelled job is never approved, and the job counts as done only
// after the worker confirmed the write. On failure nothing is saved, so results already stored stay as they were.
import {loadLiftData} from '../dist/ride-activity-analysis.mjs';

export const ANALYSIS_LIMITS = Object.freeze({total: 30000, 'lift-match': 5000, gps: 10000, stats: 5000, save: 10000});

export class RideAnalysisError extends Error {
  constructor(code, message) { super(message); this.name = 'RideAnalysisError'; this.code = code; }
}

const workerUrl = () => new URL('ride-analysis-worker.js', document.baseURI).href;

let chain = Promise.resolve();
let activeJob = null; // {id, cancel} of the running job
// input: {id} for a stored record (analysed and saved by the worker; resolves {summary} once saved), or {activity} for a
// not yet saved one (import preview; resolves {segments, summary}, nothing saved).
export function runAnalysisInWorker(input) {
  const run = chain.then(() => runJob(input));
  chain = run.catch(() => {});
  return run;
}

// The record is being deleted: stop its running job before it can save (a save already confirmed stays; a save in
// progress on a deleted record aborts in the store and is not created again).
export function cancelAnalysisJob(id) {
  if (activeJob && activeJob.id === id) activeJob.cancel();
}

function runJob({id = null, activity = null}) {
  return new Promise((resolve, reject) => {
    const engine = globalThis.PowderlineMapEngine || null;
    let catalog = [];
    try { catalog = engine?.regions?.() || []; } catch { /* no region list: analysed without lift data */ }
    let worker = null, settled = false, stageTimer = null, saveTimer = null, regions = [], gpsOnly = false, approved = false;
    const saving = Boolean(id) && !activity;

    const cleanup = () => {
      clearTimeout(totalTimer); clearTimeout(stageTimer); clearTimeout(saveTimer);
      worker?.terminate(); worker = null;
      if (activeJob?.id === id) activeJob = null;
    };
    const fail = (code, message) => { if (settled) return; settled = true; cleanup(); reject(new RideAnalysisError(code, message)); };
    const done = result => { if (settled) return; settled = true; cleanup(); resolve(result); };
    activeJob = {id, cancel: () => { if (!approved) fail('CANCELLED', 'analysis cancelled'); }};
    const totalTimer = setTimeout(() => fail('TIMEOUT_TOTAL', `analysis exceeded ${ANALYSIS_LIMITS.total} ms`), ANALYSIS_LIMITS.total);

    const onStageTimeout = stage => {
      if (settled) return;
      if (stage === 'lift-match' && !gpsOnly) {
        gpsOnly = true;
        worker?.terminate(); worker = null;
        start({liftGeojson: null, liftReferenceStatus: 'unavailable',
          liftReference: {regions: regions.map(region => ({id: region.id, label: region.label})), liftMatchTimedOut: true}});
        return;
      }
      fail(stage === 'stats' ? 'TIMEOUT_STATS' : 'TIMEOUT_GPS', `${stage} exceeded ${ANALYSIS_LIMITS[stage]} ms`);
    };

    let summary = null;
    async function handle(data, current) {
      if (data?.type === 'regions') {
        regions = Array.isArray(data.regions) ? data.regions : [];
        let reference;
        try { reference = await loadLiftData(regions, {loadSkiData: engine?.skiData}); }
        catch { reference = {liftGeojson: null, liftReferenceStatus: 'unavailable', liftReference: null}; }
        if (!settled && worker === current) current.postMessage({type: 'lifts', reference});
      } else if (data?.type === 'stage') {
        clearTimeout(stageTimer);
        const limit = ANALYSIS_LIMITS[data.stage];
        if (limit) stageTimer = setTimeout(() => onStageTimeout(data.stage), limit);
      } else if (data?.type === 'result') {
        if (!saving) { done({segments: data.segments, summary: data.summary}); return; }
        // in time and still current: approve the write; from here only the save limit applies
        approved = true;
        clearTimeout(totalTimer); clearTimeout(stageTimer);
        saveTimer = setTimeout(() => fail('TIMEOUT_SAVE', `save exceeded ${ANALYSIS_LIMITS.save} ms`), ANALYSIS_LIMITS.save);
        summary = data.summary;
        current.postMessage({type: 'commit'});
      } else if (data?.type === 'saved') {
        if (approved) done({summary});
      } else if (data?.type === 'save-error') {
        fail(data.missing ? 'NOT_FOUND' : 'SAVE_FAILED', data.message || 'save failed');
      } else if (data?.type === 'error') {
        fail('ANALYSIS_ERROR', data.message || 'analysis error');
      }
    }

    function start(reference) {
      clearTimeout(stageTimer);
      let current;
      try {
        if (typeof Worker !== 'function') throw new Error('Web Worker is not supported');
        current = new Worker(workerUrl());
      } catch (error) {
        fail('WORKER_UNAVAILABLE', String(error?.message || error));
        return;
      }
      worker = current;
      current.onmessage = ({data}) => { if (!settled && worker === current) void handle(data, current); };
      current.onerror = event => { event?.preventDefault?.(); if (worker === current) fail('WORKER_ERROR', event?.message || 'worker error'); };
      current.onmessageerror = () => { if (worker === current) fail('WORKER_ERROR', 'worker message could not be read'); };
      try { current.postMessage({type: 'start', id, activity, catalog, reference}); }
      catch (error) { fail('WORKER_ERROR', String(error?.message || error)); }
    }

    start(null);
  });
}
