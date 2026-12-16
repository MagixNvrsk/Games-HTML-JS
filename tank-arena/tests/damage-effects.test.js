const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");
const start = source.indexOf("const DAMAGE_FX_LIMIT=");
const end = source.indexOf("function hitTank(", start);
const limit = 72;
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

test("module effect emission respects the shared particle budget", () => {
  particles.length = limit;
  emitDamageEffects(tank({ engineDisabled: 2, trackDisabled: 2, turretDisabled: 2 }), 1);
  assert.equal(particles.length, limit);
});

test("all visual particle sources share a fixed cap and bounded cleanup", () => {
  assert.match(source, /const PARTICLE_LIMIT=72;/);
  assert.ok(source.includes("function addParticle(p,priority=0)"));
  assert.ok(source.includes("particles[replace]=p"));
  assert.ok(!source.includes("particles.splice(replace,1)"));
  assert.ok(source.includes("particles[i]=particles[particles.length-1];particles.pop()"));
});


test("particle rendering is batched into reusable smoke and spark buffers", () => {
  assert.match(source, /scene\.particleSmoke=\{data:new Float32Array\(particleCapacity\)/);
  assert.match(source, /scene\.particleSparks=\{data:new Float32Array\(particleCapacity\)/);
  assert.match(source, /gl\.bufferSubData\(gl\.ARRAY_BUFFER,0,m\.data\)/);
  assert.match(source, /smokeMesh\.count=smokeCount\/9;sparkMesh\.count=sparkCount\/9/);
  assert.match(source, /batches\.push\(batch\(smokeMesh,ID,2\)\)/);
  assert.match(source, /batches\.push\(batch\(sparkMesh,ID,3\)\)/);
  const renderStart = source.indexOf("function renderWorld(stamp)");
  const renderEnd = source.indexOf("/* Проекционные метки", renderStart);
  const render = source.slice(renderStart, renderEnd);
  assert.doesNotMatch(render, /batches\.push\(batch\(scene\.particle,/,
    "individual particles must not create individual draw calls");
});
