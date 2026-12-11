package com.powderline.hokkaido;

import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.util.Log;

import androidx.browser.auth.AuthTabIntent;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsService;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * Garmin sign-in only: never falls back to a tab that shares browser cookies.
 * The browser is chosen among the installed Custom Tabs providers, whatever the device's default browser is (the
 * default is never changed): the default browser first, then Chrome (stable, beta, dev, canary), then any other
 * provider. The first one that supports BOTH Auth Tab and ephemeral browsing is used, and that same package is checked
 * again and launched by open(). With none, the call fails with UNSUPPORTED_BROWSER (the app asks to install / update).
 */
@CapacitorPlugin(name = "GarminAuthTab")
public class GarminAuthTabPlugin extends Plugin {
    private static final String TAG = "GarminAuthTab";
    private static final String AUTH_HOST = "connect.garmin.com";
    private static final String AUTH_PATH = "/oauth2Confirm";
    private static final List<String> PREFERRED = Arrays.asList(
            "com.android.chrome", "com.chrome.beta", "com.chrome.dev", "com.chrome.canary");

    /** Package chosen by the last checkSupport(); open() launches this one (after checking it again). */
    private String selected;

    private String defaultBrowser() {
        Intent view = new Intent(Intent.ACTION_VIEW, Uri.parse("https://connect.garmin.com/"));
        view.addCategory(Intent.CATEGORY_BROWSABLE);
        ResolveInfo info = getContext().getPackageManager().resolveActivity(view, PackageManager.MATCH_DEFAULT_ONLY);
        String pkg = info == null || info.activityInfo == null ? null : info.activityInfo.packageName;
        return "android".equals(pkg) ? null : pkg; // "android" = chooser, no default set
    }

    /** Installed Custom Tabs providers in trial order: default browser, Chrome channels, the rest. */
    private List<String> candidates() {
        Intent service = new Intent(CustomTabsService.ACTION_CUSTOM_TABS_CONNECTION);
        List<ResolveInfo> found = getContext().getPackageManager().queryIntentServices(service, 0);
        Set<String> installed = new LinkedHashSet<>();
        for (ResolveInfo info : found) {
            if (info.serviceInfo != null) installed.add(info.serviceInfo.packageName);
        }
        Set<String> ordered = new LinkedHashSet<>();
        String byDefault = defaultBrowser();
        if (byDefault != null && installed.contains(byDefault)) ordered.add(byDefault);
        for (String pkg : PREFERRED) if (installed.contains(pkg)) ordered.add(pkg);
        ordered.addAll(installed);
        Log.i(TAG, "default browser=" + byDefault + " customTabsProviders=" + installed);
        return new ArrayList<>(ordered);
    }

    private boolean supportsAuthTab(String pkg) {
        return pkg != null && CustomTabsClient.isAuthTabSupported(getContext(), pkg);
    }

    private boolean supportsEphemeral(String pkg) {
        return pkg != null && CustomTabsClient.isEphemeralBrowsingSupported(getContext(), pkg);
    }

    private boolean supportsBoth(String pkg, String step) {
        boolean authTab = supportsAuthTab(pkg);
        boolean ephemeral = supportsEphemeral(pkg);
        Log.i(TAG, step + " package=" + pkg + " authTab=" + authTab + " ephemeral=" + ephemeral);
        return authTab && ephemeral;
    }

    /** First provider that supports both, or null. */
    private String choose() {
        for (String pkg : candidates()) {
            if (supportsBoth(pkg, "check")) {
                Log.i(TAG, "selected package=" + pkg);
                return pkg;
            }
        }
        Log.w(TAG, "selected package=none (no browser supports Auth Tab + ephemeral browsing)");
        return null;
    }

    @PluginMethod
    public void checkSupport(PluginCall call) {
        selected = choose();
        JSObject result = new JSObject();
        result.put("authTabSupported", selected != null);
        result.put("ephemeralSupported", selected != null);
        result.put("browserPackage", selected);
        call.resolve(result);
    }

    @PluginMethod
    public void open(PluginCall call) {
        String raw = call.getString("url");
        Uri url = raw == null ? null : Uri.parse(raw);
        if (url == null || !"https".equals(url.getScheme()) || !AUTH_HOST.equals(url.getHost())
                || !AUTH_PATH.equals(url.getPath())) {
            call.reject("Invalid Garmin authorization URL", "INVALID_URL");
            return;
        }
        // The package checked by checkSupport() is launched; it is checked again right before (it may have been
        // updated or removed meanwhile). Without a usable one the sign-in stops: no ordinary-tab fallback.
        String browser = selected != null ? selected : choose();
        if (browser == null || !supportsBoth(browser, "open")) {
            selected = null;
            call.reject("Private authentication tab unavailable", "UNSUPPORTED_BROWSER");
            return;
        }
        try {
            Log.i(TAG, "launch package=" + browser);
            ((MainActivity) getActivity()).launchGarminAuthTab(url, browser);
            call.resolve();
        } catch (RuntimeException error) {
            Log.w(TAG, "launch failed package=" + browser + " error=" + error);
            call.reject("Could not open private authentication tab", "OPEN_FAILED");
        }
    }

    void onAuthResult(AuthTabIntent.AuthResult result) {
        JSObject event = new JSObject();
        if (result.resultCode == AuthTabIntent.RESULT_OK && result.resultUri != null) {
            Uri uri = result.resultUri;
            if ("com.powderline.hokkaido".equals(uri.getScheme()) && "garmin".equals(uri.getHost())) {
                event.put("url", uri.toString());
            } else {
                event.put("cancelled", true);
            }
        } else {
            event.put("cancelled", true);
        }
        notifyListeners("authResult", event, true);
    }
}
