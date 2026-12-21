const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");

const root=path.resolve(__dirname,"..");
const read=relative=>fs.readFileSync(path.join(root,relative),"utf8");
const manifest=read("android/app/src/main/AndroidManifest.xml");
const activity=read("android/app/src/main/java/com/magix/tankarena/MainActivity.java");
const gradle=read("android/app/build.gradle");

test("Android player is registered for phone and Android TV launchers without network permission",()=>{
 assert.match(manifest,/android\.software\.leanback/);
 assert.match(manifest,/android\.intent\.category\.LEANBACK_LAUNCHER/);
 assert.match(manifest,/android\.intent\.category\.LAUNCHER/);
 assert.match(manifest,/android:screenOrientation="landscape"/);
 assert.match(manifest,/android:hardwareAccelerated="true"/);
 assert.doesNotMatch(manifest,/uses-permission[^>]+INTERNET/);
 assert.match(manifest,/android:usesCleartextTraffic="false"/);
});
test("Android WebView serves bundled assets locally with hardware rendering and safe URL settings",()=>{
 assert.match(activity,/WebViewAssetLoader/);
 assert.match(activity,/appassets\.androidplatform\.net\/assets\/index\.html/);
 assert.match(activity,/setJavaScriptEnabled\(true\)/);
 assert.match(activity,/setDomStorageEnabled\(true\)/);
 assert.match(activity,/setLayerType\(View\.LAYER_TYPE_HARDWARE/);
 assert.match(activity,/setOverScrollMode\(View\.OVER_SCROLL_NEVER\)/);
 assert.match(activity,/code\.startsWith\("Arrow"\)/);
 assert.match(activity,/setAllowFileAccess\(false\)/);
 assert.match(activity,/setAllowContentAccess\(false\)/);
 assert.match(activity,/MIXED_CONTENT_NEVER_ALLOW/);
});
test("Android TV remote and common gamepad buttons are bridged to game keyboard codes",()=>{
 for(const code of ["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space","Escape","KeyV","KeyC","KeyP","Enter"]){
  assert.ok(activity.includes('return "'+code+'"'),"missing native mapping "+code);
 }
 assert.match(activity,/dispatchKeyEvent/);
 assert.match(activity,/dispatchToGame\("Escape", true, false\)/);
 assert.match(activity,/public void onBackPressed\(\)/);
 assert.doesNotMatch(activity,/case KeyEvent\.KEYCODE_BACK/);
});
test("APK assets include runtime levels and TAM1 but exclude editor importer bundle",()=>{
 for(const pattern of ['include "index.html"','include "css/**"','include "js/**"','include "levels/**"','include "assets/**"']){
  assert.ok(gradle.includes(pattern),"missing APK asset pattern "+pattern);
 }
 assert.match(gradle,/exclude "js\/gltf-importer-entry\.js"/);
 assert.match(gradle,/verifyTankArenaAssets/);
});

test("instrumentation smoke test covers offline bootstrap and TV remote lifecycle",()=>{
 const source=read("android/app/src/androidTest/java/com/magix/tankarena/OfflineWebViewSmokeTest.java");
 const workflow=fs.readFileSync(path.join(root,"../.github/workflows/tank-arena-android.yml"),"utf8");
 assert.match(source,/appassets\.androidplatform\.net/);
 assert.match(source,/getContext\('webgl'\)/);
 assert.match(source,/KEYCODE_DPAD_DOWN/);
 assert.match(source,/KEYCODE_BUTTON_START/);
 assert.match(source,/KEYCODE_BUTTON_B/);
 assert.match(source,/sendBack\(scenario\)/);
 assert.match(workflow,/reactivecircus\/android-emulator-runner@v2/);
 assert.match(workflow,/connectedDebugAndroidTest/);
 assert.ok(workflow.includes("working-directory: tank-arena/android"));
 assert.match(workflow,/Enable KVM for Android emulator/);
});
