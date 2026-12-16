const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");

test("terrain height field is deterministic and bounded for configured features", () => {
  assert.match(source, /function configureTerrain\(seedValue,half\)/);
  assert.match(source, /function terrainHeightAt\(x,z\)/);
  assert.match(source, /function terrainSlopeAt\(x,z\)/);
  assert.match(source, /function terrainNormalAt\(x,z\)/);
  const heightStart = source.indexOf("function terrainHeightAt(x,z){");
  const heightEnd = source.indexOf("\nfunction terrainSlopeAt", heightStart);
  assert.ok(heightStart >= 0 && heightEnd > heightStart);
  const features = [{x:0,z:0,r:20,h:.7}];
  const heightAt = new Function("terrainFeatures", "sin", "cos", "lerp",
    source.slice(heightStart, heightEnd) + ";return terrainHeightAt;")(
      features, Math.sin, Math.cos, (a,b,t)=>a+(b-a)*t);
  const center = heightAt(0,0);
  assert.ok(center > heightAt(35,0), "hill center is higher than its surrounding plain");
  assert.equal(heightAt(7,-4), heightAt(7,-4), "same coordinates return identical height");
  for (const [x,z] of [[-60,-60],[-20,15],[0,0],[34,-42],[60,60]]) {
    assert.ok(Number.isFinite(heightAt(x,z)));
    assert.ok(Math.abs(heightAt(x,z)) < 1.5, "terrain relief stays within the intended low-hill range");
  }
});

test("ground mesh, roads and terrain patches conform to the shared height field", () => {
  assert.match(source, /row\.push\(\[x,terrainHeightAt\(x,z\),z\]\)/);
  assert.match(source, /terrainNormalAt\(/);
  assert.match(source, /terrainHeightAt\(Number\(v\[0\]\),Number\(v\[1\]\)\)\+\.012/);
  assert.match(source, /y=terrainHeightAt\(x,z\)\+\.014\+ri\*\.004/);
  assert.match(source, /configureTerrain\(level\.seed\?\?randomSeed,HALF\)/);
});

test("terrain affects navigation, line of sight, tank motion and rendering", () => {
  assert.match(source, /if\(terrainSlopeAt\(x,z\)>\.24\)return true/);
  assert.match(source, /!terrainBlocksLine\(a,b,h\)&&rayObstacles/);
  assert.match(source, /const grade=\(terrainHeightAt\(t\.x\+sin\(t\.body\),t\.z-cos\(t\.body\)\)-terrainHeightAt\(t\.x,t\.z\)\)/);
  assert.match(source, /model\(t\.x,terrainHeightAt\(t\.x,t\.z\),t\.z,t\.body/);
  assert.match(source, /terrainHeightAt\(me\.x,me\.z\)\+3\.18/);
});

test("projectiles collide with the sampled terrain surface rather than a flat y=0 plane", () => {
  assert.match(source, /const samples=Math\.max\(1,Math\.ceil\(limit\/\.7\)\)/);
  assert.match(source, /y-terrainHeightAt\(x,z\)-\.045/);
  assert.match(source, /type:"ground"/);
});
