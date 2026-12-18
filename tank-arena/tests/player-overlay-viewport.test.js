const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const runtime = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");
const start = runtime.indexOf("function drawEffects(");
const end = runtime.indexOf("\nlet oldTimer", start);
assert.ok(start >= 0 && end > start, "drawEffects must be present");
const drawEffects = runtime.slice(start, end);

test("2D combat overlays use the active viewport origin and dimensions", () => {
  assert.match(drawEffects, /const centerX=vp\.x\+vp\.width\/2,centerY=vp\.y\+vp\.height\/2/);
  assert.match(drawEffects, /ctx\.fillRect\(vp\.x,vp\.y,vp\.width,vp\.height\)/);
  assert.match(drawEffects, /const radius=shortSide\*\.39/);
  assert.match(drawEffects, /ctx\.rect\(vp\.x,vp\.y,vp\.width,vp\.height\)/);
  assert.doesNotMatch(drawEffects, /\b(?:W|H)\s*\/\s*2|\b(?:W|H)\s*\*\s*\.\d+/);
});

test("hurt vignette, crosshair and optic are centered inside each player viewport", () => {
  assert.match(drawEffects, /createRadialGradient\(centerX,centerY/);
  assert.match(drawEffects, /ctx\.translate\(centerX,centerY\)/);
  assert.match(drawEffects, /let x=centerX,y=centerY/);
  assert.match(drawEffects, /ctx\.arc\(centerX,centerY,radius/);
  assert.match(drawEffects, /fillText\("ОПТИКА · 2\.4×",centerX,centerY\+radius/);
});
