// POWDERLINE hourly weather watch, Supabase Edge runtime: ONE region per invocation with the existing pipeline
// (scripts/weather-model-watch-run.mjs runWatch: meta check -> only new model runs -> Best Match when due -> existing
// multi-model formula -> validated publication + manifest). Nothing in the formula / validation / storage layout changes;
// this file only chooses the region, the limits of one Edge invocation and the daily / monthly request budget.
import {collectModel, collectBestMatch, runWatch, createSupabaseOps, failureSummary} from '../../../scripts/weather-model-watch-run.mjs';
import {regionTargets, readMeta, runnerId, itemCost, evaluateAlerts, rawPruneCandidates, TRANSIENT_ERROR,
  RAW_KEEP_MS, RAW_PRUNE_BATCH, RAW_PRUNE_LIST_LIMIT,
  createSupabaseStateStore, createSupabaseRawStore, createSupabasePublicStore} from '../../../scripts/weather-model-watch.mjs';
import {collectRegion, REGION_BUDGET_MS} from '../../../scripts/weather-collect.mjs';
import {weatherRegionById, registerRuntimeRegion} from '../../../scripts/weather-regions.mjs';
import {buildContext, createRegistryClient, dynamicLimit, hideOldOriginals, maintainRegistry} from '../../../scripts/weather-registry.mjs';
import {primarySkiAreas, fetchDemElevations} from '../../../scripts/weather-points.mjs';
import {LIMITS} from '../../../scripts/weather-api-usage.mjs';
import {setConfig} from '../../../scripts/weather-multimodel-engine.mjs';
import multimodelConfig from '../../../scripts/weather-multimodel-config.json' with {type: 'json'};

// The multi-model config travels in the module bundle (no file read at run time); same file, same values.
setConfig(multimodelConfig);

// 15 regions, the same ids and order as the GitHub watch (primarySkiAreas).
export const REGION_ORDER = Object.keys(primarySkiAreas);
// Open-Meteo weighted calls. Internal daily target below the official 10,000/day; monthly stop at 90 % of 300,000.
export const DAILY_TARGET_WEIGHTED = 7000;
export const MONTHLY_CAP_WEIGHTED = Math.floor(LIMITS.per_month * 0.9);
// One invocation must end inside the Edge wall clock (150 s on the free plan): new model requests start only within
// MODEL_WINDOW_MS, Best Match gets at most BM_WINDOW_MS, the lease expires quickly if the isolate is killed.
export const MODEL_WINDOW_MS = 40000;
export const BM_WINDOW_MS = 45000;
export const LEASE_TTL_S = 180;
export const LEASE_RENEW_MS = 60000;

// Targets and model request coordinates from the configured points (the same points the collector requests and the
// Best Match file carries), not from GitHub-written files.
const readBm = id => ({points: weatherRegionById[id]?.points || []});
const readBmText = async id => JSON.stringify(readBm(id));
export const targetsFor = ids => regionTargets(ids, {readBm});

// Regions of this invocation: the 15 above plus the registered ones (weather-registry.mjs). Throws when the catalogue
// cannot be read: the tick is skipped and the next minute tries again (an inactive region is never collected by guess).
export async function loadContext({url, serviceKey, fetchImpl = fetch}) {
  const client = createRegistryClient({url, serviceKey, fetchImpl});
  const ctx = {...buildContext(await client.load()), client};
  for (const region of ctx.dynamic.values()) registerRuntimeRegion(region);
  return ctx;
}
// Idle tick: status changes + at most one registration.
export const maintain = ({ctx, stores, holder = runnerId(), now = Date.now(), fetchDem = fetchDemElevations, monthUsedBeforeToday = 0}) =>
  maintainRegistry({ctx, client: ctx.client, store: stores.store, fetchDem, holder, now, dailyLimit: budget({monthUsedBeforeToday})().limit_weighted});

export function supabaseStores(url, serviceKey) {
  return {
    store: createSupabaseStateStore({url, serviceKey}),
    rawStore: createSupabaseRawStore({url, serviceKey}),
    publicStore: createSupabasePublicStore({url, serviceKey}),
    ops: createSupabaseOps({url, serviceKey})
  };
}

// Daily limit for the planner (it subtracts today's recorded usage itself) capped by what is left of the month.
// A registered region leaves the rest-of-day reserve of the 15 regions untouched.
export function budget({monthUsedBeforeToday = 0, dynamic = false, now = Date.now()} = {}) {
  const total = Math.max(0, Math.min(DAILY_TARGET_WEIGHTED, MONTHLY_CAP_WEIGHTED - monthUsedBeforeToday));
  const limit = dynamic ? dynamicLimit(total, now) : total;
  return () => ({limit_weighted: limit, cost: model => itemCost(model)});
}

// Best Match collector with a shorter region time budget (same collector; only its clock-based deadline moves).
const collectBmWithin = windowMs => region => collectBestMatch(region, {
  collect: id => collectRegion(id, {now: () => Date.now() + (REGION_BUDGET_MS - windowMs), saveOutput: false})
});

// Region API failure that should count toward the cross-region outage stop: nothing succeeded and every error was
// transient (timeout / network / 429 / 5xx), or the single-region outage guard tripped (all meta requests failed).
export function transientFailure(out) {
  if (out?.outage) return true;
  const results = out?.results || [];
  const bm = out?.report?.best_match || {};
  const errors = [...results.filter(r => !r.ok).map(r => r.error), ...(bm.failed || []).map(f => f.error)];
  const anyOk = results.some(r => r.ok) || (bm.collected || []).length > 0;
  return !anyOk && errors.length > 0 && errors.every(e => TRANSIENT_ERROR.test(String(e || '')));
}

// One region. Alerts are evaluated once per hourly run over all regions (finalizeAlerts), so the per-region run gets
// an ops object without incident handling (a healthy region must not close another region's incident).
export async function runRegion(region, {stores, holder = runnerId(), monthUsedBeforeToday = 0, publish = true, ctx = null}) {
  // Checked before any API request: switched off or no longer admitted -> nothing is requested.
  if (ctx?.enabled && !ctx.ids.includes(region)) return {region, status: 'skipped', reason: 'not_active', transient: false};
  const own = ctx?.dynamic?.get(region);
  const store = own ? {...stores.store, load: async () => hideOldOriginals(await stores.store.load(), new Map([[region, own]]))} : stores.store;
  const targets = targetsFor([region]);
  if (!targets.length) return {region, status: 'no_target', transient: false};
  const country = targets[0].country;
  // Housekeeping (usage-log cleanup, raw-original pruning: a full bucket walk) runs once per hourly run in
  // finalizeAlerts, not in every region invocation.
  const ops = {...stores.ops, getIncident: async () => null, applyAlerts: async () => 0, cleanup: async () => 0};
  const {list: _list, delete: _delete, ...rawStore} = stores.rawStore;
  const out = await runWatch({targets, store, rawStore, publicStore: stores.publicStore, ops, holder, publish,
    budgetFor: budget({monthUsedBeforeToday, dynamic: Boolean(own)}),
    collectBm: collectBmWithin(BM_WINDOW_MS),
    readMetaFn: h => readMeta({holder: h}),
    collect: item => collectModel(item, {country, readBmText}),
    checkBudgetMs: MODEL_WINDOW_MS, ttlSeconds: LEASE_TTL_S, renewEveryMs: LEASE_RENEW_MS});
  const bm = out.report?.best_match || {};
  return {
    region, status: out.status, holder,
    items: out.results?.length ?? 0, ok: out.results?.filter(r => r.ok).length ?? 0, not_tried: out.not_tried?.length ?? 0,
    budget: out.plan?.budget || null,
    best_match: {due: bm.due?.length ?? 0, collected: bm.collected?.length ?? 0, failed: bm.failed?.length ?? 0, skipped: bm.skipped?.map(s => s.reason) ?? [],
      requests: bm.requests ?? 0, weighted: bm.weighted ?? 0},
    published: (out.report?.published || []).map(p => p.published_at),
    publish_skipped: (out.report?.publish_skipped || []).map(p => p.reason),
    failures: out.status === 'committed' ? failureSummary(out) : [],
    outage: out.outage || null,
    transient: transientFailure(out)
  };
}

// Raw originals housekeeping budget inside the finalize invocation (Edge wall clock 150 s).
export const PRUNE_BUDGET_MS = 60000;
export const STATE_MAX_ITEMS = 1000;
const MAX_ERRORS_KEPT = 5;
const errText = e => String(e?.message || e).slice(0, 200);
// AbortSignal for one request: never runs past the prune deadline.
const signalFor = ms => (typeof AbortSignal?.timeout === 'function' ? AbortSignal.timeout(Math.max(1000, ms)) : undefined);

// Delete unreferenced originals older than 72 h. Caller holds the lease. One RPC lists the expired objects (oldest
// first); before every batch of RAW_PRUNE_BATCH the lease is renewed and the raw / pending references are re-read, so
// an original that became referenced is kept. A failed batch is recorded and the next one still runs; anything not
// deleted (budget, failure, list limit) is listed again on the next run. Never throws.
export async function pruneRaw({store, rawStore, holder, now = Date.now(), clock = Date.now, budgetMs = PRUNE_BUDGET_MS,
  batchSize = RAW_PRUNE_BATCH, listLimit = RAW_PRUNE_LIST_LIMIT}) {
  const t0 = clock(), deadline = t0 + budgetMs;
  const out = {status: 'ok', listed: 0, candidates: 0, protected: 0, deleted: 0, unconfirmed: 0, failed: 0, remaining: 0,
    batches: 0, failed_batches: 0, more_listed: false, errors: [], ms: 0};
  const done = status => { out.status = status; out.ms = clock() - t0; if (!out.errors.length) delete out.errors; return out; };
  if (!rawStore?.listExpired || !rawStore?.deleteMany) return done('skipped');
  // Fail safe: without a complete reference list nothing is deleted (an empty or cut-off state would leave originals in
  // use unprotected; PostgREST returns at most 1000 rows).
  const loadRefs = async () => {
    const state = await store.load();
    const items = Object.values(state.targets || {}).flatMap(reg => Object.values(reg).flatMap(mod => Object.values(mod)));
    if (!items.some(it => it.raw?.path) || items.length >= STATE_MAX_ITEMS) throw new Error(`reference list incomplete (${items.length} items)`);
    return state;
  };
  let candidates;
  try {
    const listed = await rawStore.listExpired({olderThan: now - RAW_KEEP_MS, limit: listLimit, signal: signalFor(deadline - clock())});
    out.listed = listed.length;
    out.more_listed = listed.length >= listLimit;
    candidates = rawPruneCandidates(listed, await loadRefs(), now);
    out.candidates = candidates.length;
    out.protected = listed.length - candidates.length;
  } catch (e) { out.errors.push(`list: ${errText(e)}`); return done('error'); }

  for (let i = 0; i < candidates.length; i += batchSize) {
    const pending = candidates.length - i;
    if (clock() >= deadline) { out.remaining = pending; return done('budget_exhausted'); }
    let batch;
    try {
      if (!(await store.acquire(holder, LEASE_TTL_S))) { out.remaining = pending; return done('lease_lost'); }
      // Re-check references right before deleting: only still-unreferenced, still-expired objects go.
      batch = rawPruneCandidates(candidates.slice(i, i + batchSize), await loadRefs(), now);
    } catch (e) {
      out.errors.push(`recheck: ${errText(e)}`); out.remaining = pending; return done('error');
    }
    out.protected += Math.min(batchSize, pending) - batch.length;
    if (!batch.length) continue;
    out.batches++;
    try {
      const gone = await rawStore.deleteMany(batch.map(r => r.path), {signal: signalFor(deadline - clock())});
      if (gone === null) out.unconfirmed += batch.length;
      else { out.deleted += gone.length; out.failed += batch.length - gone.length; }
    } catch (e) {
      out.failed += batch.length; out.failed_batches++;
      if (out.errors.length < MAX_ERRORS_KEPT) out.errors.push(`delete batch ${out.batches}: ${errText(e)}`);
    }
  }
  return done(out.failed_batches ? 'partial' : 'ok');
}

// Admin staleness alerts once per hourly run, over all regions, with the existing rules and RPCs (lease held).
// The alert result is handed to onAlerts BEFORE the raw prune starts, and the prune result to onPrune, so an
// interrupted prune never hides the alert outcome. Returns {...alerts result, prune}.
export async function finalizeAlerts({stores, ctx = null, holder = runnerId(), now = Date.now(), onAlerts, onPrune, pruneOpts = {}}) {
  const {store, ops} = stores;
  if (!(await store.acquire(holder, LEASE_TTL_S))) return {status: 'lease_busy'};
  try {
    const state = await store.load();
    const {incident, alerts, stale} = evaluateAlerts({state: ctx ? hideOldOriginals(state, ctx.dynamic) : state, targets: targetsFor(ctx?.ids || REGION_ORDER), incident: await ops.getIncident(), now});
    let applied = 0;
    if (incident || alerts.length) applied = await ops.applyAlerts(holder, incident, alerts);
    // Same housekeeping the per-check pipeline did: usage log older than 3 days.
    let cleaned = 0;
    try { cleaned = await ops.cleanup(); } catch { /* housekeeping only */ }
    const result = {status: 'ok', stale_items: stale.length, alerts: applied, incident_open: Boolean(incident && !incident.closed_at), cleaned};
    if (onAlerts) { try { await onAlerts(result); } catch { /* recording only */ } }
    // Raw originals no longer referenced and older than 72 h (lease kept; renewed before every batch).
    let prune;
    if (await store.acquire(holder, LEASE_TTL_S).catch(() => false)) prune = await pruneRaw({store, rawStore: stores.rawStore, holder, now, ...pruneOpts});
    else prune = {status: 'lease_lost', deleted: 0};
    if (onPrune) { try { await onPrune(prune); } catch { /* recording only */ } }
    return {...result, prune};
  } finally { await store.release(holder); }
}
