const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const game = fs.readFileSync(path.join(root, "js/game.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "css/game.css"), "utf8");
const standalone = fs.readFileSync(path.join(root, "standalone.html"), "utf8");

test("FPS optic can only be enabled in first-person mode", () => {
  assert.match(game, /function toggleOptic\(force\)/);
  assert.match(game, /if\(mode!==2\|\|cameraLookActive\|\|!me\?\.alive\)return/);
  assert.match(game, /mode===2&&player===primaryPlayerContext&&opticActive\\?\\.42:1/);
  assert.match(game, /if\(k==="KeyV"\)\{toggleOptic\(\);return\}/);
  assert.match(game, /mode=next;opticActive=false/);
  assert.match(html, /id="opticButton"/);
  assert.match(css, /\.cam\.optic\.active/);
});

test("optic overlay and magnification label are rendered in FPS", () => {
  assert.match(game, /if\(opticActive&&mode===2&&me\.alive&&!cameraLookActive\)/);
  assert.match(game, /ОПТИКА · 2\.4×/);
});

test("standalone build contains the same optic feature and UI", () => {
  assert.match(standalone, /id="opticButton"/);
  assert.match(standalone, /function toggleOptic\(force\)/);
  assert.match(standalone, /ОПТИКА · 2\.4×/);
});
