const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const runtime = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");
const extract = (name, next) => {
  const start = runtime.indexOf("function " + name + "(");
  const end = runtime.indexOf("\nfunction " + next + "(", start);
  assert.ok(start >= 0 && end > start, name + " must be present");
  return runtime.slice(start, end);
};

test("player markers are clipped and scaled against their own viewport", () => {
  const marker = extract("drawMarker", "crosshair");
  assert.match(marker, /normalizeViewport\(camera\?\.viewport\)/);
  assert.match(marker, /p\.x<vp\.x\+15\|\|p\.x>vp\.x\+vp\.width-15/);
  assert.match(marker, /p\.y<vp\.y\|\|p\.y>vp\.y\+vp\.height\+10/);
  assert.match(marker, /Math\.min\(vp\.width,vp\.height\)\/815/);
  assert.doesNotMatch(marker, /p\.x<15\|\|p\.x>W-15|let s=uiScale/);
});

test("crosshair size is based on the active player viewport, not the full canvas", () => {
  const crosshair = extract("crosshair", "drawEffects");
  assert.match(crosshair, /function crosshair\(x,y,player=primaryPlayerContext,viewport=null\)/);
  assert.match(crosshair, /Math\.min\(vp\.width,vp\.height\)\/815/);
  const effects = extract("drawEffects", "updateHUD");
  assert.match(effects, /crosshair\(x,y,player,vp\)/);
  assert.match(effects, /const viewportScale=clamp\(Math\.min\(vp\.width,vp\.height\)\/815/);
  assert.match(effects, /22\*viewportScale/);
  assert.match(effects, /7\*viewportScale/);
});
