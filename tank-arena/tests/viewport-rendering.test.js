const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const runtime = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");

test("viewport normalization defaults to the full canvas and rejects invalid dimensions", () => {
  const match = runtime.match(/function normalizeViewport\(viewport\)\{[\s\S]*?\n\}/);
  assert.ok(match, "normalizeViewport must be present in runtime");
  const normalizeViewport = new Function("W", "H", match[0] + "; return normalizeViewport;")(1280, 720);
  assert.deepEqual(normalizeViewport(), { x: 0, y: 0, width: 1280, height: 720 });
  assert.deepEqual(normalizeViewport({ x: 640, y: 0, width: 640, height: 720 }), { x: 640, y: 0, width: 640, height: 720 });
  assert.throws(() => normalizeViewport({ x: 0, y: 0, width: 0, height: 720 }), /положительную ширину и высоту/);
  assert.throws(() => normalizeViewport({ x: 0, y: 0, width: 640, height: -1 }), /положительную ширину и высоту/);
});

test("camera projection and project() use viewport dimensions and offsets", () => {
  assert.match(runtime, /function makeCamera\(e,yaw,pitch,ortho,extent,viewport=null\)/);
  assert.match(runtime, /projection\(e,r,u,f,ortho,extent,vp\.width\/vp\.height/);
  assert.match(runtime, /vp\.x\+vp\.width\/2/);
  assert.match(runtime, /vp\.y\+vp\.height\/2/);
});

test("WebGL renderer clips clears and draws to the requested viewport", () => {
  assert.match(runtime, /render\(cam,sky,batches,hands,handCam,stamp,dirty,viewport=null\)/);
  assert.match(runtime, /gl\.enable\(gl\.SCISSOR_TEST\)/);
  assert.match(runtime, /gl\.scissor\(vp\.x,view\.height-vp\.y-vp\.height,vp\.width,vp\.height\)/);
  assert.match(runtime, /gl\.disable\(gl\.SCISSOR_TEST\)/);
});

test("software renderer composites only the requested viewport rectangle", () => {
  assert.match(runtime, /render\(cam,sky,batches,hands,handCam,stamp,dirty,viewport=null\)/);
  assert.match(runtime, /w=vp\.width;h=vp\.height/);
  assert.match(runtime, /g\.putImageData\(image,vp\.x,vp\.y\)/);
});
