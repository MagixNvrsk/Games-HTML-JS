const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");
const start = source.indexOf("function ammoDetonation(");
const end = source.indexOf("function hitTank(", start);
assert.ok(start >= 0 && end > start, "production module effect emitters exist");
const limit = 72;
const particles = [];
const addParticle = (p, priority=0) => {
  p.priority=priority;
  if (particles.length >= limit) {
    let replace=particles.findIndex(q=>q.dust);
    if(replace<0&&priority>0)replace=particles.findIndex(q=>q.smoke&&(q.priority||0)<priority);
    if(replace<0&&priority>0)replace=particles.findIndex(q=>(q.priority||0)<priority);
    if(replace<0)return false;
    particles[replace]=p;return true;
  }
  particles.push(p);return true;
};
const burst = (x,y,z,scale,large) => {
  const count=large?22:9;
  for(let i=0;i<count;i++)addParticle({type:"burst",x,y,z,scale,large,smoke:i%3===0},large?2:1);
};
const api = new Function(
  "particles", "PARTICLE_LIMIT", "addParticle", "sin", "cos", "rand", "range", "pick", "TAU", "burst",
  source.slice(start, end) + "return { emitDamageEffects, ammoDetonation };"
)(particles, limit, addParticle, Math.sin, Math.cos, () => .25, (a, b) => (a + b) / 2, a => a[0], Math.PI * 2, burst);

function tank(overrides = {}) {
  return { alive: true, x: 10, z: 20, body: 0, gun: 0,
    engineDisabled: 0, trackDisabled: 0, turretDisabled: 0,
    damageFx: { engine: 0, track: 0, turret: 0 }, ...overrides };
}

test("engine smoke is emitted behind the tank and follows its heading", () => {
  particles.length = 0;
  api.emitDamageEffects(tank({ engineDisabled: 2 }), .7);
  assert.equal(particles.length, 1);
  assert.equal(particles[0].smoke, true);
  assert.ok(particles[0].z > 21.7);
  particles.length = 0;
  api.emitDamageEffects(tank({ body: Math.PI / 2, engineDisabled: 2 }), .7);
  assert.ok(particles[0].x < 8.3);
});

test("track and turret effects remain local to the damaged modules", () => {
  particles.length = 0;
  api.emitDamageEffects(tank({ trackDisabled: 2, turretDisabled: 2 }), .5);
  assert.equal(particles.length, 2);
  assert.ok(particles.some(p => p.y < .5 && !p.smoke));
  assert.ok(particles.some(p => p.y > 2.5 && !p.smoke));
});

test("ammunition detonation keeps a strong flash with a bounded fragment burst", () => {
  particles.length = 0;
  api.ammoDetonation(tank());
  assert.equal(particles.filter(p => p.type === "burst").length, 22);
  assert.equal(particles.filter(p => p.type !== "burst").length, 12);
  assert.ok(particles.filter(p => p.type !== "burst").every(p => p.priority === 2));
});

test("critical burst can replace low-priority particles without growing the array", () => {
  particles.length = limit;
  particles.fill({ priority: 0 });
  particles[0] = { dust: true, priority: 0 };
  api.ammoDetonation(tank());
  assert.equal(particles.length, limit);
  assert.equal(particles.filter(p => p.type === "burst" && p.priority === 2).length, 22);
  assert.equal(particles.filter(p => p.priority === 2 && p.type !== "burst").length, 12);
});

test("module effects and ammunition detonation respect the shared adaptive particle cap", () => {
  particles.length = limit;
  api.emitDamageEffects(tank({ engineDisabled: 2, trackDisabled: 2, turretDisabled: 2 }), 1);
  api.ammoDetonation(tank());
  assert.equal(particles.length, limit);
});

test("production simulation invokes module effects and respawn clears their timers", () => {
  assert.ok(source.includes("emitDamageEffects(t,dt);"));
  assert.ok(source.includes("t.damageFx={engine:0,track:0,turret:0};t.ammoDetonated=false"));
});
