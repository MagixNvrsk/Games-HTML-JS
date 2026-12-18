const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const game = fs.readFileSync(path.join(root, "js/game.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "css/game.css"), "utf8");
const standalone = fs.readFileSync(path.join(root, "standalone.html"), "utf8");

test("FPS optic can only be enabled for a living player outside independent camera look", () => {
  assert.match(game, /function toggleOptic\\(force,player=primaryPlayerContext\\)/);
  assert.match(game, /if\\(mode!==2\\|\\|!player\\?\\.tank\\?\\.alive\\|\\|!player\\.camera\\|\\|player\\.camera\\.independent\\)return/);
  assert.match(game, /mode===2&&camState\\.opticActive\\?\\.42:1/);
  assert.match(game, /if\\(k==="KeyV"\\)\\{toggleOptic\\(\\);return\\}/);
  assert.match(game, /mode=next;look=0;[\\s\\S]*?player\\.camera\\.opticActive=false/);
  assert.match(html, /id="opticButton"/);
  assert.match(css, /\\.cam\\.optic\\.active/);
});

test("optic overlay and magnification label are rendered in the selected player's FPS pass", () => {
  assert.match(game, /if\\(camState\\.opticActive&&mode===2&&tank\\.alive&&!camState\\.independent\\)/);
  assert.match(game, /ОПТИКА · 2\\.4×/);
});

test("standalone build contains the same optic feature and UI", () => {
  assert.match(standalone, /id="opticButton"/);
  assert.match(standalone, /function toggleOptic\\(force,player=primaryPlayerContext\\)/);
  assert.match(standalone, /ОПТИКА · 2\\.4×/);
});
