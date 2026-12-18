import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerrainSurface } from '../src/world/terrain-surface.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const riverZ = x => -116 + Math.sin(x * .025) * 8;
const rawHeight = (x, z) => 5 + Math.sin(x * .03) * 2 + Math.cos(z * .02);
const nearestRoad = (x, z, roads) => {
  let d = 1e9, y = 0, w = 4;
  for (const r of roads) {
    const dx = r.b.x - r.a.x, dz = r.b.z - r.a.z;
    const t = clamp(((x - r.a.x) * dx + (z - r.a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    const dd = Math.hypot(x - r.a.x - dx * t, z - r.a.z - dz * t);
    if (dd < d) { d = dd; y = mix(r.a.y, r.b.y, t); w = r.w; }
  }
  return { d, y, w };
};

function makeState(overrides = {}) {
  return {
    biome: 0,
    roads: [],
    pads: [],
    lake: null,
    riverWater: -3,
    ...overrides
  };
}
function makeSampler(state) {
  return createTerrainSurface({
    getBiome: () => state.biome,
    getRoads: () => state.roads,
    getPads: () => state.pads,
    getLake: () => state.lake,
    getRiverWater: () => state.riverWater,
    rawHeight, nearestRoad, riverZ
  });
}

// Independent copy of the pre-extraction functions, used as the oracle.
function legacyHeight(x, z, state) {
  let h = rawHeight(x, z);
  const rd = nearestRoad(x, z, state.roads);
  if (rd.d < rd.w / 2 + 6) h = mix(h, rd.y, 1 - smooth(rd.w / 2, rd.w / 2 + 6, rd.d));
  for (const p of state.pads) {
    const dx = x - p.x, dz = z - p.z, r = p.radius + 8;
    if (dx > r || dx < -r || dz > r || dz < -r) continue;
    const d = Math.hypot(dx, dz);
    if (d < r) h = mix(h, p.y, 1 - smooth(p.radius, r, d));
  }
  const rv = Math.abs(z - riverZ(x));
  if (Math.abs(x) < 177 && rv < 13) h = mix(h, state.riverWater - 1.4, 1 - smooth(3.8, 13, rv));
  if (state.lake) {
    const d = Math.hypot(x - state.lake.x, (z - state.lake.z) * 1.15);
    if (d < 15.5) h = mix(h, state.lake.y - 2.5, 1 - smooth(10, 15.5, d));
  }
  return h;
}
function legacyWaterD(x, z, state) {
  let d = Math.abs(x) < 180 ? Math.abs(z - riverZ(x)) - 4.5 : 99;
  if (state.lake) d = Math.min(d, Math.hypot(x - state.lake.x, (z - state.lake.z) * 1.15) - 11.5);
  return d;
}
function legacyWaterLevel(x, z, state) {
  if (state.biome === 4) return -1e9;
  if (Math.abs(x) < 178 && Math.abs(z - riverZ(x)) < 7) return state.riverWater;
  if (state.lake && Math.hypot(x - state.lake.x, (z - state.lake.z) * 1.15) < 13) return state.lake.y - .5;
  return -1e9;
}

test('height, water distance and water level match legacy formulas', () => {
  const state = makeState({
    roads: [
      { a: { x: 0, z: 0, y: 3 }, b: { x: 0, z: 80, y: 7 }, w: 5.7 },
      { a: { x: -40, z: 30, y: 5 }, b: { x: 40, z: 30, y: 4 }, w: 3.4 }
    ],
    pads: [
      { x: 8, z: 12, radius: 9, y: 4.5 },
      { x: -32, z: -40, radius: 13, y: 8 }
    ],
    lake: { x: 86, z: 106, y: 2.2 },
    riverWater: -4.25
  });
  const sampler = makeSampler(state);
  const samples = [
    [0, 0], [1, riverZ(1)], [8, 12], [-32, -40], [86, 106],
    [90, 110], [177, -116], [178, -116], [181, 50], [-70, -116]
  ];
  for (const [x, z] of samples) {
    assert.equal(sampler.height(x, z), legacyHeight(x, z, state));
    assert.equal(sampler.waterD(x, z), legacyWaterD(x, z, state));
    assert.equal(sampler.waterLevel(x, z), legacyWaterLevel(x, z, state));
  }
});

test('surface sampler follows rebuilt roads, pads, lake, river and biome', () => {
  const state = makeState();
  const sampler = makeSampler(state);
  const point = [0, riverZ(0)];
  const initialHeight = sampler.height(...point);
  state.roads = [{ a: { x: -5, z: point[1], y: 2 }, b: { x: 5, z: point[1], y: 2 }, w: 5.7 }];
  state.pads = [{ x: 0, z: point[1], radius: 4, y: 9 }];
  state.lake = { x: 0, z: point[1], y: 6 };
  state.riverWater = -2;
  assert.notEqual(sampler.height(...point), initialHeight);
  state.biome = 4;
  assert.equal(sampler.waterLevel(...point), -1e9);
  assert.equal(sampler.waterD(...point), legacyWaterD(...point, state));
});
