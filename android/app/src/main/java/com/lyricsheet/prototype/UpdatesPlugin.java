package com.lyricsheet.prototype;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Settings › Updates: like the Mac app's (desktop/updater.js). Looks at the latest GitHub Release of the
 * (public) repo and, if it's newer, downloads LyricSheet.apk and hands it to Android's installer.
 */
@CapacitorPlugin(name = "Updates")
public class UpdatesPlugin extends Plugin {

    private static final String RELEASE = "https://api.github.com/repos/ScottDrick5/LyricSheet/releases/latest";
    private static final String ASSET = "LyricSheet.apk";

    private static class Release {
        String version = "", url = null, page = "";
    }

    @PluginMethod
    public void version(PluginCall call) {
        JSObject result = new JSObject();
        result.put("version", current());
        call.resolve(result);
    }

    /** → { current, latest, available, page } */
    @PluginMethod
    public void check(PluginCall call) {
        new Thread(() -> {
            try {
                Release release = latest();
                JSObject result = new JSObject();
                result.put("current", current());
                result.put("latest", release.version);
                result.put("available", release.url != null && newer(release.version, current()));
                result.put("page", release.page);
                call.resolve(result);
            } catch (Exception e) {
                call.reject(e.getMessage());
            }
        }).start();
    }

    /** → { needsPermission } or, once Android's installer is open, { installing } */
    @PluginMethod
    public void install(PluginCall call) {
        // Android asks once whether this app may install apps; send them there first
        if (Build.VERSION.SDK_INT >= 26 && !getContext().getPackageManager().canRequestPackageInstalls()) {
            Intent allow = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + getContext().getPackageName()));
            getActivity().startActivity(allow);
            JSObject result = new JSObject();
            result.put("needsPermission", true);
            call.resolve(result);
            return;
        }
        new Thread(() -> {
            try {
                Release release = latest();
                if (release.url == null) throw new IOException("The latest release doesn't have an Android app yet.");
                File folder = new File(getContext().getCacheDir(), "updates");
                if (!folder.exists() && !folder.mkdirs()) throw new IOException("Couldn't make room for the download.");
                File file = new File(folder, ASSET);
                download(release.url, file);
                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
                Intent open = new Intent(Intent.ACTION_VIEW)
                    .setDataAndType(uri, "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                getActivity().startActivity(open);
                JSObject result = new JSObject();
                result.put("installing", release.version);
                call.resolve(result);
            } catch (Exception e) {
                call.reject(e.getMessage());
            }
        }).start();
    }

    private String current() {
        try {
            return getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0).versionName;
        } catch (Exception e) {
            return "dev";
        }
    }

    private static HttpURLConnection open(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setRequestProperty("User-Agent", "LyricSheet-updater");
        c.setConnectTimeout(30000);
        c.setReadTimeout(30000);
        int code = c.getResponseCode();   // follows the download's redirect to GitHub's file host
        if (code != 200) {
            c.disconnect();
            throw new IOException("GitHub answered " + code);
        }
        return c;
    }

    private static Release latest() throws Exception {
        HttpURLConnection c = open(RELEASE);
        ByteArrayOutputStream body = new ByteArrayOutputStream();
        try (InputStream in = c.getInputStream()) {
            copy(in, body);
        } finally {
            c.disconnect();
        }
        JSONObject json = new JSONObject(body.toString("UTF-8"));
        Release release = new Release();
        release.version = json.optString("tag_name").replaceFirst("^v", "");
        release.page = json.optString("html_url");
        JSONArray assets = json.optJSONArray("assets");
        for (int i = 0; assets != null && i < assets.length(); i++) {
            JSONObject a = assets.getJSONObject(i);
            if (ASSET.equals(a.optString("name"))) release.url = a.optString("browser_download_url");
        }
        return release;
    }

    private static void download(String url, File file) throws IOException {
        HttpURLConnection c = open(url);
        long expected = c.getContentLength();
        try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(file)) {
            copy(in, out);
        } finally {
            c.disconnect();
        }
        if (expected > 0 && file.length() != expected) throw new IOException("The download didn't finish.");
    }

    private static void copy(InputStream in, OutputStream out) throws IOException {
        byte[] buffer = new byte[65536];
        int n;
        while ((n = in.read(buffer)) > 0) out.write(buffer, 0, n);
    }

    // 1.2.10 > 1.2.9 (a development build counts as older than any release)
    private static boolean newer(String a, String b) {
        String[] x = a.split("\\."), y = b.split("\\.");
        for (int i = 0; i < Math.max(x.length, y.length); i++) {
            int p = number(x, i), q = number(y, i);
            if (p != q) return p > q;
        }
        return false;
    }

    private static int number(String[] parts, int i) {
        try {
            return i < parts.length ? Integer.parseInt(parts[i]) : 0;
        } catch (NumberFormatException e) {
            return 0;
        }
    }
}
