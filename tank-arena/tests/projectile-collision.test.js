const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");

function extract(start, end) {
  const a = source.indexOf(start);
  const b = source.indexOf(end, a);
  assert.notEqual(a, -1, "function start exists: " + start);
  assert.notEqual(b, -1, "function end exists: " + end);
  return source.slice(a, b);
}

// Compile the exact production functions, rather than a copied test implementation.
const collision = new Function(
  "brk", "solids", "abs", "sqrt",
  extract("function brkRay(", "function shards(") +
  extract("function rayObstacles(", "function clearLine(") +
  extract("function shotSpawnDistance(", "function shoot(") +
  "return { brkRay, rayObstacles, shotSpawnDistance };"
);

function makeCrate(x = 0, z = -4) {
  const o = { kind: "crate", x, z, h: 1.85, yMin: 0, hp: 1, rShot: 1.69, alive: true };
  o.solid = { x, z, w: 0.925, d: 0.925, h: 1.85, box: true, brk: o };
  return o;
}
function makeBarrel(x = 0, z = -4) {
  const o = { kind: "barrel", x, z, h: 1.64, yMin: 0, hp: 1, rShot: 0.68, alive: true };
  o.solid = { x, z, r: 0.68, h: 1.64, box: false, brk: o };
  return o;
}
function makeFence(x = 0, z = -4) {
  const o = { kind: "fence", x, z, h: 1.42, yMin: 0, hp: 2, rShot: 2.2, alive: true };
  o.solid = { x, z, w: 0.22, d: 2.2, h: 1.42, box: true, brk: o };
  return o;
}
function api(objects = []) {
  return collision(objects, objects.map(o => o.solid).filter(Boolean), Math.abs, Math.sqrt);
}

test("shell intersects and can damage a crate", () => {
  const o = makeCrate();
  const hit = api([o]).brkRay(0, 0, 0, -1, 8, 2.48, 0);
  assert.equal(hit?.o, o);
  assert.ok(hit.q > 0 && hit.q < 8);
});
test("shell intersects a barrel; one hit is the configured destruction threshold", () => {
  const o = makeBarrel();
  const hit = api([o]).brkRay(0, 0, 0, -1, 8, 2.48, 0);
  assert.equal(hit?.o, o);
  assert.equal(o.hp, 1);
});
test("fence is transparent to shells", () => {
  const o = makeFence();
  assert.equal(api([o]).brkRay(0, 0, 0, -1, 8, 2.48, 0), null);
  assert.equal(api([o]).rayObstacles(0, 0, 0, -1, 8, 0, 2.36), 8);
});
test("non-breakable wall still blocks shells", () => {
  const wall = { x: 0, z: -4, w: 1, d: 0.5, h: 8, box: true };
  const c = collision([], [wall], Math.abs, Math.sqrt);
  assert.ok(c.rayObstacles(0, 0, 0, -1, 8, 0, 2.36) < 8);
});
test("shot is spawned just before an obstruction instead of being cancelled", () => {
  const c = api();
  const muzzle = 5.12, obstruction = 3.4;
  const spawn = c.shotSpawnDistance(muzzle, obstruction);
  assert.ok(spawn < obstruction);
  assert.ok(Math.abs((obstruction - spawn) - 0.22) < 1e-9);
});
test("clear muzzle keeps the normal muzzle spawn position", () => {
  assert.equal(api().shotSpawnDistance(5.12, null), 5.12);
});
test("shot spawned before a crate hits it on the next movement step", () => {
  const o = makeCrate(0, -3.4);
  const c = api([o]);
  const firstHit = c.brkRay(0, 0, 0, -1, 8, 2.48, 0);
  assert.equal(firstHit?.o, o);
  const spawn = c.shotSpawnDistance(5.12, firstHit.q);
  assert.ok(spawn < firstHit.q);
  const hit = c.brkRay(0, -spawn, 0, -1, 1, 2.48, 0);
  assert.equal(hit?.o, o);
  assert.ok(hit.q > 0 && hit.q <= 1);
});


function simulateTankShot(targetZ) {
  const owner = { x: 0, z: 0, team: 0, damage: 0, kills: 0 };
  const target = { x: 0, z: targetZ, team: 1, alive: true, hp: 100, inv: 0 };
  const shots = [{
    x: 0, z: -5.12, y: 2.48, dx: 0, dz: -1, dy: 0,
    vel: 65, owner, damage: 36, travel: 0
  }];
  const step = new Function(
    "shots", "tanks", "rayObstacles", "brkRay", "burst", "hitTank",
    "state", "me", "soundFx", "abs", "sqrt", "hypot",
    extract("function stepShots(", "function stepPlayer(") +
    "; return stepShots;"
  )(
    shots, [target],
    (x, z, dx, dz, limit) => limit,
    () => null,
    () => {},
    (victim, by, amount) => {
      if (!victim.alive || victim.inv > 0) return;
      victim.hp -= amount;
      by.damage += amount;
    },
    "run", { x: 100, z: 100 }, () => {},
    Math.abs, Math.sqrt, Math.hypot
  );
  for (let i = 0; i < 90 && shots.length; i++) step(1 / 60);
  return { target, owner, shots };
}

test("shell hits a tank even when muzzle spawn is already inside its near-side hitbox", () => {
  const result = simulateTankShot(-4.4);
  assert.equal(result.target.hp, 64);
  assert.equal(result.shots.length, 0);
});

test("shell damages an enemy tank at ordinary combat distance", () => {
  const result = simulateTankShot(-20);
  assert.equal(result.target.hp, 64);
  assert.equal(result.owner.damage, 36);
  assert.equal(result.shots.length, 0);
});
