const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");
const start = source.indexOf("const DAMAGE_FX_LIMIT=");
const end = source.indexOf("function hitTank(", start);
const match = source.match(/const PARTICLE_LIMIT=engine\\.software\\?(\\d+):(\\d+);/);
assert.ok(match, "adaptive particle budget is configured");
const limit = Number(match[2]);
assert.ok(start >= 0 && end > start, "production damage effect emitter exists");
const particles = [];
const emitDamageEffects = new Function(
  "particles", "PARTICLE_LIMIT", "addParticle", "sin", "cos", "rand", "range", "pick", "TAU",
  source.slice(start, end) + "return emitDamageEffects;"
)(particles, limit, (p, priority=0) => { if (particles.length < limit) { p.priority=priority; particles.push(p); return true; } return false; },
  Math.sin, Math.cos, () => .25, (a, b) => (a + b) / 2, a => a[0], Math.PI * 2);

function tank(overrides = {}) {
  return { alive: true, x: 10, z: 20, body: 0,
    engineDisabled: 0, trackDisabled: 0, turretDisabled: 0,
    damageFx: { engine: 0, track: 0, turret: 0 }, ...overrides };
}

test("engine damage emits smoke at the rear of the affected tank", () => {
  particles.length = 0;
  emitDamageEffects(tank({ engineDisabled: 2 }), .7);
  assert.equal(particles.length, 1);
  assert.equal(particles[0].smoke, true);
  assert.ok(particles[0].z > 20, "rear smoke is behind a tank facing -Z");
});

test("track damage emits short local sparks beside the tracks", () => {
  particles.length = 0;
  emitDamageEffects(tank({ trackDisabled: 2 }), .45);
  assert.equal(particles.length, 1);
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

test("module effects stop when a module timer expires or the tank is destroyed", () => {
  particles.length = 0;
  emitDamageEffects(tank(), .5);
  emitDamageEffects(tank({ alive: false, engineDisabled: 2 }), .5);
  assert.equal(particles.length, 0);
});

test("module emitters produce at most one particle per kind and simulation step", () => {
  particles.length = 0;
  emitDamageEffects(tank({ engineDisabled: 2, trackDisabled: 2, turretDisabled: 2 }), 3);
  assert.equal(particles.length, 3);
});

test("module effect emission respects the adaptive shared particle budget", () => {
  particles.length = limit;
  emitDamageEffects(tank({ engineDisabled: 2, trackDisabled: 2, turretDisabled: 2 }), 1);
  assert.equal(particles.length, limit);
});

test("all visual particle sources share an adaptive cap and bounded cleanup", () => {
  assert.match(source, /const PARTICLE_LIMIT=engine\\.software\\?34:88;/);
  assert.match(source, /function addParticle\\(p,priority=0\\)/);
  assert.match(source, /particles\\[replace\\]=p/);
  assert.doesNotMatch(source, /particles\\.splice\\(replace,1\\)/);
  assert.match(source, /particles\\[i\\]=particles\\[particles\\.length-1\\];particles\\.pop\\(\\)/);
});
