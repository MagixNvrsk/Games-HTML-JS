package com.magix.tankarena;

import android.os.SystemClock;
import android.util.Log;
import android.view.KeyEvent;
import android.webkit.WebView;

import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

@RunWith(AndroidJUnit4.class)
public final class OfflineWebViewSmokeTest {
    @Test
    public void bundledGameBootsRendersAndAcceptsTvRemoteKeys() throws Exception {
        try (ActivityScenario<MainActivity> scenario =
                     ActivityScenario.launch(MainActivity.class)) {
            AtomicReference<WebView> webViewRef = new AtomicReference<>();
            scenario.onActivity(activity ->
                    webViewRef.set(activity.findViewById(R.id.tank_arena_webview)));
            WebView webView = webViewRef.get();
            assertNotNull("native Activity must expose its game WebView", webView);

            JSONObject ready = waitForState(webView,
                    "(() => {"
                            + "const canvas=document.getElementById('world');"
                            + "const start=document.getElementById('start');"
                            + "const renderer=canvas&&(canvas.getContext('webgl')?'webgl':"
                            + "(canvas.getContext('2d')?'software':'none'));"
                            + "return {ready:!!(start&&typeof start.onclick==='function'"
                            + "&&window.TANK_ARENA_MODEL_ASSETS&&window.TANK_ARENA_LEVELS),"
                            + "origin:location.origin,width:canvas?canvas.width:0,"
                            + "height:canvas?canvas.height:0,renderer:renderer};"
                            + "})()");
            assertTrue("game must be served from the local WebViewAssetLoader origin",
                    "https://appassets.androidplatform.net".equals(ready.optString("origin")));
            assertTrue("runtime canvas must have a drawable size",
                    ready.optInt("width") > 0 && ready.optInt("height") > 0);
            assertTrue("WebView must initialize WebGL or the software fallback",
                    "webgl".equals(ready.optString("renderer"))
                            || "software".equals(ready.optString("renderer")));

            sendKey(scenario, KeyEvent.KEYCODE_DPAD_DOWN);
            JSONObject focused = waitForState(webView,
                    "({focused:!!document.querySelector('.pad-focus')})");
            assertTrue("TV D-pad must move focus to a menu control",
                    focused.optBoolean("focused"));

            sendKey(scenario, KeyEvent.KEYCODE_BUTTON_START);
            JSONObject running = waitForState(webView,
                    "({running:!document.getElementById('combatInfo').hidden && document.getElementById('overlay').hidden,"
                    + "started:!document.getElementById('combatInfo').hidden,overlayHidden:document.getElementById('overlay').hidden,"
                    + "gameState:window.__TANK_ARENA_DEBUG_STATE?.state||'unavailable'})");
            assertTrue("first Start must leave the match actively running, not paused",
                    running.optBoolean("running"));
            assertTrue("first Start must set the internal game state to run; diagnostics="
                    + running, "run".equals(running.optString("gameState")));
            evaluate(webView, "install KeyP observers", "(() => { window.__tankArenaKeyEvents=[]; window.__tankArenaStartCapture=[]; window.addEventListener('keydown', e => { if(e.code==='KeyP') window.__tankArenaStartCapture.push({key:e.key,code:e.code,repeat:e.repeat,target:e.target?.tagName||'',activeElement:document.activeElement?.tagName||''}); }, true); window.addEventListener('keydown', e => { if(e.code==='KeyP') { const d=window.__TANK_ARENA_DEBUG_STATE; window.__tankArenaKeyEvents.push({key:e.key,code:e.code,repeat:e.repeat,defaultPrevented:e.defaultPrevented,state:d?.state||'unavailable',overlayHidden:document.getElementById('overlay').hidden,started:d?.started===true,handlerTrace:d?.lastNativeKeyTrace||null}); } }); return {installed:true}; })()");
            sendKey(scenario, KeyEvent.KEYCODE_BUTTON_START);
            JSONObject keyReceived = waitForState(webView,
                    "({eventSeen:Array.isArray(window.__tankArenaKeyEvents)&&window.__tankArenaKeyEvents.length>0,key:window.__tankArenaKeyEvents?.[0]?.key||'',code:window.__tankArenaKeyEvents?.[0]?.code||'',repeat:window.__tankArenaKeyEvents?.[0]?.repeat,defaultPrevented:window.__tankArenaKeyEvents?.[0]?.defaultPrevented,stateAfterKey:window.__tankArenaKeyEvents?.[0]?.state||'',handlerTrace:window.__tankArenaKeyEvents?.[0]?.handlerTrace||null,overlayHiddenAfterKey:window.__tankArenaKeyEvents?.[0]?.overlayHidden})");
            assertTrue("native Android Start key must reach the WebView as KeyP",
                    keyReceived.optBoolean("eventSeen"));
            assertTrue("native Android Start key must preserve the P key value",
                    "p".equals(keyReceived.optString("key")));
            assertTrue("native Android Start key must be a non-repeated keydown; diagnostics="
                            + keyReceived,
                    !keyReceived.optBoolean("repeat", true));
            assertTrue("game keydown handler must transition run to pause before later listeners; diagnostics="
                            + keyReceived,
                    "pause".equals(keyReceived.optString("stateAfterKey")));
            assertTrue("pause transition must reveal the overlay in the same keydown; diagnostics="
                            + keyReceived,
                    !keyReceived.optBoolean("overlayHiddenAfterKey", true));
            JSONObject paused = waitForState(webView,
                    "({paused:!document.getElementById('overlay').hidden,gameState:window.__TANK_ARENA_DEBUG_STATE?.state||'unavailable',started:window.__TANK_ARENA_DEBUG_STATE?.started===true,overlayHidden:document.getElementById('overlay').hidden})");
            assertTrue("TV Start key must open the pause panel during a match",
                    paused.optBoolean("paused"));

            sendBack(scenario);
            JSONObject backResumed = waitForState(webView,
                    "({resumed:document.getElementById('overlay').hidden,gameState:window.__TANK_ARENA_DEBUG_STATE?.state||'unavailable'})");
            assertTrue("Android Back callback must close the existing pause panel and resume the match",
                    backResumed.optBoolean("resumed"));
            assertTrue("Android Back callback must restore the running game state",
                    "run".equals(backResumed.optString("gameState")));

            sendKey(scenario, KeyEvent.KEYCODE_BUTTON_START);
            JSONObject pausedAgain = waitForState(webView,
                    "({eventSeen:Array.isArray(window.__tankArenaStartCapture)&&window.__tankArenaStartCapture.length>1,"
                            + "captureCount:window.__tankArenaStartCapture?.length||0,"
                            + "bubbleCount:window.__tankArenaKeyEvents?.length||0,"
                            + "captureCode:window.__tankArenaStartCapture?.[1]?.code||'',"
                            + "captureKey:window.__tankArenaStartCapture?.[1]?.key||'',"
                            + "captureTarget:window.__tankArenaStartCapture?.[1]?.target||'',"
                            + "activeElement:window.__tankArenaStartCapture?.[1]?.activeElement||'',"
                            + "repeat:window.__tankArenaStartCapture?.[1]?.repeat,"
                            + "stateAfterKey:window.__tankArenaKeyEvents?.[1]?.state||'not-observed',"
                            + "handlerTrace:window.__tankArenaKeyEvents?.[1]?.handlerTrace||null,"
                            + "overlayHiddenAfterKey:window.__tankArenaKeyEvents?.[1]?.overlayHidden,"
                            + "paused:!document.getElementById('overlay').hidden,"
                            + "gameState:window.__TANK_ARENA_DEBUG_STATE?.state||'unavailable'})");
            assertTrue("third Start must reach the WebView after Android Back; diagnostics="
                            + pausedAgain, pausedAgain.optBoolean("eventSeen"));
            assertTrue("third Start must reach the game as a non-repeated KeyP; diagnostics="
                            + pausedAgain,
                    "KeyP".equals(pausedAgain.optString("captureCode"))
                            && "p".equals(pausedAgain.optString("captureKey"))
                            && !pausedAgain.optBoolean("repeat", true));
            assertTrue("third Start must reopen pause after Back; diagnostics=" + pausedAgain,
                    pausedAgain.optBoolean("paused")
                            && "pause".equals(pausedAgain.optString("gameState")));

            sendKey(scenario, KeyEvent.KEYCODE_BUTTON_B);
            JSONObject bResumed = waitForState(webView,
                    "({resumed:document.getElementById('overlay').hidden,gameState:window.__TANK_ARENA_DEBUG_STATE?.state||'unavailable'})");
            assertTrue("TV B key must close the pause panel",
                    bResumed.optBoolean("resumed"));
            assertTrue("TV B key must restore the running game state",
                    "run".equals(bResumed.optString("gameState")));
        }
    }

    private static JSONObject evaluate(WebView webView, String stage, String expression)
            throws Exception {
        AtomicReference<String> value = new AtomicReference<>("null");
        CountDownLatch latch = new CountDownLatch(1);
        long startedAt = SystemClock.elapsedRealtime();
        Log.i("TankArenaSmokeTest", "evaluate begin: " + stage + "; " + describeWebView(webView));
        InstrumentationRegistry.getInstrumentation().runOnMainSync(() -> {
            Log.i("TankArenaSmokeTest", "evaluate dispatched on UI thread: " + stage);
            webView.evaluateJavascript(expression, result -> {
                value.set(result == null ? "null" : result);
                Log.i("TankArenaSmokeTest", "evaluate callback: " + stage + " after "
                        + (SystemClock.elapsedRealtime() - startedAt) + "ms; result=" + value.get());
                latch.countDown();
            });
        });
        boolean completed = latch.await(15, TimeUnit.SECONDS);
        if (!completed) {
            throw new AssertionError("WebView JS evaluation callback timed out at stage '"
                    + stage + "' after "
                    + (SystemClock.elapsedRealtime() - startedAt) + "ms; "
                    + describeWebView(webView));
        }
        return new JSONObject(value.get());
    }

    private static String describeWebView(WebView webView) {
        return "url=" + webView.getUrl()
                + ", progress=" + webView.getProgress()
                + ", attached=" + webView.isAttachedToWindow()
                + ", visibility=" + webView.getVisibility()
                + ", size=" + webView.getWidth() + "x" + webView.getHeight();
    }

    private static void sendKey(ActivityScenario<MainActivity> scenario, int keyCode) {
        scenario.onActivity(activity -> {
            activity.dispatchKeyEvent(new KeyEvent(KeyEvent.ACTION_DOWN, keyCode));
            activity.dispatchKeyEvent(new KeyEvent(KeyEvent.ACTION_UP, keyCode));
        });
    }

    private static void sendBack(ActivityScenario<MainActivity> scenario) {
        scenario.onActivity(MainActivity::onBackPressed);
    }

    private static JSONObject waitForState(WebView webView, String expression)
            throws Exception {
        long deadline = SystemClock.elapsedRealtime() + TimeUnit.SECONDS.toMillis(25);
        String lastValue = "null";
        while (SystemClock.elapsedRealtime() < deadline) {
            AtomicReference<String> value = new AtomicReference<>("null");
            CountDownLatch latch = new CountDownLatch(1);
            InstrumentationRegistry.getInstrumentation().runOnMainSync(() ->
                    webView.evaluateJavascript(
                            expression,
                            result -> {
                                value.set(result == null ? "null" : result);
                                latch.countDown();
                            }));
            boolean callbackCompleted = latch.await(5, TimeUnit.SECONDS);
            if (!callbackCompleted) {
                throw new AssertionError("WebView JS callback timed out while waiting for state; "
                        + "expression=" + expression + "; lastValue=" + value.get() + "; "
                        + describeWebView(webView));
            }
            lastValue = value.get();
            if (lastValue != null && !"null".equals(lastValue)
                    && !"{}".equals(lastValue)) {
                JSONObject state = new JSONObject(lastValue);
                if (state.optBoolean("ready")
                        || state.optBoolean("focused")
                        || state.optBoolean("running")
                        || state.optBoolean("paused")
                        || state.optBoolean("resumed")
                        || state.optBoolean("eventSeen")) {
                    return state;
                }
            }
            Thread.sleep(250);
        }
        throw new AssertionError("Timed out waiting for WebView JS state: " + lastValue);
    }
}
