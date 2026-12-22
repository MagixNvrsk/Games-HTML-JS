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

test("split-screen viewport geometry covers every pixel exactly once across odd and even sizes", () => {
  const match = runtime.match(/function splitScreenViewports\(width,height\)\{[\\s\\S]*?\n\}/);
  assert.ok(match, "splitScreenViewports must be present in runtime");
  const splitScreenViewports = new Function(match[0] + "; return splitScreenViewports;")();

  for (let width = 2; width <= 257; width++) {
    for (let height = 2; height <= 193; height++) {
      const [first, second] = splitScreenViewports(width, height);
      assert.ok(first.width > 0 && first.height > 0);
      assert.ok(second.width > 0 && second.height > 0);
      for (const viewport of [first, second]) {
        assert.ok(viewport.x >= 0 && viewport.y >= 0);
        assert.ok(viewport.x + viewport.width <= width);
        assert.ok(viewport.y + viewport.height <= height);
      }
      assert.equal(first.width * first.height + second.width * second.height, width * height);
      if (width >= height) {
        assert.equal(first.x, 0);
        assert.equal(second.x, first.width);
        assert.equal(first.y, 0);
        assert.equal(second.y, 0);
        assert.equal(first.height, height);
        assert.equal(second.height, height);
      } else {
        assert.equal(first.y, 0);
        assert.equal(second.y, first.height);
        assert.equal(first.x, 0);
        assert.equal(second.x, 0);
        assert.equal(first.width, width);
        assert.equal(second.width, width);
      }
    }
  }
});

test("split-screen viewports preserve exact adjacency at common device aspect ratios", () => {
  const match = runtime.match(/function splitScreenViewports\(width,height\)\{[\\s\\S]*?\n\}/);
  const splitScreenViewports = new Function(match[0] + "; return splitScreenViewports;")();
  const cases = [
    [1920, 1080], [1365, 768], [1280, 720], [1024, 768],
    [844, 390], [390, 844], [360, 800], [640, 360], [853, 481]
  ];
  for (const [width, height] of cases) {
    const [a, b] = splitScreenViewports(width, height);
    if (width >= height) {
      assert.equal(a.x + a.width, b.x);
      assert.equal(a.y, b.y);
      assert.equal(a.height, b.height);
    } else {
      assert.equal(a.y + a.height, b.y);
      assert.equal(a.x, b.x);
      assert.equal(a.width, b.width);
    }
  }
});

