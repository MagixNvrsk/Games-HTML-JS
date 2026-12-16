const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");
const start = source.indexOf("function moduleEffectPoint(");
const end = source.indexOf("function emitModuleEffect(", start);
assert.ok(start >= 0 && end > start, "production module effect positioning exists");
const moduleEffectPoint = new Function(
  "cos", "sin", "return " + source.slice(start, end).trim().replace(/^function moduleEffectPoint/, "function moduleEffectPoint") + "; return moduleEffectPoint;"
)(Math.cos, Math.sin);

test("engine smoke is emitted behind the tank and follows its heading", () => {
  const tank = { x: 10, z: 20, body: 0, stats: { scale: 1 } };
  const p = moduleEffectPoint(tank, "engine");
  assert.ok(Math.abs(p.x - 10) < 1e-9);
  assert.ok(p.z > 21.9 && p.z < 22.2);
  tank.body = Math.PI / 2;
  const turned = moduleEffectPoint(tank, "engine");
  assert.ok(turned.x > 12.1 && turned.x < 12.2);
  assert.ok(Math.abs(turned.z - 20) < 1e-9);
});

test("track effects are positioned beside the hull and turret effects above it", () => {
  const tank = { x: 0, z: 0, body: 0, sideFx: -1, stats: { scale: 1.2 } };
  const track = moduleEffectPoint(tank, "track");
  const turret = moduleEffectPoint(tank, "turret");
  assert.ok(track.x < -1.5);
  assert.ok(track.y < 0.3);
  assert.ok(turret.y > 4.2);
});

test("module effect emitters are bounded and module timers are reset on respawn", () => {
  assert.match(source, /if\(particles\.length>=420\)return/);
  assert.match(source, /t\.engineDisabled>0&&t\.engineFx<=0/);
  assert.match(source, /t\.trackDisabled>0&&t\.trackFx<=0/);
  assert.match(source, /t\.turretDisabled>0&&t\.turretFx<=0/);
  assert.match(source, /t\.engineFx=t\.trackFx=t\.turretFx=0/);
  assert.match(source, /ammoDetonation\(t\)/);
});
