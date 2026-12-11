package com.powderline.hokkaido;

import android.content.Intent;
import android.os.Bundle;
import android.net.Uri;
import androidx.activity.result.ActivityResultLauncher;
import androidx.browser.auth.AuthTabIntent;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.PluginHandle;

public class MainActivity extends BridgeActivity {
    // AndroidX requires registration before onCreate, including after Activity recreation.
    private final ActivityResultLauncher<Intent> garminAuthLauncher =
        AuthTabIntent.registerActivityResultLauncher(this, this::onGarminAuthResult);

    void launchGarminAuthTab(Uri url, String provider) {
        AuthTabIntent tab = new AuthTabIntent.Builder().setEphemeralBrowsingEnabled(true).build();
        tab.intent.setPackage(provider); // Launch the same provider whose capabilities were checked.
        tab.launch(garminAuthLauncher, url, "com.powderline.hokkaido");
    }

    private void onGarminAuthResult(AuthTabIntent.AuthResult result) {
        PluginHandle handle = getBridge() == null ? null : getBridge().getPlugin("GarminAuthTab");
        if (handle != null && handle.getInstance() instanceof GarminAuthTabPlugin) {
            ((GarminAuthTabPlugin) handle.getInstance()).onAuthResult(result);
        }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(OfflineMapTestPlugin.class);
        registerPlugin(GpxFileSaverPlugin.class);
        registerPlugin(RideAlertSoundPlugin.class); // course alert MP3s (res/raw), called from app.js
        registerPlugin(PowderlineLocationPlugin.class); // one native GPS collector: party sharing + My Riding
        registerPlugin(GarminAuthTabPlugin.class);
        super.onCreate(savedInstanceState);
        SosAlertNotifier.ensureChannels(this); // before push-notifications.js can create the SOS channel without sound/pattern
    }

    // SOS notification "위치 보기" / tap: stop the repeating alert at once, then Capacitor routes the extras to JS.
    // BridgeActivity.onCreate also passes the launch intent through here (app started from the notification).
    @Override
    protected void onNewIntent(Intent intent) {
        SosAlertNotifier.stopFromIntent(this, intent);
        super.onNewIntent(intent);
    }
}
