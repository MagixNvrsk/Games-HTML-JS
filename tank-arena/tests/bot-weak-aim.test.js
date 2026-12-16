const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");
const start = source.indexOf("function botWeakAimPoint(");
const end = source.indexOf("function stepBot(", start);
assert.ok(start >= 0 && end > start, "production weak-zone aiming helper exists");
const botWeakAimPoint = new Function(
  "cos", "sin", "abs",
  source.slice(start, end) + "return botWeakAimPoint;"
)(Math.cos, Math.sin, Math.abs);

test("bots behind a target select its rear weak zone", () => {
  const target = { x: 0, z: 0, body: 0 };
  const bot = { x: 0, z: 5, side: 1 };
  const point = botWeakAimPoint(bot, target);
  assert.ok(Math.abs(point.x) < 1e-9);
  assert.ok(point.z > 1.3 && point.z < 1.4);
});

test("bots beside a target select the same exposed side instead of its front plate", () => {
  const target = { x: 4, z: -2, body: 0 };
  const bot = { x: 0, z: -2, side: 1 };
  const point = botWeakAimPoint(bot, target);
  assert.ok(point.x < target.x - 1.1);
  assert.ok(point.z > target.z);
});

test("weak-zone aim point rotates with the target hull", () => {
  const target = { x: 3, z: 7, body: Math.PI / 2 };
  const bot = { x: 8, z: 7, side: -1 };
  const point = botWeakAimPoint(bot, target);
  assert.ok(point.x > target.x + 1.1);
  assert.ok(Math.abs(point.z - (target.z + .22)) < 1e-9);
});

test("bot gun tracks a visible weak zone and fires only when that aim line is clear", () => {
  const step = source.slice(source.indexOf("function stepBot("), source.indexOf("function simulate(", source.indexOf("function stepBot(")));
  assert.match(step, /const weakPoint=botWeakAimPoint\(t,other\)/);
  assert.match(step, /const aimClear=clearLine\(t,weakPoint,0,1\.9\)/);
  assert.match(step, /gunTargetAngle=aimClear\?bearing/);
  assert.match(step, /if\(aimClear&&d<57[\s\S]*?shoot\(t,other\)/);
});
