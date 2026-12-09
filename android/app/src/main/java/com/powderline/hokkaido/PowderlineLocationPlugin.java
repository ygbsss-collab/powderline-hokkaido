package com.powderline.hokkaido;

import android.Manifest;
import android.content.Context;
import android.location.Location;
import android.location.LocationManager;
import android.os.Build;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import org.json.JSONObject;

/**
 * JS bridge of PowderlineLocationService (the one native GPS collector).
 *  - addWatcher / removeWatcher: My Riding recording, the same API and location fields as
 *    @capacitor-community/background-geolocation, so app.js only switches the plugin;
 *  - startPartySharing / stopPartySharing / updateAuth: native party location upload;
 *  - getAuthHandoff / ackAuthHandoff: tokens refreshed natively in the background, adopted by supabase-js.
 * Events: partyFix, partySent, partySharingStopped, authRefreshed.
 */
@CapacitorPlugin(
    name = "PowderlineLocation",
    permissions = {
        @Permission(strings = {Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION}, alias = "location")
    }
)
public class PowderlineLocationPlugin extends Plugin {
    private String recordingCallbackId;

    @Override
    public void load() {
        super.load();
        PowderlineLocationService.ensureChannel(getContext());
        PowderlineLocationService.setPartyEvents(new PartyLocationSharer.Events() {
            @Override public void onPartyEvent(String name, JSONObject data, boolean retain) {
                try { notifyListeners(name, JSObject.fromJSONObject(data), retain); } catch (Exception ignore) {}
            }
            @Override public void onStateChanged() {}
            @Override public void onNeedFreshFix() {}
        });
        PowderlineLocationService.sharer(getContext()).setAppForeground(true);
    }

    // ---- My Riding recording (callback watcher, same contract as BackgroundGeolocation.addWatcher) ----
    @PluginMethod(returnType = PluginMethod.RETURN_CALLBACK)
    public void addWatcher(PluginCall call) {
        call.setKeepAlive(true);
        if (getPermissionState("location") != PermissionState.GRANTED) {
            if (call.getBoolean("requestPermissions", true)) requestPermissionForAlias("location", call, "watcherPermissionCallback");
            else call.reject("Permission denied.", "NOT_AUTHORIZED");
            return;
        }
        startWatcher(call);
    }

    @PermissionCallback
    private void watcherPermissionCallback(PluginCall call) {
        if (getPermissionState("location") != PermissionState.GRANTED) {
            call.reject("User denied location permission", "NOT_AUTHORIZED");
            return;
        }
        startWatcher(call);
    }

    private void startWatcher(PluginCall call) {
        if (!isLocationEnabled(getContext())) {
            call.reject("Location services disabled.", "NOT_AUTHORIZED");
            return;
        }
        if (recordingCallbackId != null && !recordingCallbackId.equals(call.getCallbackId())) {
            PluginCall previous = getBridge().getSavedCall(recordingCallbackId);
            if (previous != null) previous.release(getBridge());
        }
        recordingCallbackId = call.getCallbackId();
        final String id = recordingCallbackId;
        PowderlineLocationService.setRecording(getContext(), location -> {
            PluginCall saved = getBridge().getSavedCall(id);
            if (saved != null) saved.resolve(formatLocation(location));
        }, call.getFloat("distanceFilter", 0f));
    }

    @PluginMethod
    public void removeWatcher(PluginCall call) {
        String id = call.getString("id");
        if (id == null) { call.reject("Missing id."); return; }
        if (id.equals(recordingCallbackId)) {
            recordingCallbackId = null;
            PowderlineLocationService.setRecording(getContext(), null, 0f);
        }
        PluginCall saved = getBridge().getSavedCall(id);
        if (saved != null) saved.release(getBridge());
        call.resolve();
    }

    // ---- party sharing ----
    @PluginMethod
    public void startPartySharing(PluginCall call) {
        if (getPermissionState("location") != PermissionState.GRANTED) {
            requestPermissionForAlias("location", call, "partyPermissionCallback");
            return;
        }
        configureParty(call);
    }

    @PermissionCallback
    private void partyPermissionCallback(PluginCall call) {
        if (getPermissionState("location") != PermissionState.GRANTED) {
            call.reject("User denied location permission", "NOT_AUTHORIZED");
            return;
        }
        configureParty(call);
    }

    private void configureParty(PluginCall call) {
        String url = call.getString("supabaseUrl", ""), key = call.getString("anonKey", "");
        String userId = call.getString("userId", ""), partyId = call.getString("partyId", "");
        if (url.isEmpty() || key.isEmpty() || userId.isEmpty() || partyId.isEmpty()) {
            call.reject("supabaseUrl, anonKey, userId and partyId are required.");
            return;
        }
        if (!isLocationEnabled(getContext())) {
            call.reject("Location services disabled.", "NOT_AUTHORIZED");
            return;
        }
        PartyLocationSharer sharer = PowderlineLocationService.sharer(getContext());
        sharer.configure(url, key, userId, partyId, call.getString("partyName", ""), call.getInt("intervalSeconds", 30),
            call.getString("accessToken", ""), call.getString("refreshToken", ""), longOf(call, "expiresAt"));
        try {
            PowderlineLocationService.sync(getContext());
        } catch (Exception e) { // e.g. a foreground start refused by the system
            sharer.stop("os_restricted", false);
            call.reject("Location service could not start.", "SERVICE_START_FAILED");
            return;
        }
        call.resolve(JSObjectOf(sharer.state()));
    }

    @PluginMethod
    public void stopPartySharing(PluginCall call) {
        PartyLocationSharer sharer = PowderlineLocationService.sharer(getContext());
        sharer.stop("js", call.getBoolean("clearAuth", false));
        PowderlineLocationService.sync(getContext());
        call.resolve(JSObjectOf(sharer.state()));
    }

    @PluginMethod
    public void updateAuth(PluginCall call) {
        PowderlineLocationService.sharer(getContext()).updateAuth(call.getString("userId", ""),
            call.getString("accessToken", ""), call.getString("refreshToken", ""), longOf(call, "expiresAt"));
        PowderlineLocationService.sync(getContext());
        call.resolve();
    }

    @PluginMethod
    public void getState(PluginCall call) {
        JSObject state = JSObjectOf(PowderlineLocationService.sharer(getContext()).state());
        state.put("recording", PowderlineLocationService.recordingActive());
        call.resolve(state);
    }

    @PluginMethod
    public void getAuthHandoff(PluginCall call) {
        call.resolve(JSObjectOf(PowderlineLocationService.sharer(getContext()).authHandoff()));
    }

    @PluginMethod
    public void ackAuthHandoff(PluginCall call) {
        PowderlineLocationService.sharer(getContext()).ackAuthHandoff(call.getString("refreshToken", ""));
        call.resolve();
    }

    @PluginMethod
    public void clearPendingSharingOff(PluginCall call) {
        PowderlineLocationService.sharer(getContext()).clearPendingSharingOff(call.getString("partyId", ""));
        call.resolve();
    }

    // ---- lifecycle: who refreshes tokens (WebView in the foreground, native in the background) ----
    @Override
    protected void handleOnResume() {
        PowderlineLocationService.sharer(getContext()).setAppForeground(true);
        super.handleOnResume();
    }

    @Override
    protected void handleOnPause() {
        PowderlineLocationService.sharer(getContext()).setAppForeground(false);
        super.handleOnPause();
    }

    @Override
    protected void handleOnDestroy() {
        // The WebView goes away: recording (JS-owned) ends as with the previous plugin; party sharing continues.
        PowderlineLocationService.sharer(getContext()).setAppForeground(false);
        if (recordingCallbackId != null) {
            recordingCallbackId = null;
            PowderlineLocationService.setRecording(getContext(), null, 0f);
        }
        PowderlineLocationService.setPartyEvents(null);
        super.handleOnDestroy();
    }

    // ---- helpers ----
    private static long longOf(PluginCall call, String key) {
        Double d = call.getDouble(key);
        return d == null ? 0L : d.longValue();
    }

    private static JSObject JSObjectOf(JSONObject o) {
        try { return JSObject.fromJSONObject(o); } catch (Exception e) { return new JSObject(); }
    }

    private static boolean isLocationEnabled(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            LocationManager lm = (LocationManager) context.getSystemService(Context.LOCATION_SERVICE);
            return lm != null && lm.isLocationEnabled();
        }
        return Settings.Secure.getInt(context.getContentResolver(), Settings.Secure.LOCATION_MODE, Settings.Secure.LOCATION_MODE_OFF)
            != Settings.Secure.LOCATION_MODE_OFF;
    }

    /** Same fields as @capacitor-community/background-geolocation, so the recording filter is unchanged. */
    private static JSObject formatLocation(Location location) {
        JSObject obj = new JSObject();
        obj.put("latitude", location.getLatitude());
        obj.put("longitude", location.getLongitude());
        obj.put("accuracy", location.hasAccuracy() ? location.getAccuracy() : JSONObject.NULL);
        obj.put("altitude", location.hasAltitude() ? location.getAltitude() : JSONObject.NULL);
        if (Build.VERSION.SDK_INT >= 26 && location.hasVerticalAccuracy()) obj.put("altitudeAccuracy", location.getVerticalAccuracyMeters());
        else obj.put("altitudeAccuracy", JSONObject.NULL);
        obj.put("simulated", location.isFromMockProvider());
        obj.put("speed", location.hasSpeed() ? location.getSpeed() : JSONObject.NULL);
        obj.put("bearing", location.hasBearing() ? location.getBearing() : JSONObject.NULL);
        obj.put("time", location.getTime());
        return obj;
    }
}
