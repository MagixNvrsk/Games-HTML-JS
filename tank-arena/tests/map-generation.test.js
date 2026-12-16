const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");
const start = source.indexOf("function spawnPositions(");
const end = source.indexOf("function respawnTank(", start);
assert.ok(start >= 0 && end > start, "production spawn helpers exist");
const helpers = new Function(source.slice(start, end) + "return { spawnPositions, spawnProtected };")();

test("every configured respawn point is protected on all supported map sizes", () => {
  for (const half of [60, 80, 100, 140]) {
    for (let team = 0; team < 2; team++) {
      for (const [x, z] of helpers.spawnPositions(half, team)) {
        assert.equal(helpers.spawnProtected(x, z, half), true, `half=${half}, team=${team}, point=${x},${z}`);
      }
    }
  }
});

test("respawn protection has a predictable clearance radius", () => {
  for (const half of [60, 80, 100, 140]) {
    const [x, z] = helpers.spawnPositions(half, 0)[0];
    const radius = Math.max(7.5, half * 0.085);
    assert.equal(helpers.spawnProtected(x + radius - 0.1, z, half), true);
    assert.equal(helpers.spawnProtected(x + radius + 0.1, z, half), false);
    assert.equal(helpers.spawnProtected(x + radius + 1.1, z, half, 1), false);
  }
});

test("respawn and procedural placement share the same spawn coordinate source", () => {
  const respawn = source.slice(source.indexOf("function respawnTank("), source.indexOf("function burst(", source.indexOf("function respawnTank(")));
  const generator = source.slice(source.indexOf("function generateRandomArena("), source.indexOf("function rebuildGeneratedMap("));
  assert.match(respawn, /let positions=spawnPositions\(HALF,t\.team\)/);
  assert.match(generator, /spawnProtected\(x,z,half,2\+pad\)/);
  assert.match(generator, /const nearBase=\(x,z,pad=0\)=>[\s\S]*spawnProtected/);
});


test("generated maps keep physical cover outside every respawn clearance zone", () => {
  const generatorStart = source.indexOf("function generateRandomArena(");
  const generatorEnd = source.indexOf("function rebuildGeneratedMap(", generatorStart);
  assert.ok(generatorStart >= 0 && generatorEnd > generatorStart, "production map generator exists");
  const generatorSource = source.slice(generatorStart, generatorEnd);
  let randomState = 0x12345678;
  const seededMath = Object.create(Math);
  seededMath.random = () => {
    randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
    return randomState / 4294967296;
  };
  const generate = new Function(
    "Math", "THEMES", "TAU", "clamp",
    source.slice(start, end) + generatorSource + "return generateRandomArena;"
  )(seededMath, [{}, {}, {}, {}], Math.PI * 2, (v, lo, hi) => Math.max(lo, Math.min(hi, v)));

  for (const half of [60, 80, 100, 140]) {
    const spawns = [0, 1].flatMap(team => helpers.spawnPositions(half, team));
    const clearance = Math.max(7.5, half * 0.085) + 2;
    for (let i = 0; i < 40; i++) {
      const level = generate(half);
      const groups = [
        ["buildings", level.buildings.map(o => [o[0], o[1], Math.max(o[2], o[3]) * 0.42])],
        ["trees", level.trees.map(o => [o[0], o[1], 5.1])],
        ["rocks", level.rocks.map(o => [o[0], o[1], o[2]])],
        ["crates", level.crates.map(o => [o[0], o[1], 1.8])],
        ["barrels", level.barrels.map(o => [o[0], o[1], 1.5])],
        ["sandbags", level.sandbags.map(o => [o[0], o[1], 2.25])],
        ["containers", level.containers.map(o => [o[0], o[1], 6])],
        ["wrecks", level.wrecks.map(o => [o[0], o[1], 3.8])],
        ["bunkers", level.bunkers.map(o => [o[0], o[1], 5])],
        ["barriers", level.barriers.map(o => [o[0], o[1], 3.5])]
      ];
      for (const [kind, objects] of groups) {
        for (const [x, z, radius] of objects) {
          for (const [sx, sz] of spawns) {
            assert.ok(
              Math.hypot(x - sx, z - sz) >= clearance + radius,
              `${kind} overlaps respawn zone on HALF=${half}, seed=${level.seed}`
            );
          }
        }
      }
    }
  }
});


test("every generated arena keeps a connected horizontal and vertical road pair", () => {
  const generatorStart = source.indexOf("function generateRandomArena(");
  const generatorEnd = source.indexOf("function rebuildGeneratedMap(", generatorStart);
  const generatorSource = source.slice(generatorStart, generatorEnd);
  let randomState = 0x76543210;
  const seededMath = Object.create(Math);
  seededMath.random = () => {
    randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
    return randomState / 4294967296;
  };
  const generate = new Function(
    "Math", "THEMES", "TAU", "clamp",
    source.slice(start, end) + generatorSource + "return generateRandomArena;"
  )(seededMath, [{}, {}, {}, {}], Math.PI * 2, (v, lo, hi) => Math.max(lo, Math.min(hi, v)));

  for (const half of [60, 80, 100, 140]) {
    for (let i = 0; i < 30; i++) {
      const level = generate(half);
      const expected = level.generation.roadCount;
      const horizontal = level.roads.filter(r => r.orientation === "horizontal");
      const vertical = level.roads.filter(r => r.orientation === "vertical");
      assert.equal(horizontal.length, expected, `horizontal roads missing on seed=${level.seed}`);
      assert.equal(vertical.length, expected, `vertical roads missing on seed=${level.seed}`);
      for (const road of level.roads) {
        assert.ok(road.points.length >= 2);
        const first = road.points[0], last = road.points[road.points.length - 1];
        const spanX = Math.abs(last[0] - first[0]), spanZ = Math.abs(last[1] - first[1]);
        assert.ok(Math.max(spanX, spanZ) >= half * 1.8, `road does not reach opposite map edges: seed=${level.seed}`);
      }
    }
  }
});
