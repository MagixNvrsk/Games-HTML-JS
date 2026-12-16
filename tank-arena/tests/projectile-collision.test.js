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
test("unified 3D projectile ray collides with a destructible fence", () => {
  const o = makeFence();
  const hit = cast3D([o.solid], [o], [], 1.0);
  assert.equal(hit?.obj, o);
  assert.equal(hit?.breakable, true);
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
  const target = { x: 0, z: targetZ, body: 0, team: 1, alive: true, hp: 100, inv: 0 };
  const shots = [{
    x: 0, z: -5.12, y: 2.48, dx: 0, dz: -1, dy: 0,
    vel: 65, owner, damage: 36, travel: 0
  }];
  const step = new Function(
    "solids", "shotSolids", "brk", "tanks", "shots",
    "abs", "sqrt", "cos", "sin", "hypot", "HALF",
    "damageBrk", "hitTank", "burst", "state", "me", "soundFx",
    raySource + stepSource + "; return stepShots;"
  )(
    [], [], [], [target], shots,
    Math.abs, Math.sqrt, Math.cos, Math.sin, Math.hypot, 60,
    () => {},
    (victim, by, amount) => {
      if (!victim.alive || victim.inv > 0) return;
      victim.hp -= amount;
      by.damage += amount;
    },
    () => {}, "run", { x: 100, z: 100 }, () => {}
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


// Exercise the exact production 3D raycaster. The ray parameter is metres
// along the horizontal direction; dy is vertical metres per horizontal metre.
const raySource = source.slice(
  source.indexOf("function raycastShot("),
  source.indexOf("function stepShots(")
);
assert.ok(raySource.startsWith("function raycastShot("), "production raycastShot exists");
const raycast = new Function(
  "solids", "shotSolids", "brk", "tanks", "abs", "sqrt", "cos", "sin", "HALF",
  raySource + "; return raycastShot;"
);

function cast3D(solids, breakables, tanks, y = 1.5, dy = 0, limit = 30, shotOnly = []) {
  const ray = raycast(solids, shotOnly, breakables, tanks, Math.abs, Math.sqrt, Math.cos, Math.sin, 60);
  return ray({ x: 0, z: 0, y, dx: 0, dz: -1, dy, owner: { team: 0 } }, limit);
}
function makeSolid(kind, z, h, radius, box = false) {
  const object = { kind, x: 0, z, h, yMin: 0, rShot: radius, hp: 1, alive: true };
  const solid = box
    ? { x: 0, z, w: radius, d: radius, h, box: true, brk: object }
    : { x: 0, z, r: radius, h, box: false, brk: object };
  object.solid = solid;
  return { object, solid };
}

test("3D ray passes through tree canopy when it does not intersect the trunk", () => {
  const tree = { kind: "tree", x: 1.2, z: -8, h: 8, yMin: 0, hp: 1, trunkRadius: .32, trunkHeight: 6.08, rShot: 1.8, alive: true };
  tree.solid = { x: 1.2, z: -8, r: .32, h: 6.08, box: false, brk: tree };
  assert.equal(cast3D([tree.solid], [tree], [], 2.48, 0, 30), null);
  assert.equal(cast3D([], [tree], [], 2.48, 0, 30), null);
});

test("3D ray hits the trunk and blocks a shell before targets behind it", () => {
  const tree = { kind: "tree", x: 0, z: -8, h: 8, yMin: 0, hp: 1, trunkRadius: .32, trunkHeight: 6.08, rShot: 1.8, alive: true };
  tree.solid = { x: 0, z: -8, r: .32, h: 6.08, box: false, brk: tree };
  const hit = cast3D([tree.solid], [tree], [{ x: 0, z: -15, body: 0, team: 1, alive: true }], 2.48);
  assert.equal(hit?.obj, tree);
  assert.equal(hit?.breakable, true);
});
test("3D ray hits a barrel when the trajectory crosses its actual height", () => {
  const barrel = makeSolid("barrel", -8, 1.64, .72);
  const hit = cast3D([barrel.solid], [barrel.object], [], 1.5);
  assert.equal(hit?.obj, barrel.object);
  assert.ok(hit.q > 0 && hit.q < 20);
});
test("3D ray intersects tree canopy, not only its narrow trunk collider", () => {
  const tree = makeSolid("tree", -8, 7, .9);
  tree.solid.r = .28;
  const hit = cast3D([tree.solid], [tree.object], [], 2.48);
  assert.equal(hit?.obj, tree.object);
});
test("3D ray hits rocks and non-breakable building walls", () => {
  const rock = { x: 0, z: -8, r: 1.5, h: 2.4, box: false };
  const wall = { x: 0, z: -8, w: 1, d: .5, h: 8, box: true };
  assert.equal(cast3D([rock], [], [], 2.48)?.obj, rock);
  assert.equal(cast3D([wall], [], [], 2.48)?.obj, wall);
});
test("ray height matters: a level shell passes above a short crate, a descending shell hits it", () => {
  const crate = makeSolid("crate", -8, 1.85, 1.1, true);
  assert.equal(cast3D([crate.solid], [crate.object], [], 2.48, 0), null);
  assert.equal(cast3D([crate.solid], [crate.object], [], 2.48, -.15)?.obj, crate.object);
});
test("nearest obstacle blocks a tank behind it", () => {
  const crate = makeSolid("crate", -8, 1.85, 1.1, true);
  const tank = { x: 0, z: -15, body: 0, team: 1, alive: true };
  const hit = cast3D([crate.solid], [crate.object], [tank], 1.5);
  assert.equal(hit?.obj, crate.object);
  assert.equal(hit?.type, "object");
});
test("unobstructed 3D ray hits the oriented tank hitbox", () => {
  const tank = { x: 0, z: -15, body: 0, team: 1, alive: true };
  const hit = cast3D([], [], [tank], 2.48);
  assert.equal(hit?.obj, tank);
  assert.equal(hit?.type, "tank");
});


test("decorative trees remain shootable and decorative rocks block projectiles", () => {
  const tree = { kind: "tree", x: 0, z: -8, rShot: 1.1, h: 8, yMin: 0, hp: 2, alive: true };
  const rock = { x: 0, z: -8, r: 1.8, h: 2.8, box: false };
  assert.equal(cast3D([], [tree], [], 2.48)?.obj, tree);
  assert.equal(cast3D([], [], [], 2.48, 0, 30, [rock])?.obj, rock);
});


const stepSource = source.slice(
  source.indexOf("function stepShots("),
  source.indexOf("function stepPlayer(")
);
assert.ok(stepSource.startsWith("function stepShots("), "production stepShots exists");
function runProductionStepShot(object) {
  const shots = [{
    x: 0, z: 0, y: 1.5, dx: 0, dz: -1, dy: 0,
    vel: 43, owner: { team: 0 }, damage: 30, travel: 0
  }];
  let damageEvents = 0;
  const step = new Function(
    "solids", "shotSolids", "brk", "tanks", "shots",
    "abs", "sqrt", "cos", "sin", "hypot", "HALF",
    "damageBrk", "hitTank", "burst", "state", "me", "soundFx",
    raySource + stepSource + "; return stepShots;"
  )(
    object.solid ? [object.solid] : [], [], [object], [], shots,
    Math.abs, Math.sqrt, Math.cos, Math.sin, Math.hypot, 60,
    (hit) => { damageEvents++; hit.hp--; if (hit.hp <= 0) hit.alive = false; },
    () => {}, () => {}, "run", { x: 100, z: 100 }, () => {}
  );
  step(.2);
  return { damageEvents, alive: object.alive, remainingShots: shots.length };
}

test("production stepShots applies damage to a barrel on the actual projectile path", () => {
  const barrel = makeBarrel(0, -8);
  const result = runProductionStepShot(barrel);
  assert.deepEqual(result, { damageEvents: 1, alive: false, remainingShots: 0 });
});
test("production stepShots lets a shell pass through a tree canopy without damaging the tree", () => {
  const tree = { kind: "tree", x: 1.2, z: -8, h: 7, yMin: 0, trunkRadius: .28, trunkHeight: 5.32, rShot: 1.1, hp: 1, alive: true };
  tree.solid = { x: 1.2, z: -8, r: .28, h: 5.32, box: false, brk: tree };
  const result = runProductionStepShot(tree);
  assert.deepEqual(result, { damageEvents: 0, alive: true, remainingShots: 1 });
});
test("production stepShots stops a shell at the trunk and destroys the tree", () => {
  const tree = { kind: "tree", x: 0, z: -8, h: 7, yMin: 0, trunkRadius: .28, trunkHeight: 5.3, rShot: .9, hp: 1, alive: true };
  tree.solid = { x: 0, z: -8, r: .28, h: 5.3, box: false, brk: tree };
  const result = runProductionStepShot(tree);
  assert.deepEqual(result, { damageEvents: 1, alive: false, remainingShots: 0 });
});

test("production stepShots can damage a decorative tree with no movement collider", () => {
  const tree = { kind: "tree", x: 0, z: -8, h: 7, yMin: 0, rShot: .9, hp: 1, alive: true };
  const result = runProductionStepShot(tree);
  assert.deepEqual(result, { damageEvents: 1, alive: false, remainingShots: 0 });
});

test("visible projectile model is pitched along the calculated 3D trajectory", () => {
  const start = source.indexOf("function shotModel(");
  const end = source.indexOf("function renderWorld(", start);
  const modelSource = source.slice(start, end);
  assert.ok(modelSource.startsWith("function shotModel("), "production shotModel exists");
  const makeModel = new Function("cos", "sin", modelSource + "; return shotModel;")(Math.cos, Math.sin);
  const dy = -.2;
  const m = makeModel(0, 0, 0, 0, dy);
  const visualSlope = -m[9] / Math.hypot(m[8], m[10]);
  assert.ok(Math.abs(visualSlope - dy) < 1e-6);
});

test("tank projectile collision uses separate hull and turret height volumes", () => {
  const target={x:0,z:-15,body:0,team:1,alive:true};
  const hull=cast3D([],[],[target],1.2);
  const turret=cast3D([],[],[target],2.48);
  assert.equal(hull?.obj,target);
  assert.equal(turret?.obj,target);
  assert.ok(turret.q<hull.q,"the raised turret front is set back from the hull glacis");
});
