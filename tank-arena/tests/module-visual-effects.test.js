const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");
const start = source.indexOf("function ammoDetonation(");
const end = source.indexOf("const DAMAGE_FX_LIMIT=", start);
assert.ok(start >= 0 && end > start, "production ammunition detonation effect exists");
const particles = [];
const bursts = [];
const ammoDetonation = new Function(
  "particles", "sin", "cos", "rand", "range", "pick", "TAU", "burst",
  source.slice(start, end) + "return ammoDetonation;"
)(particles, Math.sin, Math.cos, () => .25, (a, b) => (a + b) / 2, a => a[0], Math.PI * 2,
  (...args) => bursts.push(args));

test("ammunition detonation creates a large explosion and secondary bright fragments", () => {
  particles.length = 0;
  bursts.length = 0;
  ammoDetonation({ x: 10, z: 20, gun: 0 });
  assert.equal(bursts.length, 1);
  assert.deepEqual(bursts[0], [10, 1.9, 20, 1.7, true]);
  assert.equal(particles.length, 18);
  assert.ok(particles.every(p => p.life >= .32 && p.life <= .68));
  assert.ok(particles.every(p => p.c === 0xffd34f));
});

test("secondary detonation fragments respect the damage particle budget", () => {
  particles.length = 240;
  ammoDetonation({ x: 0, z: 0, gun: Math.PI / 2 });
  assert.equal(particles.length, 240);
});

test("ammo module hit invokes the detonation effect before the tank is destroyed", () => {
  const hit = source.slice(source.indexOf("function hitTank("), source.indexOf("function getAimTarget("));
  assert.match(hit, /if\(result\.module==="ammo"\)[\s\S]*?ammoDetonation\(t\)/);
  assert.match(hit, /if\(t\.hp<=0\)\{[\s\S]*?t\.alive=false/);
});
