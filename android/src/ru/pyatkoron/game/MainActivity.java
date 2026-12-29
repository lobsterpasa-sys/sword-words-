package ru.pyatkoron.game;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.graphics.Rect;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.AtomicFile;
import android.util.Log;
import android.view.DisplayCutout;
import android.view.Gravity;
import android.view.View;
import android.view.ViewTreeObserver;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Окно с игрой. Вся игра лежит внутри приложения, поэтому интернет не нужен и разрешений оно не просит.
 * Сохранения — файлы в личной папке приложения: их не видят другие программы, и они переживают обновление.
 */
public class MainActivity extends Activity {
    private static final String PAGE = "file:///android_asset/game/index.html", TAG = "PyatKoron";
    private static final int NIGHT = 0xFF140D08, PICK = 1, SAVE = 2, OLD = 87;

    private final Handler ui = new Handler(Looper.getMainLooper());
    private final Object lock = new Object();
    private FrameLayout root;
    private WebView web;
    private ValueCallback<Uri[]> pick;
    private String saveText;
    private volatile String edge = "0 0 0 0";
    private volatile boolean opened;
    private boolean front, lost;
    private int asked, falls;
    private long backAt = -9999, fallAt = -999999;

    // ---------- жизнь окна ----------
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30 ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(p);
        }
        orient(load("turn"));
        root = new FrameLayout(this);
        setContentView(root, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        watchEdges();
        full();
        open(state != null);
    }

    @Override
    protected void onResume() {
        super.onResume();
        front = true;
        full();
        if (lost) { lost = false; open(true); } else if (web != null) web.onResume();
    }

    @Override
    protected void onPause() {
        front = false;
        if (web != null) {
            web.evaluateJavascript("window.PK&&PK.save&&PK.save('auto')", null);
            web.onPause();
        }
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        ui.removeCallbacksAndMessages(null);
        close();
        super.onDestroy();
    }

    @Override
    public void onWindowFocusChanged(boolean has) {
        super.onWindowFocusChanged(has);
        if (has) full();
    }

    // ---------- игра ----------
    private void open(boolean again) {
        close();
        root.removeAllViews();
        try {
            web = new WebView(this);
        } catch (Throwable e) { // системный просмотрщик выключен или как раз обновляется
            Log.e(TAG, "webview", e);
            web = null;
            sorry("Телефон не даёт открыть игру", "Игре нужен системный компонент «Android System WebView». Включите или обновите его в Google Play и откройте игру снова.", true);
            return;
        }
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setAllowFileAccess(false);
        s.setGeolocationEnabled(false);
        if (Build.VERSION.SDK_INT >= 26) s.setSafeBrowsingEnabled(false);
        if (Build.VERSION.SDK_INT >= 29) web.setForceDarkAllowed(false);
        web.setBackgroundColor(NIGHT);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setHapticFeedbackEnabled(false);
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        if (Build.VERSION.SDK_INT >= 26) web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, true);
        web.addJavascriptInterface(new Bridge(), "PyatApp");
        web.setWebViewClient(new Page());
        web.setWebChromeClient(new Dialogs());
        root.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        int v = chrome(s.getUserAgentString());
        if (v > 0 && v < OLD) {
            final boolean g = again;
            web.setVisibility(View.GONE);
            Button b = sorry("Системный компонент устарел", "«Android System WebView» на телефоне версии " + v + ", а игре нужна " + OLD + " или новее. Обновите его и Chrome в Google Play.", true);
            b.setText("Всё равно открыть");
            b.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View x) { if (web == null) return; if (root.getChildCount() > 1) root.removeViewAt(1); web.setVisibility(View.VISIBLE); start(g); }
            });
            return;
        }
        start(again);
    }

    private void start(boolean again) {
        opened = false;
        web.loadUrl(PAGE + (again ? "#again" : ""));
        web.requestFocus();
        ui.removeCallbacks(late);
        ui.postDelayed(late, 40000);
    }

    /** Страница так и не ожила: сказать об этом, а не показывать чёрный экран. */
    private final Runnable late = new Runnable() {
        @Override public void run() {
            if (opened || web == null) return;
            if (!front) { ui.postDelayed(this, 20000); return; }
            sorry("Игра не запустилась", "Обновите в Google Play приложения «Android System WebView» и Chrome, затем попробуйте снова.", true);
        }
    };

    private void close() {
        if (web == null) return;
        WebView w = web;
        web = null;
        root.removeView(w);
        w.removeJavascriptInterface("PyatApp");
        w.destroy();
    }

    private static int chrome(String agent) {
        Matcher m = Pattern.compile("Chrome/(\\d+)").matcher(agent == null ? "" : agent);
        return m.find() ? Integer.parseInt(m.group(1)) : 0;
    }

    /** Сообщение на весь экран. Возвращает кнопку повтора. */
    private Button sorry(String title, String text, boolean store) {
        while (root.getChildCount() > (web == null ? 0 : 1)) root.removeViewAt(root.getChildCount() - 1);
        float d = getResources().getDisplayMetrics().density;
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setBackgroundColor(NIGHT);
        int p = (int) (28 * d);
        box.setPadding(p, p, p, p);
        TextView a = new TextView(this), b = new TextView(this);
        a.setText(title);
        a.setTextSize(23);
        a.setTextColor(0xFFF3DCA0);
        a.setGravity(Gravity.CENTER);
        b.setText(text);
        b.setTextSize(16);
        b.setTextColor(0xFFF4E8CD);
        b.setGravity(Gravity.CENTER);
        b.setPadding(0, p / 2, 0, p / 2);
        Button again = new Button(this);
        again.setText("Попробовать снова");
        again.setOnClickListener(new View.OnClickListener() {
            @Override public void onClick(View v) { open(true); }
        });
        box.addView(a);
        box.addView(b);
        if (store) {
            Button g = new Button(this);
            g.setText("Открыть Google Play");
            g.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=com.google.android.webview")));
                    } catch (ActivityNotFoundException e) {
                        Toast.makeText(MainActivity.this, "Google Play на телефоне не найден", Toast.LENGTH_LONG).show();
                    }
                }
            });
            box.addView(g, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        }
        box.addView(again, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        root.addView(box, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        return again;
    }

    // ---------- экран ----------
    /** Убрать строку состояния и кнопки системы: игра на весь экран. */
    @SuppressWarnings("deprecation")
    private void full() {
        View d = getWindow().getDecorView();
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = d.getWindowInsetsController();
            if (c != null) {
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsets.Type.systemBars());
            }
        } else {
            d.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
    }

    /** Следить за вырезом камеры, клавиатурой и краями, где система ловит жест «назад». */
    @SuppressWarnings("deprecation")
    private void watchEdges() {
        if (Build.VERSION.SDK_INT >= 28) {
            root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
                @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets in) {
                    DisplayCutout c = in.getDisplayCutout();
                    float d = getResources().getDisplayMetrics().density;
                    edges(c == null ? "0 0 0 0" : Math.round(c.getSafeInsetLeft() / d) + " " + Math.round(c.getSafeInsetTop() / d) + " " + Math.round(c.getSafeInsetRight() / d) + " " + Math.round(c.getSafeInsetBottom() / d));
                    if (Build.VERSION.SDK_INT < 30) return in.consumeDisplayCutout();
                    keyboard(in.getInsets(WindowInsets.Type.ime()).bottom);
                    return WindowInsets.CONSUMED; // отступы игра уже получила, второй раз их считать не надо
                }
            });
        }
        if (Build.VERSION.SDK_INT < 30) {
            root.getViewTreeObserver().addOnGlobalLayoutListener(new ViewTreeObserver.OnGlobalLayoutListener() {
                @Override public void onGlobalLayout() {
                    Rect r = new Rect();
                    root.getWindowVisibleDisplayFrame(r);
                    int h = root.getRootView().getHeight(), k = h - r.bottom;
                    keyboard(k > h * 0.18f ? k : 0);
                }
            });
        }
        if (Build.VERSION.SDK_INT >= 29) {
            root.addOnLayoutChangeListener(new View.OnLayoutChangeListener() {
                @Override public void onLayoutChange(View v, int l, int t, int r, int b, int l0, int t0, int r0, int b0) {
                    if (r - l == r0 - l0 && b - t == b0 - t0) return;
                    int w = r - l, h = b - t, e = (int) (56 * getResources().getDisplayMetrics().density);
                    v.setSystemGestureExclusionRects(Arrays.asList(new Rect(0, 0, e, h), new Rect(w - e, 0, w, h)));
                }
            });
        }
    }

    private void edges(String v) {
        if (v.equals(edge)) return;
        edge = v;
        run("window.PK_insets&&PK_insets()");
    }

    /** Клавиатура открыта: игра занимает место над ней. */
    private void keyboard(int px) {
        if (root.getPaddingBottom() == px) return;
        root.setPadding(0, 0, 0, px);
        if (px == 0) full();
    }

    private void orient(String v) {
        setRequestedOrientation("auto".equals(v) ? ActivityInfo.SCREEN_ORIENTATION_FULL_USER : ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
    }

    private void run(String js) {
        if (web != null) web.evaluateJavascript(js, null);
    }

    // ---------- кнопка «назад» ----------
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web == null || !opened || ++asked > 3) { finish(); return; }
        web.evaluateJavascript("window.PK_back?String(PK_back()):'false'", new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) {
                asked = 0;
                if (v != null && v.contains("true")) return;
                long now = SystemClock.elapsedRealtime();
                if (now - backAt < 2500) { finish(); return; }
                backAt = now;
                Toast.makeText(MainActivity.this, "Нажмите «назад» ещё раз, чтобы выйти", Toast.LENGTH_SHORT).show();
            }
        });
    }

    // ---------- файлы ----------
    @Override
    @SuppressWarnings("deprecation")
    protected void onActivityResult(int what, int result, Intent data) {
        super.onActivityResult(what, result, data);
        Uri u = result == RESULT_OK && data != null ? data.getData() : null;
        if (what == PICK) {
            ValueCallback<Uri[]> f = pick;
            pick = null;
            if (f != null) f.onReceiveValue(u == null ? null : new Uri[] { u });
        } else if (what == SAVE) {
            String t = saveText;
            saveText = null;
            if (u == null || t == null) { run("window.PK_saved&&PK_saved(false)"); return; }
            boolean ok = false;
            for (String mode : new String[] { "wt", "w" }) {
                try (OutputStream o = getContentResolver().openOutputStream(u, mode)) {
                    if (o == null) continue;
                    o.write(t.getBytes(StandardCharsets.UTF_8));
                    ok = true;
                    break;
                } catch (IOException | RuntimeException e) {
                    Log.e(TAG, "save " + mode, e);
                }
            }
            run("window.PK_saved&&PK_saved(" + (ok ? "true" : "null") + ")");
        }
    }

    private AtomicFile box(String key) {
        File dir = new File(getFilesDir(), "igra");
        if (!dir.isDirectory() && !dir.mkdirs()) Log.e(TAG, "no dir");
        return new AtomicFile(new File(dir, key.replaceAll("[^A-Za-z0-9._-]", "_")));
    }

    private String load(String key) {
        synchronized (lock) {
            try {
                return new String(box(key).readFully(), StandardCharsets.UTF_8);
            } catch (IOException e) {
                return null;
            }
        }
    }

    /** Запись целиком или никак: если телефон выключится посередине, останется прежнее сохранение. */
    private boolean store(String key, String text) {
        synchronized (lock) {
            AtomicFile f = box(key);
            FileOutputStream o = null;
            try {
                o = f.startWrite();
                o.write(text.getBytes(StandardCharsets.UTF_8));
                f.finishWrite(o);
                return true;
            } catch (IOException e) {
                Log.e(TAG, "write", e);
                if (o != null) f.failWrite(o);
                return false;
            }
        }
    }

    /** То, что игра может попросить у телефона. Вызывается не из главного потока. */
    private final class Bridge {
        @JavascriptInterface public String version() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (Exception e) {
                return "";
            }
        }
        @JavascriptInterface public void opened() { opened = true; }
        @JavascriptInterface public String insets() { return edge; }
        @JavascriptInterface public String read(String key) { return key == null ? null : load(key); }
        @JavascriptInterface public boolean write(String key, String text) { return key != null && text != null && store(key, text); }
        @JavascriptInterface public void erase(String key) { if (key != null) synchronized (lock) { box(key).delete(); } }
        @JavascriptInterface public void turn(final String v) {
            if (v == null || v.equals(load("turn"))) return;
            store("turn", v);
            ui.post(new Runnable() { @Override public void run() { orient(v); } });
        }
        @JavascriptInterface public void exit() {
            ui.post(new Runnable() { @Override public void run() { finish(); } });
        }
        @JavascriptInterface public void file(final String name, final String text) {
            ui.post(new Runnable() { @Override public void run() { ask(name, text); } });
        }
    }

    @SuppressWarnings("deprecation")
    private void ask(String name, String text) {
        saveText = text;
        try {
            startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, name), SAVE);
        } catch (ActivityNotFoundException e) {
            saveText = null;
            run("window.PK_saved&&PK_saved(null)");
        }
    }

    // ---------- страница ----------
    private final class Page extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return !url.startsWith(PAGE); }

        /** Системе не хватило памяти, и страницу выгрузили. Игра продолжится с автосохранения. */
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            if (v != web) return true;
            long now = SystemClock.elapsedRealtime();
            falls = now - fallAt < 90000 ? falls + 1 : 1;
            fallAt = now;
            close();
            if (falls > 3) sorry("Телефону не хватает памяти", "Закройте другие приложения и попробуйте снова. Игра сохранена.", false);
            else if (front) open(true);
            else lost = true;
            return true;
        }
    }

    private final class Dialogs extends WebChromeClient {
        @Override public boolean onConsoleMessage(ConsoleMessage m) {
            if (m.messageLevel() == ConsoleMessage.MessageLevel.ERROR) Log.e(TAG, m.message() + " @" + m.lineNumber());
            return true;
        }

        @Override
        @SuppressWarnings("deprecation")
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> f, FileChooserParams p) {
            if (pick != null) pick.onReceiveValue(null);
            pick = f;
            try {
                startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), PICK);
            } catch (ActivityNotFoundException e) {
                pick = null;
                Toast.makeText(MainActivity.this, "На телефоне нет приложения для выбора файлов", Toast.LENGTH_LONG).show();
                return false;
            }
            return true;
        }
    }
}
