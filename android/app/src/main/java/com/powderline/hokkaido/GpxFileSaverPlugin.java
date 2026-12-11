package com.powderline.hokkaido;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.DocumentsContract;
import android.provider.MediaStore;
import android.text.TextUtils;
import android.util.Log;

import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * GPX 저장 전용 플러그인.
 * Android 시스템 파일 저장창(ACTION_CREATE_DOCUMENT, SAF)을 열고
 * 사용자가 선택한 URI에 GPX 내용을 UTF-8로 기록한다.
 */
@CapacitorPlugin(name = "GpxFileSaver")
public class GpxFileSaverPlugin extends Plugin {
    private static final String TAG = "GpxFileSaver";
    private static final String GPX_MIME = "application/gpx+xml";

    @PluginMethod
    public void saveGpx(PluginCall call) {
        String content = call.getString("content");
        if (TextUtils.isEmpty(content)) {
            call.reject("저장할 GPX 내용이 없습니다.", "EMPTY_CONTENT");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(GPX_MIME);
        intent.putExtra(Intent.EXTRA_TITLE, normalizeFileName(call.getString("fileName")));
        try {
            startActivityForResult(call, intent, "onCreateDocumentResult");
        } catch (ActivityNotFoundException e) {
            call.reject("이 기기에서 파일 저장창을 열 수 없습니다.", "NO_DOCUMENT_UI", e);
        }
    }

    @ActivityCallback
    private void onCreateDocumentResult(PluginCall call, ActivityResult result) {
        if (call == null) {
            Uri orphan = result.getData() != null ? result.getData().getData() : null;
            Log.e(TAG, "SAF result has no saved plugin call");
            if (orphan != null) deletePartialDocument(orphan);
            return;
        }
        Intent data = result.getData();
        Uri uri = data != null ? data.getData() : null;
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) {
            JSObject ret = new JSObject();
            ret.put("saved", false);
            ret.put("cancelled", true);
            call.resolve(ret);
            bridge.releaseCall(call);
            return;
        }
        final String content = call.getString("content", "");
        Log.i(TAG, "SAF write ready contentLength=" + content.length());
        if (TextUtils.isEmpty(content)) {
            deletePartialDocument(uri);
            call.reject("저장할 파일 내용이 없습니다.", "EMPTY_CONTENT");
            bridge.releaseCall(call);
            return;
        }
        new Thread(() -> {
            try {
                int bytesWritten = writeUtf8(uri, content);
                JSObject ret = new JSObject();
                ret.put("saved", true);
                ret.put("cancelled", false);
                ret.put("uri", uri.toString());
                ret.put("bytesWritten", bytesWritten);
                call.resolve(ret);
            } catch (Exception e) {
                Log.e(TAG, "GPX write failed", e);
                deletePartialDocument(uri);
                call.reject("GPX 파일을 저장하지 못했습니다: " + e.getMessage(), "WRITE_FAILED", e);
            } finally {
                bridge.releaseCall(call);
            }
        }, "GpxFileSaverWrite").start();
    }

    private int writeUtf8(Uri uri, String content) throws Exception {
        ContentResolver resolver = getContext().getContentResolver();
        OutputStream out;
        try {
            out = resolver.openOutputStream(uri, "wt");
        } catch (FileNotFoundException | IllegalArgumentException | UnsupportedOperationException e) {
            out = resolver.openOutputStream(uri, "w");
        }
        if (out == null) throw new FileNotFoundException("출력 스트림을 열 수 없습니다.");
        byte[] bytes = content.getBytes(StandardCharsets.UTF_8);
        Log.i(TAG, "SAF stream write contentLength=" + content.length() + " utf8Bytes=" + bytes.length);
        try (OutputStream stream = out) {
            stream.write(bytes);
            stream.flush();
        }
        return bytes.length;
    }

    private void deletePartialDocument(Uri uri) {
        try {
            DocumentsContract.deleteDocument(getContext().getContentResolver(), uri);
        } catch (Exception ignored) {
        }
    }

    // ---- MY RIDE GPX (내 코스 GPX keeps saveGpx above) ----

    private static final String DOWNLOAD_SUBDIR = "POWDERLINE";
    private static final String SHARE_DIR = "gpx-share";
    private static final long SHARE_FILE_MAX_AGE_MS = 24L * 60 * 60 * 1000;

    /**
     * Android 10+: writes the GPX straight to Download/POWDERLINE through MediaStore (no dialog, no storage permission).
     * Never overwrites: an existing name gets " (n)". Resolves {saved, fileName, location, bytes, uri} only after the
     * bytes are written and the entry is published; on failure the half-written entry is removed.
     * Android 9 and older: resolves {unsupported: true} (the app then uses the SAF saveGpx).
     */
    @PluginMethod
    public void saveGpxToDownloads(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            JSObject ret = new JSObject();
            ret.put("unsupported", true);
            call.resolve(ret);
            return;
        }
        final String content = call.getString("content");
        if (TextUtils.isEmpty(content)) {
            call.reject("저장할 GPX 내용이 없습니다.", "EMPTY_CONTENT");
            return;
        }
        final String requested = normalizeFileName(call.getString("fileName"));
        new Thread(() -> {
            ContentResolver resolver = getContext().getContentResolver();
            Uri collection = MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
            String relative = Environment.DIRECTORY_DOWNLOADS + "/" + DOWNLOAD_SUBDIR;
            Uri uri = null;
            try {
                String name = uniqueDownloadName(resolver, collection, relative, requested);
                ContentValues values = new ContentValues();
                values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                values.put(MediaStore.MediaColumns.MIME_TYPE, GPX_MIME);
                values.put(MediaStore.MediaColumns.RELATIVE_PATH, relative);
                values.put(MediaStore.MediaColumns.IS_PENDING, 1);
                uri = resolver.insert(collection, values);
                if (uri == null) throw new IOException("다운로드 폴더에 파일을 만들 수 없습니다.");
                byte[] bytes = content.getBytes(StandardCharsets.UTF_8);
                try (OutputStream out = resolver.openOutputStream(uri, "w")) {
                    if (out == null) throw new FileNotFoundException("출력 스트림을 열 수 없습니다.");
                    out.write(bytes);
                    out.flush();
                }
                ContentValues publish = new ContentValues();
                publish.put(MediaStore.MediaColumns.IS_PENDING, 0);
                resolver.update(uri, publish, null, null);
                String savedName = name;
                long size = bytes.length;
                try (Cursor cursor = resolver.query(uri, new String[]{MediaStore.MediaColumns.DISPLAY_NAME, MediaStore.MediaColumns.SIZE}, null, null, null)) {
                    if (cursor != null && cursor.moveToFirst()) {
                        String shown = cursor.getString(0);
                        if (!TextUtils.isEmpty(shown)) savedName = shown;
                        long stored = cursor.isNull(1) ? 0 : cursor.getLong(1);
                        if (stored > 0) size = stored;
                    }
                }
                Log.i(TAG, "Downloads write done bytes=" + size);
                JSObject ret = new JSObject();
                ret.put("saved", true);
                ret.put("fileName", savedName);
                ret.put("location", Environment.DIRECTORY_DOWNLOADS + "/" + DOWNLOAD_SUBDIR);
                ret.put("bytes", size);
                ret.put("uri", uri.toString());
                call.resolve(ret);
            } catch (Exception e) {
                Log.e(TAG, "Downloads GPX write failed", e);
                if (uri != null) {
                    try { resolver.delete(uri, null, null); } catch (Exception ignored) { }
                }
                call.reject("GPX 파일을 저장하지 못했습니다: " + e.getMessage(), "WRITE_FAILED", e);
            }
        }, "GpxDownloadsWrite").start();
    }

    @androidx.annotation.RequiresApi(Build.VERSION_CODES.Q)
    private static String uniqueDownloadName(ContentResolver resolver, Uri collection, String relative, String name) {
        int dot = name.toLowerCase(java.util.Locale.ROOT).lastIndexOf(".gpx");
        String base = dot > 0 ? name.substring(0, dot) : name;
        String candidate = name;
        for (int n = 1; n < 1000 && downloadExists(resolver, collection, relative, candidate); n++) candidate = base + " (" + n + ").gpx";
        return candidate;
    }

    @androidx.annotation.RequiresApi(Build.VERSION_CODES.Q)
    private static boolean downloadExists(ContentResolver resolver, Uri collection, String relative, String name) {
        String where = MediaStore.MediaColumns.RELATIVE_PATH + "=? AND " + MediaStore.MediaColumns.DISPLAY_NAME + "=?";
        try (Cursor cursor = resolver.query(collection, new String[]{MediaStore.MediaColumns._ID}, where, new String[]{relative + "/", name}, null)) {
            return cursor != null && cursor.getCount() > 0;
        } catch (Exception e) {
            return false; // cannot tell: MediaStore itself still never overwrites (it renames on a clash)
        }
    }

    /**
     * Shares the GPX as a file: written to cache/gpx-share under an ASCII-safe name, checked (exists, full size), then
     * offered with MIME application/gpx+xml through the app FileProvider with read permission. No text / subject is
     * attached. If the file cannot be written the share sheet is not opened. Only share files older than a day are
     * removed (never the one being shared).
     */
    @PluginMethod
    public void shareGpx(PluginCall call) {
        final String content = call.getString("content");
        if (TextUtils.isEmpty(content)) {
            call.reject("공유할 GPX 내용이 없습니다.", "EMPTY_CONTENT");
            return;
        }
        final String shareName = safeShareName(call.getString("shareName"));
        final String dialogTitle = call.getString("dialogTitle", "GPX");
        new Thread(() -> {
            try {
                File dir = new File(getContext().getCacheDir(), SHARE_DIR);
                if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("임시 폴더를 만들 수 없습니다.");
                removeOldShareFiles(dir);
                File file = new File(dir, shareName);
                int dot = shareName.lastIndexOf(".gpx");
                for (int n = 2; file.exists() && n < 1000; n++) file = new File(dir, shareName.substring(0, dot) + "-" + n + ".gpx");
                byte[] bytes = content.getBytes(StandardCharsets.UTF_8);
                try (FileOutputStream out = new FileOutputStream(file)) {
                    out.write(bytes);
                    out.getFD().sync();
                }
                if (!file.isFile() || file.length() != bytes.length || bytes.length == 0) {
                    file.delete();
                    throw new IOException("GPX 파일이 올바르게 만들어지지 않았습니다.");
                }
                final File shared = file;
                final Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", shared);
                Intent send = new Intent(Intent.ACTION_SEND);
                send.setType(GPX_MIME);
                send.putExtra(Intent.EXTRA_STREAM, uri);
                send.setClipData(ClipData.newRawUri(shared.getName(), uri));
                send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                Intent chooser = Intent.createChooser(send, dialogTitle);
                chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                Activity activity = getActivity();
                if (activity == null) throw new IllegalStateException("공유 화면을 열 수 없습니다.");
                activity.runOnUiThread(() -> {
                    try {
                        activity.startActivity(chooser);
                        JSObject ret = new JSObject();
                        ret.put("shared", true);
                        ret.put("fileName", shared.getName());
                        ret.put("bytes", shared.length());
                        call.resolve(ret);
                    } catch (Exception e) {
                        call.reject("공유 화면을 열 수 없습니다.", "NO_SHARE_UI", e);
                    }
                });
            } catch (Exception e) {
                Log.e(TAG, "GPX share failed", e);
                call.reject("GPX 파일을 공유하지 못했습니다: " + e.getMessage(), "SHARE_FAILED", e);
            }
        }, "GpxShareWrite").start();
    }

    private static void removeOldShareFiles(File dir) {
        File[] files = dir.listFiles();
        if (files == null) return;
        long cutoff = System.currentTimeMillis() - SHARE_FILE_MAX_AGE_MS;
        for (File f : files) {
            if (f.isFile() && f.lastModified() < cutoff) f.delete();
        }
    }

    private static String safeShareName(String raw) {
        String name = raw == null ? "" : raw.trim().replaceAll("[^A-Za-z0-9._-]", "-").replaceAll("-{2,}", "-");
        if (name.toLowerCase(java.util.Locale.ROOT).endsWith(".gpx")) name = name.substring(0, name.length() - 4);
        if (name.isEmpty() || name.equals("-")) name = "powderline-ride";
        return name + ".gpx"; // always a lower-case .gpx ending
    }

    private static String normalizeFileName(String raw) {
        String name = raw == null ? "" : raw.trim().replaceAll("[\\\\/?%*:|\"<>]", "-");
        if (name.isEmpty()) name = "powderline-route";
        if (!name.toLowerCase(java.util.Locale.ROOT).endsWith(".gpx")) name += ".gpx";
        return name;
    }
}
