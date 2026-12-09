package com.powderline.hokkaido;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.net.ConnectivityManager;
import android.net.Network;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.util.Log;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import com.google.android.gms.location.CurrentLocationRequest;
import com.google.android.gms.location.FusedLocationProviderClient;
import com.google.android.gms.location.LocationCallback;
import com.google.android.gms.location.LocationRequest;
import com.google.android.gms.location.LocationResult;
import com.google.android.gms.location.LocationServices;
import com.google.android.gms.location.Priority;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * The one native GPS collector of the app (Location foreground service). Two independent clients share it:
 *  - My Riding (GPS route recording, app.js): gets every fix exactly as before (1 s, high accuracy, its distance filter,
 *    batched fixes oldest first) through PowderlineLocationPlugin's watcher callback;
 *  - party location sharing (PartyLocationSharer): uploaded natively, without the WebView or JS timers.
 * The request follows the most demanding client: recording -> 1 s; party only -> party interval while moving,
 * 30 s (batched) while stationary. When neither is active the updates are removed and the service stops.
 * Screen off / locked / home / other apps: the foreground service keeps running. Task removed from recents: the
 * service is not tied to the task (stopWithTask=false); party sharing continues, recording (JS-owned) ends with the
 * WebView as before. A system restart (START_STICKY) resumes sharing only when location access is still allowed.
 */
public class PowderlineLocationService extends Service {
    static final String ACTION_SYNC = "com.powderline.hokkaido.location.SYNC";
    static final String ACTION_STOP_SHARING = "com.powderline.hokkaido.location.STOP_SHARING";
    private static final String TAG = "PowderlineLocation";
    private static final String CHANNEL_ID = "powderline_location";
    private static final int NOTIFICATION_ID = 28352;
    private static final int STOPPED_NOTIFICATION_ID = 28353;
    private static final long TICK_MS = 15_000L;

    // ---- shared state (main thread) ----
    interface RecordingSink { void onLocation(Location location); }
    private static RecordingSink recordingSink;
    private static float recordingDistance;
    private static PartyLocationSharer sharer;
    private static PartyLocationSharer.Events partyEvents;
    private static PowderlineLocationService instance;
    private static final ExecutorService IO = Executors.newSingleThreadExecutor();
    private static Handler mainHandler;

    static synchronized PartyLocationSharer sharer(Context context) {
        if (mainHandler == null) mainHandler = new Handler(Looper.getMainLooper());
        if (sharer == null) {
            sharer = new PartyLocationSharer(context, mainHandler, IO);
            sharer.setEvents(new PartyLocationSharer.Events() {
                @Override public void onPartyEvent(String name, JSONObject data, boolean retain) {
                    if (partyEvents != null) partyEvents.onPartyEvent(name, data, retain);
                }
                @Override public void onStateChanged() {
                    if (instance != null) instance.refresh();
                }
                @Override public void onNeedFreshFix() {
                    if (instance != null) instance.requestFreshFix();
                }
            });
        }
        return sharer;
    }

    static void setPartyEvents(PartyLocationSharer.Events events) { partyEvents = events; }

    static void setRecording(Context context, RecordingSink sink, float distanceFilter) {
        recordingSink = sink;
        recordingDistance = Math.max(0f, distanceFilter);
        sync(context);
    }

    static boolean recordingActive() { return recordingSink != null; }

    /** Starts the service when a client needs it, or lets a running one re-evaluate (and stop when idle). */
    static void sync(Context context) {
        boolean needed = recordingSink != null || sharer(context).isActive();
        if (instance != null) { instance.refresh(); return; }
        if (!needed) return;
        Intent intent = new Intent(context, PowderlineLocationService.class).setAction(ACTION_SYNC);
        ContextCompat.startForegroundService(context, intent);
    }

    static boolean hasLocationPermission(Context context) {
        return ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
            || ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    // ---- service ----
    private FusedLocationProviderClient fused;
    private LocationCallback callback;
    private String appliedRequest = "";
    private boolean foreground;
    private ConnectivityManager.NetworkCallback networkCallback;
    private boolean freshFixPending;
    private boolean stoppingSharing; // the notification OFF call is still reaching the server: stay alive until it ends
    private final Runnable tick = new Runnable() {
        @Override public void run() {
            if (instance != PowderlineLocationService.this) return;
            sharer(PowderlineLocationService.this).tick();
            mainHandler.postDelayed(this, TICK_MS);
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
        sharer(this);
        fused = LocationServices.getFusedLocationProviderClient(this);
        ensureChannel(this);
        callback = new LocationCallback() {
            @Override
            public void onLocationResult(LocationResult result) {
                // Batched results (screen off / Doze) carry several fixes: every one, oldest first (same as before).
                List<Location> locations = new ArrayList<>(result.getLocations());
                if (locations.isEmpty() && result.getLastLocation() != null) locations.add(result.getLastLocation());
                Collections.sort(locations, (a, b) -> Long.compare(a.getTime(), b.getTime()));
                for (Location location : locations) deliver(location);
                applyRequest(); // stationary <-> moving may have changed
            }
        };
        registerNetworkCallback();
        mainHandler.postDelayed(tick, TICK_MS);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        // Started with startForegroundService: become foreground first (required within a few seconds).
        if (!startForegroundSafely()) {
            onCannotRun();
            return START_NOT_STICKY;
        }
        String action = intent != null ? intent.getAction() : null;
        if (ACTION_STOP_SHARING.equals(action) && !stoppingSharing && sharer(this).isActive()) {
            stoppingSharing = true;
            sharer(this).stopFromNotification(() -> { stoppingSharing = false; refresh(); });
            ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).notify(NOTIFICATION_ID, buildNotification());
            return START_STICKY;
        }
        refresh();
        return START_STICKY;
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        // The WebView is gone: the JS-owned recording cannot receive fixes any more; party sharing keeps going.
        recordingSink = null;
        refresh();
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        instance = null;
        mainHandler.removeCallbacks(tick);
        try { fused.removeLocationUpdates(callback); } catch (Exception ignore) {}
        if (networkCallback != null) {
            try { ((ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE)).unregisterNetworkCallback(networkCallback); } catch (Exception ignore) {}
        }
        super.onDestroy();
    }

    /** Re-evaluates clients: stop when idle, else keep the request and the notification current. */
    void refresh() {
        boolean sharing = sharer(this).isActive();
        if (recordingSink == null && !sharing) {
            try { fused.removeLocationUpdates(callback); } catch (Exception ignore) {}
            appliedRequest = "";
            if (stoppingSharing) { // keep the foreground notification until the server call ends
                if (foreground) ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).notify(NOTIFICATION_ID, buildNotification());
                return;
            }
            stopForeground(true);
            foreground = false;
            stopSelf();
            return;
        }
        if (!hasLocationPermission(this)) { onCannotRun(); return; }
        applyRequest();
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (foreground) nm.notify(NOTIFICATION_ID, buildNotification());
    }

    private boolean startForegroundSafely() {
        if (!hasLocationPermission(this)) return false;
        try {
            Notification n = buildNotification();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) startForeground(NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
            else startForeground(NOTIFICATION_ID, n);
            foreground = true;
            return true;
        } catch (Exception e) {
            // e.g. restarted by the system in the background without "while in use" location access (Android 12+/14+)
            Log.w(TAG, "location foreground service not allowed: " + e.getClass().getSimpleName());
            return false;
        }
    }

    /** Location access or a foreground start is not allowed: stop clearly and tell the user how to resume. */
    private void onCannotRun() {
        PartyLocationSharer s = sharer(this);
        boolean wasSharing = s.isActive();
        if (wasSharing) s.stop("os_restricted", false);
        recordingSink = null;
        try { fused.removeLocationUpdates(callback); } catch (Exception ignore) {}
        appliedRequest = "";
        if (foreground) { stopForeground(true); foreground = false; }
        if (wasSharing) postStoppedNotice();
        stopSelf();
    }

    private void applyRequest() {
        if (!hasLocationPermission(this)) return;
        PartyLocationSharer s = sharer(this);
        LocationRequest request;
        String key;
        if (recordingSink != null) { // My Riding: unchanged precision
            key = "rec:" + recordingDistance;
            request = new LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 1000)
                .setMaxUpdateDelayMillis(1000).setMinUpdateDistanceMeters(recordingDistance).build();
        } else if (s.isStationary()) { // party, standing still: sparse fixes, batched so the CPU can sleep
            key = "party:stationary";
            request = new LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 30_000)
                .setMinUpdateIntervalMillis(15_000).setMaxUpdateDelayMillis(60_000).build();
        } else { // party, moving: a fresh fix for every send of the party interval (5 / 10 / 30 / 60 s)
            long interval = Math.max(5_000, Math.min(10_000, s.intervalSeconds() * 1000L / 3));
            key = "party:moving:" + interval;
            request = new LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, interval)
                .setMinUpdateIntervalMillis(interval / 2).setMaxUpdateDelayMillis(interval).build();
        }
        if (key.equals(appliedRequest)) return;
        try {
            fused.removeLocationUpdates(callback);
            fused.requestLocationUpdates(request, callback, Looper.getMainLooper());
            appliedRequest = key;
        } catch (SecurityException e) {
            appliedRequest = "";
        }
    }

    private void deliver(Location location) {
        if (location == null) return;
        if (recordingSink != null) recordingSink.onLocation(location);
        sharer(this).onFix(location);
    }

    /** One high-accuracy measurement (stationary 5-minute report or after reconnecting with an old fix). */
    void requestFreshFix() {
        if (freshFixPending || !hasLocationPermission(this)) return;
        freshFixPending = true;
        PowerManager.WakeLock lock = null;
        try {
            PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
            lock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "powderline:partyFix");
            lock.acquire(30_000);
        } catch (Exception ignore) {}
        final PowerManager.WakeLock held = lock;
        try {
            CurrentLocationRequest req = new CurrentLocationRequest.Builder()
                .setPriority(Priority.PRIORITY_HIGH_ACCURACY).setMaxUpdateAgeMillis(10_000).setDurationMillis(20_000).build();
            fused.getCurrentLocation(req, null).addOnCompleteListener(task -> {
                freshFixPending = false;
                if (task.isSuccessful() && task.getResult() != null) deliver(task.getResult());
                if (held != null && held.isHeld()) held.release();
            });
        } catch (SecurityException e) {
            freshFixPending = false;
            if (held != null && held.isHeld()) held.release();
        }
    }

    private void registerNetworkCallback() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
            networkCallback = new ConnectivityManager.NetworkCallback() {
                @Override public void onAvailable(Network network) {
                    mainHandler.post(() -> sharer(PowderlineLocationService.this).onNetworkAvailable());
                }
            };
            cm.registerDefaultNetworkCallback(networkCallback);
        } catch (Exception e) {
            networkCallback = null;
        }
    }

    // ---- notification ----
    static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) context.getSystemService(NOTIFICATION_SERVICE);
        NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "위치 공유 · 경로 기록", NotificationManager.IMPORTANCE_LOW);
        channel.setDescription("파티 위치 공유와 My Riding 기록이 진행 중일 때 표시됩니다.");
        channel.setShowBadge(false);
        nm.createNotificationChannel(channel);
    }

    private PendingIntent openAppIntent() {
        Intent launch = getPackageManager().getLaunchIntentForPackage(getPackageName());
        if (launch == null) launch = new Intent(this, MainActivity.class);
        launch.addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(this, 1, launch, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private Notification buildNotification() {
        PartyLocationSharer s = sharer(this);
        boolean sharing = s.isActive();
        boolean recording = recordingSink != null;
        String title = sharing ? "POWDERLINE 위치 공유 중" : stoppingSharing ? "POWDERLINE 위치 공유 중지 중" : "POWDERLINE 경로 기록 중";
        String text;
        if (stoppingSharing && !sharing) text = "서버에 위치 공유 OFF를 반영하고 있습니다." + (recording ? " · My Riding 기록 중" : "");
        else if (sharing) text = s.statusText() + (recording ? " · My Riding 기록 중" : "");
        else text = "화면이 꺼져도 GPS 이동 경로를 기록하고 있습니다.";
        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_location)
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setContentIntent(openAppIntent())
            .addAction(0, "앱 열기", openAppIntent());
        if (sharing) {
            Intent stop = new Intent(this, PowderlineLocationService.class).setAction(ACTION_STOP_SHARING);
            PendingIntent stopIntent = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? PendingIntent.getForegroundService(this, 2, stop, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)
                : PendingIntent.getService(this, 2, stop, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            b.addAction(0, "위치 공유 중지", stopIntent);
        }
        return b.build();
    }

    private void postStoppedNotice() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        Notification n = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_location)
            .setContentTitle("POWDERLINE 위치 공유가 중단되었습니다")
            .setContentText("시스템이 백그라운드 위치 사용을 제한했습니다. 앱을 열면 다시 공유합니다.")
            .setStyle(new NotificationCompat.BigTextStyle().bigText("시스템이 백그라운드 위치 사용을 제한했습니다. 앱을 열면 다시 공유합니다."))
            .setAutoCancel(true)
            .setContentIntent(openAppIntent())
            .build();
        try { nm.notify(STOPPED_NOTIFICATION_ID, n); } catch (Exception ignore) {}
    }
}
