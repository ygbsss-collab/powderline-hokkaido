// POWDERLINE powder alerts (파우더 알림): per account and favourite region — on/off, threshold, forecast window.
// Stored in public.powder_alert_preferences (RLS: own rows) and cached on the device per account, so the setting shows
// at once and follows the account to other devices. The favourites module forwards the account and the Supabase client.
// The check itself runs on the server (weather-hourly finalize); this file only keeps the setting.
(function (root) {
  'use strict';

  const PREFIX = 'powderline.powderAlerts.v1.';
  const THRESHOLDS = [10, 20, 30, 50], WINDOWS = [24, 48, 72];
  const DEFAULT = {enabled: false, threshold_cm: 20, window_hours: 24};
  let userId = '', clientOf = () => null, prefs = new Map(), syncing = null, again = false, serverMissing = false;
  const listeners = new Set();

  const read = id => {
    try {
      const v = JSON.parse(root.localStorage.getItem(PREFIX + id) || 'null');
      return new Map((Array.isArray(v?.items) ? v.items : []).filter(r => r?.region_id).map(r => [r.region_id, r]));
    } catch { return new Map(); }
  };
  const save = () => {
    if (!userId) return;
    try { root.localStorage.setItem(PREFIX + userId, JSON.stringify({v: 1, items: [...prefs.values()]})); } catch (e) { console.warn('Powder alert cache write failed:', e); }
  };
  const notify = () => listeners.forEach(fn => { try { fn(); } catch { /* UI only */ } });
  const valid = r => THRESHOLDS.includes(Number(r.threshold_cm)) && WINDOWS.includes(Number(r.window_hours));

  function get(regionId) {
    const r = prefs.get(regionId);
    return r && valid(r) ? {enabled: Boolean(r.enabled), threshold_cm: Number(r.threshold_cm), window_hours: Number(r.window_hours), pending: Boolean(r.dirty)} : {...DEFAULT, pending: false};
  }
  // Partial change of one region ({enabled} | {threshold_cm} | {window_hours}). Kept on the device first, then sent.
  function set(regionId, change) {
    if (!userId || !regionId) return false;
    const next = {...get(regionId), ...change};
    if (!valid(next)) return false;
    prefs.set(regionId, {region_id: regionId, enabled: Boolean(next.enabled), threshold_cm: next.threshold_cm, window_hours: next.window_hours, dirty: true});
    save();
    notify();
    void sync();
    return true;
  }
  function setAccount(id, getClient) {
    if (typeof getClient === 'function') clientOf = getClient;
    id = id || '';
    if (id !== userId) { userId = id; prefs = id ? read(id) : new Map(); serverMissing = false; notify(); }
    if (id) void sync();
  }
  // Signed out: unsent changes stay under their account for its next login; everything else leaves the device.
  function forget(id) {
    if (!id) return;
    const source = id === userId ? prefs : read(id);
    const left = [...source.values()].filter(r => r.dirty);
    try {
      if (left.length) root.localStorage.setItem(PREFIX + id, JSON.stringify({v: 1, items: left}));
      else root.localStorage.removeItem(PREFIX + id);
    } catch { /* storage unavailable */ }
    if (id === userId) { userId = ''; prefs = new Map(); notify(); }
  }

  async function syncOnce() {
    const client = clientOf(), id = userId;
    if (!client || !id || serverMissing || root.navigator?.onLine === false) return;
    try {
      let rows = null;
      // Unsent changes first (each returns every setting of the account), then a plain read when nothing was pending.
      for (const r of [...prefs.values()].filter(x => x.dirty)) {
        const {data, error} = await client.rpc('set_powder_alert_preference',
          {p_region_id: r.region_id, p_enabled: Boolean(r.enabled), p_threshold_cm: r.threshold_cm, p_window_hours: r.window_hours});
        if (id !== userId) return;
        if (error) { if (['PGRST202', '42883', '42P01', 'PGRST205'].includes(error.code)) serverMissing = true; return; }
        const now = prefs.get(r.region_id);
        if (now && now.enabled === r.enabled && now.threshold_cm === r.threshold_cm && now.window_hours === r.window_hours) prefs.set(r.region_id, {...now, dirty: false});
        rows = Array.isArray(data) ? data : rows;
      }
      if (!rows) {
        const {data, error} = await client.from('powder_alert_preferences').select('region_id,enabled,threshold_cm,window_hours,updated_at');
        if (id !== userId) return;
        if (error) { if (['PGRST202', '42883', '42P01', 'PGRST205'].includes(error.code)) serverMissing = true; return; }
        rows = Array.isArray(data) ? data : [];
      }
      // Server copy for every region without a newer unsent change on this device.
      const next = new Map([...prefs.values()].filter(r => r.dirty).map(r => [r.region_id, r]));
      for (const row of rows) if (!next.has(row.region_id)) next.set(row.region_id, {region_id: row.region_id, enabled: row.enabled, threshold_cm: row.threshold_cm, window_hours: row.window_hours});
      prefs = next;
      save();
      notify();
    } catch (e) { console.warn('Powder alert sync failed:', e?.message || e); }
  }
  function sync() {
    if (syncing) { again = true; return syncing; }
    syncing = (async () => { do { again = false; await syncOnce(); } while (again); })().finally(() => { syncing = null; });
    return syncing;
  }

  root.addEventListener?.('online', () => void sync());
  root.PowderlinePowderAlerts = {THRESHOLDS, WINDOWS, get, set, setAccount, forget, sync,
    signedIn: () => Boolean(userId), onChange: fn => { listeners.add(fn); return () => listeners.delete(fn); },
    _test: {prefs: () => prefs, serverMissing: () => serverMissing}};
})(typeof window !== 'undefined' ? window : globalThis);
