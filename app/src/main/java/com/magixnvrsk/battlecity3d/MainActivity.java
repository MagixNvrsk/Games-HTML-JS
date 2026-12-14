package com.magixnvrsk.battlecity3d;

import android.app.Activity;
import android.app.UiModeManager;
import android.content.Context;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {
    private WebView webView;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        applyImmersiveMode();

        webView = new WebView(this);
        webView.setFocusable(true);
        webView.setFocusableInTouchMode(true);
        webView.setBackgroundColor(0xFF0D1022);
        webView.addJavascriptInterface(new AndroidHostBridge(), "AndroidHost");

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        webView.setWebViewClient(new WebViewClient());
        webView.setWebChromeClient(new WebChromeClient());
        setContentView(webView);
        webView.loadUrl("file:///android_asset/game/index.html");
        webView.requestFocus();
    }


    private final class AndroidHostBridge {
        @JavascriptInterface
        public boolean isAndroidTv() {
            UiModeManager uiMode = (UiModeManager) getSystemService(Context.UI_MODE_SERVICE);
            boolean televisionMode = uiMode != null
                    && uiMode.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION;
            boolean leanback = getPackageManager().hasSystemFeature(PackageManager.FEATURE_LEANBACK);
            return televisionMode || leanback;
        }
    }

    private void applyImmersiveMode() {
        Window window = getWindow();
        window.setStatusBarColor(0xFF0D1022);
        window.setNavigationBarColor(0xFF0D1022);
        window.getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
        );
    }

    private boolean sendKeyToGame(String key, String code, boolean down) {
        if (webView == null) return false;
        String type = down ? "keydown" : "keyup";
        String js = "window.dispatchEvent(new KeyboardEvent('" + type + "',{key:'"
                + key + "',code:'" + code + "',bubbles:true,cancelable:true}));";
        webView.evaluateJavascript(js, null);
        return true;
    }

    private String[] mapTvKey(int keyCode) {
        switch (keyCode) {
            case KeyEvent.KEYCODE_DPAD_UP: return new String[]{"ArrowUp", "ArrowUp"};
            case KeyEvent.KEYCODE_DPAD_DOWN: return new String[]{"ArrowDown", "ArrowDown"};
            case KeyEvent.KEYCODE_DPAD_LEFT: return new String[]{"ArrowLeft", "ArrowLeft"};
            case KeyEvent.KEYCODE_DPAD_RIGHT: return new String[]{"ArrowRight", "ArrowRight"};
            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_ENTER:
            case KeyEvent.KEYCODE_BUTTON_A: return new String[]{"Enter", "Enter"};
            case KeyEvent.KEYCODE_BUTTON_B: return new String[]{"Escape", "Escape"};
            case KeyEvent.KEYCODE_BUTTON_X:
            case KeyEvent.KEYCODE_BUTTON_R1: return new String[]{" ", "Space"};
            default: return null;
        }
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        String[] mapped = mapTvKey(keyCode);
        if (mapped != null) return sendKeyToGame(mapped[0], mapped[1], true);
        if (keyCode == KeyEvent.KEYCODE_BACK) {
            return sendKeyToGame("Escape", "Escape", true);
        }
        return super.onKeyDown(keyCode, event);
    }

    @Override
    public boolean onKeyUp(int keyCode, KeyEvent event) {
        String[] mapped = mapTvKey(keyCode);
        if (mapped != null) return sendKeyToGame(mapped[0], mapped[1], false);
        if (keyCode == KeyEvent.KEYCODE_BACK) {
            return sendKeyToGame("Escape", "Escape", false);
        }
        return super.onKeyUp(keyCode, event);
    }

    @Override
    protected void onResume() {
        super.onResume();
        applyImmersiveMode();
        if (webView != null) webView.onResume();
    }

    @Override
    protected void onPause() {
        if (webView != null) webView.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.loadUrl("about:blank");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
