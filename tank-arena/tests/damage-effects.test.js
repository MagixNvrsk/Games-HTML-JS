const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");
const start = source.indexOf("const DAMAGE_FX_LIMIT=");
const end = source.indexOf("function hitTank(", start);
assert.ok(start >= 0 && end > start, "production damage effect emitter exists");
const particles = [];
const emitDamageEffects = new Function(
  "particles", "addParticle", "sin", "cos", "rand", "range", "pick", "TAU",
  source.slice(start, end) + "return emitDamageEffects;"
)(particles, p => { if (particles.length < 180) particles.push(p); }, Math.sin, Math.cos, () => .25, (a, b) => (a + b) / 2, a => a[0], Math.PI * 2);

function tank(overrides = {}) {
  return { alive: true, x: 10, z: 20, body: 0,
    engineDisabled: 0, trackDisabled: 0, turretDisabled: 0,
    damageFx: { engine: 0, track: 0, turret: 0 }, ...overrides };
}

test("engine damage emits smoke at the rear of the affected tank", () => {
  particles.length = 0;
  emitDamageEffects(tank({ engineDisabled: 2 }), .5);
  assert.equal(particles.length, 1);
  assert.equal(particles[0].smoke, true);
  assert.ok(particles[0].z > 20, "rear smoke is behind a tank facing -Z");
});

test("track damage emits short local sparks beside the tracks", () => {
  particles.length = 0;
  emitDamageEffects(tank({ trackDisabled: 2 }), .5);
  assert.equal(particles.length, 2);
  assert.ok(particles.every(p => !p.smoke && p.life < .4));
  assert.ok(particles.every(p => Math.abs(p.x - 10) > 1.8));
});

test("turret damage emits localized sparks near the turret", () => {
  particles.length = 0;
  emitDamageEffects(tank({ turretDisabled: 2 }), .5);
  assert.equal(particles.length, 1);
  assert.equal(particles[0].smoke, false);
  assert.ok(particles[0].y > 2.5);
});

test("effects stop when a module timer expires or the tank is destroyed", () => {
  particles.length = 0;
  emitDamageEffects(tank(), .5);
  emitDamageEffects(tank({ alive: false, engineDisabled: 2 }), .5);
  assert.equal(particles.length, 0);
});

test("module effect emission respects the shared particle safety limit", () => {
  particles.length = 180;
  emitDamageEffects(tank({ engineDisabled: 2, trackDisabled: 2, turretDisabled: 2 }), 1);
  assert.equal(particles.length, 180);
});

test("production simulation invokes module effects and respawn clears their timers", () => {
  assert.match(source, /emitDamageEffects\(t,dt\);/);
  assert.match(source, /t\.damageFx=\{engine:0,track:0,turret:0\};t\.ammoDetonated=false/);
});

test("all visual particle sources share one hard cap and use bounded cleanup", () => {
 assert.match(source,/const PARTICLE_LIMIT=180;/);assert.match(source,/function addParticle\(p,priority=0\)/);assert.match(source,/if\(particles\.length>=PARTICLE_LIMIT\)/);assert.match(source,/particles\[i\]=particles\[particles\.length-1\];particles\.pop\(\)/);assert.doesNotMatch(source,/const DAMAGE_FX_LIMIT=240/);
});
