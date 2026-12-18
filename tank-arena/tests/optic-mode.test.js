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
  assert.ok(game.includes("function toggleOptic(force,player=primaryPlayerContext)"));
  assert.ok(game.includes("if(mode!==2||!player?.tank?.alive||!player.camera||player.camera.independent)return"));
  assert.ok(game.includes("mode===2&&camState.opticActive?.42:1"));
  assert.ok(game.includes('if(k==="KeyV"){toggleOptic();return}'));
  assert.ok(game.includes("player.camera.opticActive=false"));
  assert.ok(html.includes('id="opticButton"'));
  assert.ok(css.includes(".cam.optic.active"));
});

test("optic overlay and magnification label are rendered in the selected player's FPS pass", () => {
  assert.ok(game.includes("if(camState.opticActive&&mode===2&&tank.alive&&!camState.independent)"));
  assert.ok(game.includes("ОПТИКА · 2.4×"));
});

test("standalone build contains the same optic feature and UI", () => {
  assert.ok(standalone.includes('id="opticButton"'));
  assert.ok(standalone.includes("function toggleOptic(force,player=primaryPlayerContext)"));
  assert.ok(standalone.includes("ОПТИКА · 2.4×"));
});
