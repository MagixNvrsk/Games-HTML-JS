const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");
const helperStart = source.indexOf("function spawnPositions(");
const helperEnd = source.indexOf("function respawnTank(", helperStart);
const generatorStart = source.indexOf("function generateRandomArena(");
const generatorEnd = source.indexOf("function rebuildGeneratedMap(", generatorStart);
assert.ok(helperStart >= 0 && helperEnd > helperStart, "production spawn helpers exist");
assert.ok(generatorStart >= 0 && generatorEnd > generatorStart, "production map generator exists");

let randomState = 0x6d2b79f5;
const seededMath = Object.create(Math);
seededMath.random = () => {
  randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
  return randomState / 4294967296;
};
const generate = new Function(
  "Math", "TAU", "clamp",
  source.slice(helperStart, helperEnd) +
  source.slice(generatorStart, generatorEnd) +
  "return generateRandomArena;"
)(seededMath, Math.PI * 2, (v, lo, hi) => Math.max(lo, Math.min(hi, v)));

const themeByType = {
  village: 0, mixed: 3, forest: 4, city: 5, industrial: 6, desert: 2, snow: 1
};
const sizes = [60, 80, 100, 140];

function obstacleList(level) {
  return [
    ...level.buildings.map(o => [o[0], o[1], Math.max(o[2], o[3]) * .42 + 1.5]),
    ...level.trees.map(o => [o[0], o[1], 5.2]),
    ...level.rocks.map(o => [o[0], o[1], o[2] + 1]),
    ...level.crates.map(o => [o[0], o[1], 2.2]),
    ...level.barrels.map(o => [o[0], o[1], 1.9]),
    ...level.sandbags.map(o => [o[0], o[1], 2.7]),
    ...level.containers.map(o => [o[0], o[1], 6.5]),
    ...level.wrecks.map(o => [o[0], o[1], 4.3]),
    ...level.bunkers.map(o => [o[0], o[1], 5.5]),
    ...level.barriers.map(o => [o[0], o[1], 4])
  ];
}

test("140 generated maps cover all seven biomes and keep matching theme profiles", () => {
  const seen = new Set();
  for (let i = 0; i < 140; i++) {
    const half = sizes[i % sizes.length];
    const level = generate(half);
    const { mapType, density, roadCount } = level.generation;
    seen.add(mapType);
    assert.equal(level.themeIndex, themeByType[mapType], `wrong biome theme for ${mapType}`);
    assert.ok([.78, 1, 1.18].includes(density), `unexpected density ${density}`);
    assert.ok(roadCount >= 1 && roadCount <= 3);
    assert.ok(level.roads.length === roadCount * 2);
    const physicalCount = ["buildings", "trees", "rocks", "crates", "barrels", "sandbags", "containers", "wrecks", "bunkers", "barriers"]
      .reduce((sum, key) => sum + level[key].length, 0);
    assert.ok(physicalCount >= 15, `too few map objects on seed ${level.seed}: ${physicalCount}`);
    assert.ok(physicalCount < 700, `unbounded object count on seed ${level.seed}: ${physicalCount}`);
    for (const road of level.roads) {
      assert.ok(road.points.length >= 2);
      for (const [x, z] of road.points) {
        assert.ok(Math.abs(x) <= half && Math.abs(z) <= half, `road leaves map bounds on seed ${level.seed}`);
      }
    }
    const blockers = obstacleList(level);
    let openCells = 0;
    for (let row = 0; row < 9; row++) for (let col = 0; col < 9; col++) {
      const x = -.72 * half + col * (.18 * half);
      const z = -.72 * half + row * (.18 * half);
      if (!blockers.some(([ox, oz, radius]) => Math.hypot(x - ox, z - oz) < radius)) openCells++;
    }
    assert.ok(openCells >= 8, `map too crowded; only ${openCells}/81 sampled open cells on seed ${level.seed}`);
  }
  assert.deepEqual([...seen].sort(), Object.keys(themeByType).sort());
});

test("each generated map keeps six respawn choices per team within map bounds", () => {
  for (const half of sizes) {
    const level = generate(half);
    for (let team = 0; team < 2; team++) {
      const positions = level.towers.length >= 0
        ? new Function(source.slice(helperStart, helperEnd) + "return spawnPositions;")()(half, team)
        : [];
      assert.equal(positions.length, 6);
      for (const [x, z] of positions) {
        assert.ok(Math.abs(x) < half && Math.abs(z) < half);
      }
    }
  }
});
