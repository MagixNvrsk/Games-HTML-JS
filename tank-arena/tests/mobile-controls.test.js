const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const game = fs.readFileSync(path.join(root, "js/game.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "css/game.css"), "utf8");

test("mobile controls expose a dedicated right-side turret touch zone", () => {
  assert.match(html, /id="aimPad"[^>]*aria-label="Свайп для поворота башни"/);
  assert.match(html, /Левый стик — движение · Правая зона \/ огонь со свайпом — башня/);
  assert.match(html, /id="joystick"/);
  assert.match(html, /id="fireButton"/);
  assert.match(css, /#aimPad\{[^}]*right:0;[^}]*width:54%/);
  assert.match(css, /#fireButton\{z-index:2\}/);
});

test("turret touch zone captures one pointer and routes drag deltas through shared aim sensitivity", () => {
  const start = game.indexOf('let aimTouch=null;');
  const end = game.indexOf('function setStick(e){', start);
  assert.ok(start >= 0 && end > start);
  const handlers = game.slice(start, end);
  assert.match(handlers, /pointerdown/);
  assert.match(handlers, /setPointerCapture\(e\.pointerId\)/);
  assert.match(handlers, /pointermove/);
  assert.match(handlers, /turnLook\(dx,dy,1\.68\)/);
  assert.match(handlers, /pointerup/);
  assert.match(handlers, /pointercancel/);
  assert.match(handlers, /e\.stopPropagation\(\)/);
});

test("touch turret aim remains independent from the left movement joystick and keeps fire-button drag aim", () => {
  const start = game.indexOf('let aimTouch=null;');
  const end = game.indexOf('function setStick(e){', start);
  const handlers = game.slice(start, end);
  assert.doesNotMatch(handlers, /joystick\.(x|y)\s*=/);
  assert.match(game, /\$\("fireButton"\)\.addEventListener\("pointermove"/);
  assert.match(game, /turnLook\(e\.clientX-fireLast\.x,e\.clientY-fireLast\.y,1\.4\)/);
});
