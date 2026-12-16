const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");
const start = source.indexOf("function ammoDetonation(");
const end = source.indexOf("function hitTank(", start);
assert.ok(start >= 0 && end > start, "production module effect emitters exist");
const particles = [];
const api = new Function(
  "particles", "sin", "cos", "rand", "range", "pick", "TAU", "burst",
  source.slice(start, end) + "return { emitDamageEffects, ammoDetonation };"
)(particles, Math.sin, Math.cos, () => .25, (a, b) => (a + b) / 2, a => a[0], Math.PI * 2,
  (x, y, z, scale, large) => particles.push({ type: "burst", x, y, z, scale, large }));

function tank(overrides = {}) {
  return { alive: true, x: 10, z: 20, body: 0, gun: 0,
    engineDisabled: 0, trackDisabled: 0, turretDisabled: 0,
    damageFx: { engine: 0, track: 0, turret: 0 }, ...overrides };
}

test("engine smoke is emitted behind the tank and follows its heading", () => {
  particles.length = 0;
  api.emitDamageEffects(tank({ engineDisabled: 2 }), .5);
  assert.equal(particles.length, 1);
  assert.equal(particles[0].smoke, true);
  assert.ok(particles[0].z > 21.7);
  particles.length = 0;
  api.emitDamageEffects(tank({ body: Math.PI / 2, engineDisabled: 2 }), .5);
  assert.ok(particles[0].x < 8.3);
});

test("track sparks are emitted beside the hull", () => {
  particles.length = 0;
  api.emitDamageEffects(tank({ trackDisabled: 2 }), .5);
  assert.equal(particles.length, 2);
  assert.ok(particles.every(p => Math.abs(p.x - 10) > 1.8));
  assert.ok(particles.every(p => p.y < .5 && !p.smoke));
});

test("turret sparks are emitted around the turret height", () => {
  particles.length = 0;
  api.emitDamageEffects(tank({ turretDisabled: 2 }), .5);
  assert.equal(particles.length, 1);
  assert.ok(particles[0].y > 2.5);
  assert.equal(particles[0].smoke, false);
});

test("ammunition detonation creates a distinct burst and secondary sparks", () => {
  particles.length = 0;
  api.ammoDetonation(tank());
  assert.equal(particles.filter(p => p.type === "burst").length, 1);
  assert.equal(particles.filter(p => p.type !== "burst").length, 18);
  assert.ok(particles.filter(p => p.type !== "burst").every(p => !p.smoke));
});

test("module effects and ammunition detonation respect the shared particle cap", () => {
  particles.length = 240;
  api.emitDamageEffects(tank({ engineDisabled: 2, trackDisabled: 2, turretDisabled: 2 }), 1);
  api.ammoDetonation(tank());
  assert.equal(particles.length, 240);
});

test("production simulation invokes module effects and respawn clears their timers", () => {
  assert.match(source, /emitDamageEffects\(t,dt\);/);
  assert.match(source, /t\.damageFx=\{engine:0,track:0,turret:0\};t\.ammoDetonated=false/);
});
