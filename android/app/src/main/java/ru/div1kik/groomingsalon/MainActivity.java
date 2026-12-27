package ru.div1kik.groomingsalon;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // экран не гаснет во время игры
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        hideSystemBars();
        // мост для автообновления APK (версия сборки и установка новой поверх старой) —
        // только в debug-сборке: магазинные релизы обновляются через RuStore / Google Play (v1.20)
        if (BuildConfig.GS_UPDATER) {
            try {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    getBridge().getWebView().addJavascriptInterface(new UpdaterBridge(), "GSUpdater");
                }
            } catch (Exception ignored) {
                // веб-часть просто не увидит мост и обновление не предложит
            }
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    /** Скрывает строку состояния и навигационную панель (иммерсивный полноэкранный режим). */
    @SuppressWarnings("deprecation")
    private void hideSystemBars() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat controller =
            new WindowInsetsControllerCompat(getWindow(), getWindow().getDecorView());
        controller.hide(WindowInsetsCompat.Type.systemBars());
        controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        // запасной путь для Android < 11
        getWindow()
            .getDecorView()
            .setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            );
    }

    @Override
    public void onPause() {
        super.onPause();
        // сообщаем веб-части: приложение ушло в фон / экран заблокирован — звук и игра на паузу
        dispatchWindowEvent("gs-pause");
    }

    @Override
    public void onResume() {
        super.onResume();
        hideSystemBars();
        dispatchWindowEvent("gs-resume");
    }

    private void dispatchWindowEvent(String name) {
        try {
            if (getBridge() == null || getBridge().getWebView() == null) return;
            getBridge().getWebView().evaluateJavascript("window.dispatchEvent(new Event('" + name + "'));", null);
        } catch (Exception ignored) {
            // веб-часть ещё не готова
        }
    }

    /**
     * Мост window.GSUpdater для веб-части.
     * Скачивает новый APK в кэш приложения и открывает системный установщик — новая версия
     * ставится поверх текущей (ключ подписи тот же), прогресс и сохранения остаются.
     */
    private class UpdaterBridge {

        @JavascriptInterface
        public int versionCode() {
            try {
                if (Build.VERSION.SDK_INT >= 28) {
                    return (int) getPackageManager().getPackageInfo(getPackageName(), 0).getLongVersionCode();
                }
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode;
            } catch (Exception e) {
                return 0;
            }
        }

        @JavascriptInterface
        public void openUrl(final String url) {
            runOnUiThread(() -> openExternal(url));
        }

        @JavascriptInterface
        public void downloadAndInstall(final String url) {
            runOnUiThread(() -> Toast.makeText(MainActivity.this, "Загружаем обновление…", Toast.LENGTH_SHORT).show());
            new Thread(() -> {
                try {
                    File apk = new File(getCacheDir(), "update.apk");
                    if (apk.exists()) apk.delete();
                    HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
                    conn.setInstanceFollowRedirects(true);
                    conn.setConnectTimeout(20000);
                    conn.setReadTimeout(60000);
                    conn.connect();
                    int code = conn.getResponseCode();
                    if (code < 200 || code >= 300) {
                        conn.disconnect();
                        throw new IllegalStateException("HTTP " + code);
                    }
                    try (InputStream in = conn.getInputStream(); OutputStream out = new FileOutputStream(apk)) {
                        byte[] buf = new byte[16384];
                        int n;
                        while ((n = in.read(buf)) > 0) {
                            out.write(buf, 0, n);
                        }
                        out.flush();
                    }
                    conn.disconnect();
                    runOnUiThread(() -> installApk(apk));
                } catch (Exception e) {
                    runOnUiThread(() -> {
                        Toast.makeText(MainActivity.this, "Не удалось скачать обновление — открываем ссылку", Toast.LENGTH_LONG).show();
                        openExternal(url);
                    });
                }
            }).start();
        }
    }

    private void openExternal(String url) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        } catch (Exception ignored) {
            Toast.makeText(this, "Не удалось открыть ссылку", Toast.LENGTH_SHORT).show();
        }
    }

    private void installApk(File apk) {
        try {
            Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", apk);
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(uri, "application/vnd.android.package-archive");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (Exception e) {
            Toast.makeText(this, "Не удалось открыть установщик обновления", Toast.LENGTH_LONG).show();
        }
    }
}
