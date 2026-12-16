package app.selfupdate;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;

/**
 * Updates the app to a newer APK from inside the app, with no browser:
 *   install({ url, sha256 })  downloads the APK into the app's cache (events "progress" { percent }),
 *                             checks its SHA-256, and gives it to Android's PackageInstaller.
 * Android then shows its own "Update this app?" sheet (one tap; on Android 12+ it may skip even
 * that once this app installed itself before). Android then closes the app on its new version; the
 * player opens it again. Events "status" { status: confirm | done | failed | cancelled, message }.
 *   canInstall()              whether Android lets this app install updates ("Install unknown apps").
 *   openInstallSettings()     opens that switch for this app.
 * The APK must be signed with the same key as the installed app, or Android refuses it.
 */
@CapacitorPlugin(name = "ApkUpdater")
public class ApkUpdaterPlugin extends Plugin {

    static final String ACTION = "app.selfupdate.INSTALL_STATUS";
    private BroadcastReceiver receiver;
    private volatile boolean busy = false;

    @Override
    public void load() {
        receiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
                String message = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
                JSObject ev = new JSObject();
                if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                    // Android wants the player's OK: show its "Update this app?" sheet (the app is in
                    // front, so it may open it).
                    Intent confirm = Build.VERSION.SDK_INT >= 33
                        ? intent.getParcelableExtra(Intent.EXTRA_INTENT, Intent.class)
                        : intent.getParcelableExtra(Intent.EXTRA_INTENT);
                    if (confirm != null) {
                        confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        context.startActivity(confirm);
                    }
                    ev.put("status", "confirm");
                } else if (status == PackageInstaller.STATUS_SUCCESS) {
                    busy = false;
                    ev.put("status", "done");
                } else {
                    busy = false;
                    ev.put("status", status == PackageInstaller.STATUS_FAILURE_ABORTED ? "cancelled" : "failed");
                    ev.put("message", message == null ? "" : message);
                }
                notifyListeners("status", ev);
            }
        };
        ContextCompat.registerReceiver(getContext(), receiver, new IntentFilter(ACTION), ContextCompat.RECEIVER_NOT_EXPORTED);
    }

    @Override
    protected void handleOnDestroy() {
        try {
            getContext().unregisterReceiver(receiver);
        } catch (Exception ignored) {}
    }

    @PluginMethod
    public void canInstall(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("allowed", Build.VERSION.SDK_INT < 26 || getContext().getPackageManager().canRequestPackageInstalls());
        call.resolve(ret);
    }

    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 26) {
            Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        }
        call.resolve();
    }

    @PluginMethod
    public void install(PluginCall call) {
        final String url = call.getString("url");
        final String sha256 = call.getString("sha256", "").toLowerCase(Locale.ROOT);
        // The file is checked against sha256 before Android sees it, and Android itself only accepts
        // an APK signed with this app's key, so the address may be http (a test feed) or https.
        if (url == null || !(url.startsWith("https://") || url.startsWith("http://")) || sha256.length() != 64) {
            call.reject("A url and a sha256 are required");
            return;
        }
        if (busy) {
            call.reject("An update is already being installed");
            return;
        }
        busy = true;
        new Thread(() -> {
            try {
                File apk = new File(getContext().getCacheDir(), "update-" + sha256.substring(0, 16) + ".apk");
                if (!(apk.exists() && sha256.equals(hash(apk)))) {
                    for (File old : getContext().getCacheDir().listFiles()) {
                        if (old.getName().startsWith("update-") && old.getName().endsWith(".apk")) old.delete();
                    }
                    download(url, apk);
                    String got = hash(apk);
                    if (!sha256.equals(got)) {
                        apk.delete();
                        throw new Exception("The download was damaged (checksum mismatch). Try again.");
                    }
                } else {
                    progress(100);
                }
                commit(apk);
                call.resolve();
            } catch (Exception e) {
                busy = false;
                call.reject(e.getMessage() == null ? "Update failed" : e.getMessage());
            }
        }).start();
    }

    private void progress(int percent) {
        JSObject ev = new JSObject();
        ev.put("percent", percent);
        notifyListeners("progress", ev);
    }

    private void download(String url, File into) throws Exception {
        File part = new File(into.getPath() + ".part");
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        conn.setConnectTimeout(20000);
        conn.setReadTimeout(30000);
        int code = conn.getResponseCode();
        if (code != 200) throw new Exception("Download failed (" + code + ")");
        long total = conn.getContentLengthLong();
        long done = 0;
        int last = -1;
        try (InputStream in = conn.getInputStream(); OutputStream out = new FileOutputStream(part)) {
            byte[] buf = new byte[64 * 1024];
            int n;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
                done += n;
                int pct = total > 0 ? (int) (done * 100 / total) : 0;
                if (pct != last) {
                    last = pct;
                    progress(pct);
                }
            }
        } finally {
            conn.disconnect();
        }
        if (!part.renameTo(into)) throw new Exception("Could not save the download");
    }

    private static String hash(File f) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(f)) {
            byte[] buf = new byte[64 * 1024];
            int n;
            while ((n = in.read(buf)) > 0) md.update(buf, 0, n);
        }
        StringBuilder sb = new StringBuilder();
        for (byte b : md.digest()) sb.append(String.format(Locale.ROOT, "%02x", b));
        return sb.toString();
    }

    private void commit(File apk) throws Exception {
        Context ctx = getContext();
        PackageInstaller installer = ctx.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(ctx.getPackageName());
        params.setSize(apk.length());
        if (Build.VERSION.SDK_INT >= 31) {
            // Lets Android skip the confirmation when it allows that (this app is the installer of record).
            params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        }
        int id = installer.createSession(params);
        try (PackageInstaller.Session session = installer.openSession(id)) {
            try (InputStream in = new FileInputStream(apk); OutputStream out = session.openWrite("app.apk", 0, apk.length())) {
                byte[] buf = new byte[64 * 1024];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                session.fsync(out);
            }
            // Android replaces the app and closes it; it can't reopen itself (Android 14+ forbids that from
            // the background), so the site tells the player beforehand to open it again.
            Intent intent = new Intent(ACTION).setPackage(ctx.getPackageName());
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            PendingIntent pending = PendingIntent.getBroadcast(ctx, id, intent, flags);
            session.commit(pending.getIntentSender());
        }
    }
}
