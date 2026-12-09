package com.powderline.hokkaido;

import android.content.Context;
import android.content.SharedPreferences;
import android.location.Location;
import android.os.Handler;
import android.os.SystemClock;
import android.util.Base64;
import android.util.Log;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.concurrent.ExecutorService;

/**
 * Party location sharing that runs without the WebView (screen off, locked, home, other apps, task removed).
 * Fixes come from PowderlineLocationService (the one GPS collector); this class decides when to upload and sends
 * them with the existing upsert_my_party_location RPC using the signed-in user's own Supabase session (anon key +
 * user JWT; no service key). Rules kept from the web code (app.js): send every party interval while moving,
 * every 5 minutes when stationary for 60 s, never a fix older than 120 s, never a fix older than the last one sent.
 *
 * Auth: the WebView (supabase-js) refreshes tokens while the app is in the foreground and pushes them here. In the
 * background this class refreshes only when a send needs it, then hands the new pair back to the WebView
 * (authRefreshed event / getAuthHandoff at the next start) so the rotated refresh token is never reused.
 * Tokens and coordinates are never logged.
 *
 * Threading: state is changed on the main thread; network calls run one at a time on the single io executor.
 */
final class PartyLocationSharer {
    interface Events {
        void onPartyEvent(String name, JSONObject data, boolean retain);
        void onStateChanged(); // notification text / location request mode
        void onNeedFreshFix(); // stationary send due and the last fix is too old
    }

    static final String TAG = "PowderlineParty";
    private static final String PREFS = "powderline_party_location";
    static final long FIX_MAX_AGE_MS = 120_000L;
    static final long STATIONARY_HOLD_MS = 60_000L;
    static final long STATIONARY_INTERVAL_MS = 300_000L;
    private static final double MOVE_MIN_METERS = 15;
    private static final long BACKOFF_BASE_MS = 5_000L, BACKOFF_MAX_MS = 120_000L;
    private static final long REFRESH_MARGIN_S = 60; // native refresh only when the token has less than this left
    private static final int HTTP_TIMEOUT_MS = 12_000;

    private final Context context;
    private final Handler main;
    private final ExecutorService io;
    private final SharedPreferences prefs;
    private Events events;

    // persisted configuration
    private boolean active;
    private String supabaseUrl = "", anonKey = "", userId = "", partyId = "", partyName = "";
    private int intervalSec = 30;
    private String accessToken = "", refreshToken = "";
    private long expiresAtSec;
    private boolean nativeRefreshed; // tokens refreshed here and not yet adopted by the WebView
    private long lastSentAt, lastSentFixTime;
    private String pendingSharingOffPartyId = "";

    // runtime
    private Location lastFix;
    private double anchorLat, anchorLng;
    private long anchorSince;
    private boolean hasAnchor, stationary, sending;
    private volatile boolean authBlocked, appInForeground;
    private int failCount;
    private long nextAllowedAt;
    private String status = "첫 위치 확인 중";
    private long lastFixEventAt;

    PartyLocationSharer(Context context, Handler main, ExecutorService io) {
        this.context = context.getApplicationContext();
        this.main = main;
        this.io = io;
        this.prefs = this.context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        load();
    }

    void setEvents(Events events) { this.events = events; }

    // ---- persisted state ----
    private void load() {
        active = prefs.getBoolean("active", false);
        supabaseUrl = prefs.getString("supabaseUrl", "");
        anonKey = prefs.getString("anonKey", "");
        userId = prefs.getString("userId", "");
        partyId = prefs.getString("partyId", "");
        partyName = prefs.getString("partyName", "");
        intervalSec = prefs.getInt("intervalSec", 30);
        accessToken = prefs.getString("accessToken", "");
        refreshToken = prefs.getString("refreshToken", "");
        expiresAtSec = prefs.getLong("expiresAtSec", 0);
        nativeRefreshed = prefs.getBoolean("nativeRefreshed", false);
        lastSentAt = prefs.getLong("lastSentAt", 0);
        lastSentFixTime = prefs.getLong("lastSentFixTime", 0);
        pendingSharingOffPartyId = prefs.getString("pendingSharingOffPartyId", "");
    }

    private synchronized void save() {
        prefs.edit()
            .putBoolean("active", active)
            .putString("supabaseUrl", supabaseUrl).putString("anonKey", anonKey)
            .putString("userId", userId).putString("partyId", partyId).putString("partyName", partyName)
            .putInt("intervalSec", intervalSec)
            .putString("accessToken", accessToken).putString("refreshToken", refreshToken)
            .putLong("expiresAtSec", expiresAtSec).putBoolean("nativeRefreshed", nativeRefreshed)
            .putLong("lastSentAt", lastSentAt).putLong("lastSentFixTime", lastSentFixTime)
            .putString("pendingSharingOffPartyId", pendingSharingOffPartyId)
            .apply();
    }

    boolean isActive() { return active; }
    boolean isStationary() { return stationary; }
    int intervalSeconds() { return intervalSec; }
    String partyId() { return partyId; }

    void setAppForeground(boolean foreground) { appInForeground = foreground; }

    // ---- commands from the WebView (main thread) ----
    /** Starts or updates sharing for (userId, partyId). Another user / party resets the sent-state. */
    synchronized void configure(String url, String key, String uid, String pid, String name, int interval,
                                String access, String refresh, long expiresAt) {
        boolean sameTarget = active && uid.equals(userId) && pid.equals(partyId);
        if (!uid.equals(userId)) nativeRefreshed = false; // a handoff for another account is void
        supabaseUrl = trimSlash(url);
        anonKey = key;
        userId = uid;
        partyId = pid;
        partyName = name == null ? "" : name;
        intervalSec = sanitizeInterval(interval);
        if (access != null && !access.isEmpty() && refresh != null && !refresh.isEmpty() && !nativeRefreshed) {
            accessToken = access;
            refreshToken = refresh;
            expiresAtSec = expiresAt;
        }
        if (!sameTarget) {
            lastSentAt = 0;
            lastSentFixTime = 0;
            lastFix = null;
            hasAnchor = false;
            stationary = false;
            status = "첫 위치 확인 중";
        }
        if (pid.equals(pendingSharingOffPartyId)) pendingSharingOffPartyId = ""; // the user turned sharing on again
        active = true;
        authBlocked = false;
        failCount = 0;
        nextAllowedAt = 0;
        save();
        if (lastFix != null) maybeSend(true);
    }

    /** Tokens pushed by supabase-js (sign-in / TOKEN_REFRESHED / adopted handoff). */
    synchronized void updateAuth(String uid, String access, String refresh, long expiresAt) {
        if (access == null || access.isEmpty() || refresh == null || refresh.isEmpty()) return;
        if (active && !uid.equals(userId)) { // another account signed in: never send for the previous one
            stop("account_changed", true);
            return;
        }
        if (!active && !uid.equals(userId)) return;
        accessToken = access;
        refreshToken = refresh;
        expiresAtSec = expiresAt;
        nativeRefreshed = false;
        boolean wasBlocked = authBlocked;
        authBlocked = false;
        save();
        if (wasBlocked) { status = "전송 재개"; notifyState(); }
        if (active) maybeSend(false);
    }

    /** Local stop (sharing OFF / leave / disband / logout / server refused). clearAuth=false keeps an unadopted handoff. */
    synchronized void stop(String reason, boolean clearAuth) {
        boolean was = active;
        active = false;
        sending = false;
        lastFix = null;
        hasAnchor = false;
        stationary = false;
        if (clearAuth || !nativeRefreshed) {
            accessToken = "";
            refreshToken = "";
            expiresAtSec = 0;
            nativeRefreshed = false;
        }
        save();
        if (was && !"js".equals(reason)) {
            JSONObject data = new JSONObject();
            try { data.put("partyId", partyId).put("reason", reason).put("serverUpdated", false); } catch (Exception ignore) {}
            emit("partySharingStopped", data, true);
        }
        notifyState();
    }

    JSONObject state() {
        JSONObject o = new JSONObject();
        try {
            o.put("active", active).put("partyId", partyId).put("userId", userId).put("intervalSeconds", intervalSec)
                .put("lastSentAt", lastSentAt).put("stationary", stationary).put("status", status)
                .put("authBlocked", authBlocked).put("pendingSharingOffPartyId", pendingSharingOffPartyId)
                .put("handoffPending", nativeRefreshed);
        } catch (Exception ignore) {}
        return o;
    }

    /** The natively refreshed session for the WebView to adopt (only when one is pending). */
    synchronized JSONObject authHandoff() {
        JSONObject o = new JSONObject();
        if (!nativeRefreshed || refreshToken.isEmpty()) return o;
        try {
            o.put("userId", userId).put("accessToken", accessToken).put("refreshToken", refreshToken).put("expiresAt", expiresAtSec);
        } catch (Exception ignore) {}
        return o;
    }

    synchronized void ackAuthHandoff(String refresh) {
        if (nativeRefreshed && refresh != null && refresh.equals(refreshToken)) {
            nativeRefreshed = false;
            if (!active) { accessToken = ""; refreshToken = ""; expiresAtSec = 0; }
            save();
        }
    }

    synchronized void clearPendingSharingOff(String pid) {
        if (pid != null && pid.equals(pendingSharingOffPartyId)) { pendingSharingOffPartyId = ""; save(); }
    }

    // ---- fixes (main thread) ----
    void onFix(Location loc) {
        if (!active || loc == null) return;
        if (lastFix != null && loc.getTime() <= lastFix.getTime()) return; // an older batched fix never replaces a newer one
        lastFix = loc;
        long now = System.currentTimeMillis();
        double accuracy = loc.hasAccuracy() ? loc.getAccuracy() : MOVE_MIN_METERS;
        double threshold = Math.max(MOVE_MIN_METERS, Math.min(accuracy, 35));
        boolean modeChanged = false, force = false;
        if (!hasAnchor) {
            anchorLat = loc.getLatitude(); anchorLng = loc.getLongitude(); anchorSince = now; hasAnchor = true;
        } else {
            float[] d = new float[1];
            Location.distanceBetween(anchorLat, anchorLng, loc.getLatitude(), loc.getLongitude(), d);
            boolean moving = d[0] >= threshold || (loc.hasSpeed() && loc.getSpeed() >= 1.0f);
            if (moving) {
                anchorLat = loc.getLatitude(); anchorLng = loc.getLongitude(); anchorSince = now;
                if (stationary) { stationary = false; modeChanged = true; force = true; }
            } else if (!stationary && now - anchorSince >= STATIONARY_HOLD_MS) {
                stationary = true; modeChanged = true;
            }
        }
        if (now - lastFixEventAt >= 1500) { // own marker / blue dot while the app is open
            lastFixEventAt = now;
            JSONObject data = new JSONObject();
            try {
                data.put("partyId", partyId).put("latitude", loc.getLatitude()).put("longitude", loc.getLongitude())
                    .put("accuracy", loc.hasAccuracy() ? loc.getAccuracy() : JSONObject.NULL)
                    .put("heading", loc.hasBearing() ? loc.getBearing() : JSONObject.NULL)
                    .put("speed", loc.hasSpeed() ? loc.getSpeed() : JSONObject.NULL)
                    .put("time", loc.getTime()).put("stationary", stationary);
            } catch (Exception ignore) {}
            emit("partyFix", data, false);
        }
        if (modeChanged) notifyState();
        maybeSend(force);
    }

    /** Periodic check (every 15 s from the service) so a stationary phone still reports every 5 minutes. */
    void tick() {
        if (!active) return;
        long now = System.currentTimeMillis();
        if (!stationary && hasAnchor && now - anchorSince >= STATIONARY_HOLD_MS) { stationary = true; notifyState(); }
        long interval = stationary ? STATIONARY_INTERVAL_MS : intervalSec * 1000L;
        if (lastSentAt != 0 && now - lastSentAt < interval - 500) return;
        if (lastFix == null || now - lastFix.getTime() > FIX_MAX_AGE_MS - 15_000 || lastFix.getTime() <= lastSentFixTime) {
            if (events != null) events.onNeedFreshFix(); // a real new measurement first; stale coordinates are never sent
        } else {
            maybeSend(true);
        }
    }

    /** Connectivity is back: retry the latest fix at once (it is still dropped when older than 120 s). */
    void onNetworkAvailable() {
        if (!active) return;
        nextAllowedAt = 0;
        if (lastFix != null && System.currentTimeMillis() - lastFix.getTime() <= FIX_MAX_AGE_MS) maybeSend(true);
        else if (events != null) events.onNeedFreshFix();
    }

    private void maybeSend(boolean force) {
        if (!active || sending || authBlocked || lastFix == null) return;
        long now = System.currentTimeMillis();
        long fixTime = lastFix.getTime();
        if (fixTime <= lastSentFixTime || now - fixTime > FIX_MAX_AGE_MS) return;
        if (SystemClock.elapsedRealtime() < nextAllowedAt) return;
        long interval = stationary ? STATIONARY_INTERVAL_MS : intervalSec * 1000L;
        if (!force && lastSentAt != 0 && now - lastSentAt < Math.max(3000, interval - 500)) return;
        sending = true;
        final Location fix = lastFix;
        final String pid = partyId, uid = userId;
        io.execute(() -> {
            SendResult result = send(pid, uid, fix);
            main.post(() -> onSendResult(pid, uid, fix, result));
        });
    }

    // ---- network (io thread) ----
    private enum Outcome { SENT, RETRY, OFFLINE, AUTH_WAIT, AUTH_BLOCKED, REFUSED, ACCOUNT_MISMATCH }
    private static final class SendResult {
        final Outcome outcome; final String detail;
        SendResult(Outcome o, String d) { outcome = o; detail = d; }
    }

    private SendResult send(String pid, String uid, Location fix) {
        try {
            String token = validToken(uid);
            if (token == null) return new SendResult(authBlocked ? Outcome.AUTH_BLOCKED : Outcome.AUTH_WAIT, null);
            if (!uid.equals(jwtSubject(token))) return new SendResult(Outcome.ACCOUNT_MISMATCH, null);
            JSONObject body = new JSONObject()
                .put("p_party_id", pid)
                .put("p_lat", fix.getLatitude())
                .put("p_lng", fix.getLongitude())
                .put("p_accuracy_m", fix.hasAccuracy() ? (Object) (double) fix.getAccuracy() : JSONObject.NULL)
                .put("p_heading", fix.hasBearing() ? (Object) (double) fix.getBearing() : JSONObject.NULL)
                .put("p_speed_mps", fix.hasSpeed() ? (Object) (double) fix.getSpeed() : JSONObject.NULL);
            Http r = post(supabaseUrl + "/rest/v1/rpc/upsert_my_party_location", body, token);
            if (r.code == 401) { // expired between the check and the call: refresh once
                token = refresh(uid, true);
                if (token == null) return new SendResult(authBlocked ? Outcome.AUTH_BLOCKED : Outcome.AUTH_WAIT, null);
                r = post(supabaseUrl + "/rest/v1/rpc/upsert_my_party_location", body, token);
            }
            if (r.code >= 200 && r.code < 300) return new SendResult(Outcome.SENT, null);
            String code = errorCode(r.body);
            // membership / approval gone, party not active, or sharing switched off on the server: stop for good
            String message = errorMessage(r.body);
            if ("42501".equals(code) || ("22023".equals(code) && (message.contains("disabled") || message.contains("not active")))) {
                return new SendResult(Outcome.REFUSED, message);
            }
            return new SendResult(Outcome.RETRY, "HTTP " + r.code);
        } catch (IOException e) {
            return new SendResult(Outcome.OFFLINE, null);
        } catch (Exception e) {
            return new SendResult(Outcome.RETRY, e.getClass().getSimpleName());
        }
    }

    /** Access token for uid, refreshed here only when the WebView cannot do it (app in the background). */
    private String validToken(String uid) throws IOException {
        String access, refresh;
        long exp;
        synchronized (this) { access = accessToken; refresh = refreshToken; exp = expiresAtSec; }
        if (access.isEmpty() || refresh.isEmpty()) return null;
        long nowS = System.currentTimeMillis() / 1000;
        if (exp - nowS > REFRESH_MARGIN_S) return access;
        if (appInForeground && exp > nowS) return access; // the WebView refreshes in the foreground and pushes the new pair
        if (appInForeground) return null; // expired while open: wait for supabase-js (AUTH_WAIT -> retry in 5 s)
        return refresh(uid, false);
    }

    private String refresh(String uid, boolean afterUnauthorized) throws IOException {
        String used;
        synchronized (this) { used = refreshToken; }
        if (used.isEmpty()) return null;
        if (appInForeground && !afterUnauthorized) return null;
        try {
            JSONObject body = new JSONObject().put("refresh_token", used);
            Http r = post(supabaseUrl + "/auth/v1/token?grant_type=refresh_token", body, null);
            if (r.code >= 200 && r.code < 300) {
                JSONObject s = new JSONObject(r.body);
                String access = s.optString("access_token", ""), refresh = s.optString("refresh_token", "");
                long exp = s.optLong("expires_at", 0);
                if (exp == 0) exp = System.currentTimeMillis() / 1000 + s.optLong("expires_in", 3600);
                JSONObject user = s.optJSONObject("user");
                String sub = user != null ? user.optString("id", "") : jwtSubject(access);
                if (access.isEmpty() || refresh.isEmpty() || !uid.equals(sub)) return null;
                synchronized (this) {
                    if (!uid.equals(userId)) return null; // config changed meanwhile
                    accessToken = access; refreshToken = refresh; expiresAtSec = exp; nativeRefreshed = true;
                    save();
                }
                JSONObject data = new JSONObject()
                    .put("userId", uid).put("accessToken", access).put("refreshToken", refresh).put("expiresAt", exp);
                main.post(() -> emit("authRefreshed", data, true));
                return access;
            }
            synchronized (this) {
                // the WebView may have rotated the pair meanwhile: try again with the new one next time
                if (!used.equals(refreshToken)) return null;
                if (r.code == 400 || r.code == 401) authBlocked = true; // revoked / signed out elsewhere
            }
            return null;
        } catch (org.json.JSONException e) {
            return null;
        }
    }

    /** Server-side sharing OFF from the notification (same RPC as the app's toggle; it also clears the stored position). */
    void stopFromNotification(Runnable done) {
        final String pid, uid;
        synchronized (this) {
            pid = partyId; uid = userId;
            if (!active || pid.isEmpty()) { main.post(done); return; }
            pendingSharingOffPartyId = pid; // finished by the app at its next start if this call cannot reach the server
            save();
        }
        stop("notification", false);
        status = "위치 공유 중지";
        io.execute(() -> {
            boolean ok = false;
            try {
                String token;
                synchronized (this) { token = accessToken; }
                if (!token.isEmpty() && System.currentTimeMillis() / 1000 >= expiresAtSec - REFRESH_MARGIN_S) {
                    token = refresh(uid, true); // a user action: refreshing here is fine even with the app open
                }
                if (token != null && !token.isEmpty()) {
                    JSONObject body = new JSONObject().put("p_party_id", pid).put("p_enabled", false);
                    Http r = post(supabaseUrl + "/rest/v1/rpc/set_my_party_location_sharing", body, token);
                    ok = r.code >= 200 && r.code < 300;
                }
            } catch (Exception ignore) {}
            final boolean serverUpdated = ok;
            main.post(() -> {
                if (serverUpdated) clearPendingSharingOff(pid);
                synchronized (this) {
                    if (!nativeRefreshed) { accessToken = ""; refreshToken = ""; expiresAtSec = 0; save(); }
                }
                JSONObject data = new JSONObject();
                try { data.put("partyId", pid).put("reason", "notification").put("serverUpdated", serverUpdated); } catch (Exception ignore) {}
                emit("partySharingStopped", data, true);
                done.run();
            });
        });
    }

    // ---- results (main thread) ----
    private void onSendResult(String pid, String uid, Location fix, SendResult r) {
        sending = false;
        if (!active || !pid.equals(partyId) || !uid.equals(userId)) return; // stopped / switched meanwhile: drop
        long now = System.currentTimeMillis();
        switch (r.outcome) {
            case SENT:
                failCount = 0;
                nextAllowedAt = 0;
                if (fix.getTime() > lastSentFixTime) { lastSentFixTime = fix.getTime(); lastSentAt = now; }
                status = "마지막 전송 " + new SimpleDateFormat("HH:mm", Locale.KOREA).format(new Date(now));
                save();
                JSONObject data = new JSONObject();
                try { data.put("partyId", pid).put("sentAt", now).put("fixTime", fix.getTime()).put("stationary", stationary); } catch (Exception ignore) {}
                emit("partySent", data, false);
                notifyState();
                // a newer fix that arrived during the call goes out on its own schedule (never reordered)
                return;
            case OFFLINE:
                backoff();
                status = "네트워크 대기 중 · 연결되면 최신 위치 전송";
                notifyState();
                return;
            case AUTH_WAIT:
                nextAllowedAt = SystemClock.elapsedRealtime() + BACKOFF_BASE_MS;
                main.postDelayed(() -> maybeSend(true), BACKOFF_BASE_MS + 100);
                return;
            case AUTH_BLOCKED:
                status = "로그인 확인 필요 · 앱을 열어 주세요";
                notifyState();
                return;
            case REFUSED:
                Log.i(TAG, "party location refused by the server; sharing stopped");
                stop("server_refused", false);
                return;
            case ACCOUNT_MISMATCH:
                stop("account_changed", true);
                return;
            default:
                backoff();
                status = "전송 재시도 대기";
                notifyState();
        }
    }

    private void backoff() {
        failCount++;
        long delay = Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * (1L << Math.min(failCount - 1, 5)));
        nextAllowedAt = SystemClock.elapsedRealtime() + delay;
        main.postDelayed(() -> maybeSend(true), delay + 100);
    }

    String statusText() { return status; }

    private void notifyState() { if (events != null) events.onStateChanged(); }
    private void emit(String name, JSONObject data, boolean retain) { if (events != null) events.onPartyEvent(name, data, retain); }

    // ---- helpers ----
    private static final class Http { int code; String body = ""; }

    private Http post(String url, JSONObject body, String bearer) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        try {
            c.setConnectTimeout(HTTP_TIMEOUT_MS);
            c.setReadTimeout(HTTP_TIMEOUT_MS);
            c.setRequestMethod("POST");
            c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json");
            c.setRequestProperty("apikey", anonKey);
            if (bearer != null) c.setRequestProperty("Authorization", "Bearer " + bearer);
            try (OutputStream out = c.getOutputStream()) { out.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
            Http r = new Http();
            r.code = c.getResponseCode();
            InputStream in = r.code >= 400 ? c.getErrorStream() : c.getInputStream();
            if (in != null) {
                try (InputStream s = in) {
                    ByteArrayOutputStream buf = new ByteArrayOutputStream();
                    byte[] b = new byte[4096];
                    int n;
                    while ((n = s.read(b)) > 0 && buf.size() < 65536) buf.write(b, 0, n);
                    r.body = buf.toString("UTF-8");
                }
            }
            return r;
        } finally {
            c.disconnect();
        }
    }

    static String jwtSubject(String jwt) {
        try {
            String[] parts = jwt.split("\\.");
            if (parts.length < 2) return "";
            String json = new String(Base64.decode(parts[1], Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING), StandardCharsets.UTF_8);
            return new JSONObject(json).optString("sub", "");
        } catch (Exception e) {
            return "";
        }
    }

    private static String errorCode(String body) {
        try { return new JSONObject(body).optString("code", ""); } catch (Exception e) { return ""; }
    }

    private static String errorMessage(String body) {
        try { return new JSONObject(body).optString("message", ""); } catch (Exception e) { return ""; }
    }

    private static int sanitizeInterval(int seconds) {
        return seconds == 5 || seconds == 10 || seconds == 30 || seconds == 60 ? seconds : 30;
    }

    private static String trimSlash(String url) {
        if (url == null) return "";
        return url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
    }
}
