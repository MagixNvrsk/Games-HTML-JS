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
  assert.match(generator, /spawnProtected\(x,z,half,2\)/);
  assert.match(generator, /const nearBase=\(x,z\)=>[\s\S]*spawnProtected/);
});
