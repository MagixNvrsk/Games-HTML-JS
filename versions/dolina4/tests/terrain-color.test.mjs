import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerrainColor } from '../src/world/terrain-color.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const noise = (x, z) => {
  const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return n - Math.floor(n);
};
const fbm = (x, z) => (noise(x, z) + noise(x * 2 + 17, z * 2 - 9) * .5) / 1.5;
const hash = (x, z, s = 0) => {
  let n = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(s, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const hex = h => ({ r: ((h >> 16) & 255) / 255, g: ((h >> 8) & 255) / 255, b: (h & 255) / 255 });
const lin = h => hex(h);
class Color {
  copy(c) { this.r = c.r; this.g = c.g; this.b = c.b; return this; }
  lerp(c, t) { this.r += (c.r - this.r) * t; this.g += (c.g - this.g) * t; this.b += (c.b - this.b) * t; return this; }
  multiplyScalar(s) { this.r *= s; this.g *= s; this.b *= s; return this; }
}
const biomes = [
  { ground: 0x63b944, accent: 0xa9d648, soil: 0x9a7440, rock: 0x8fa58a },
  { ground: 0x378f48, accent: 0x62b458, soil: 0x6a4f34, rock: 0x6f9080 },
  { ground: 0x74b060, accent: 0xcfcf74, soil: 0x857a60, rock: 0x7f93a6 },
  { ground: 0xeeae48, accent: 0xfad676, soil: 0xd6984c, rock: 0xcf8a50 },
  { ground: 0xe4f1f6, accent: 0xffffff, soil: 0xa8c6d8, rock: 0x7fb0cc },
  { ground: 0x70bd44, accent: 0xc6d854, soil: 0xa07a44, rock: 0x93aa8c }
];
const roadColors = [0xd6b676, 0xb4966a, 0xbdb49c, 0xf4d490, 0xc2d4dc, 0xd8bc80];
const road = { a: { x: -20, z: 0 }, b: { x: 20, z: 0 }, w: 5.7 };
function nearestRoad(x, z, roads) {
  let d = 1e9, w = 4;
  for (const r of roads) {
    const dx = r.b.x - r.a.x, dz = r.b.z - r.a.z;
    const t = clamp(((x - r.a.x) * dx + (z - r.a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    const dd = Math.hypot(x - r.a.x - dx * t, z - r.a.z - dz * t);
    if (dd < d) { d = dd; w = r.w; }
  }
  return { d, w };
}
function makeState(overrides = {}) {
  return { biome: 0, pads: [], roads: [], water: () => 99, ...overrides };
}
function makeSampler(state) {
  return createTerrainColor({
    getBiome: () => state.biome, biomes, roadColors, lin, noise, fbm, smooth, hash,
    waterD: (x, z) => state.water(x, z), getPads: () => state.pads,
    getRoads: () => state.roads, nearestRoad
  });
}
function legacySoilK(x, z) { return smooth(.58, .78, noise(x * .055 + 13, z * .055 - 21)); }
function legacyColor(x, z, slope, state, out) {
  const biome = state.biome, B = biomes[biome];
  out.copy(lin(B.ground)).lerp(lin(B.accent), smooth(.35, .75, fbm(x * .02, z * .02)) * .8);
  out.lerp(lin(B.soil), legacySoilK(x, z) * .8);
  const wd = state.water(x, z);
  if (wd < 6) out.lerp(lin(biome === 4 ? 0xcfe4ee : 0xe8d49a), (1 - smooth(0, 6, wd)) * .9);
  for (const p of state.pads) {
    if (p.type === 'lake') continue;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.radius) out.lerp(lin(B.soil), (1 - smooth(p.radius * .45, p.radius, d)) * .55);
  }
  const nr = nearestRoad(x, z, state.roads);
  if (nr.d < nr.w / 2 + 2.2) out.lerp(lin(roadColors[biome]), (1 - smooth(nr.w / 2 - .6, nr.w / 2 + 2.2, nr.d)) * .95);
  out.lerp(lin(B.rock), smooth(.5, 1.2, slope) * .9);
  return out.multiplyScalar(.84 + hash(Math.round(x * 2), Math.round(z * 2), 12) * .3);
}
function channels(c) { return [c.r, c.g, c.b]; }

test('soil mask and terrain colors match legacy formulas for every biome', () => {
  const state = makeState({
    pads: [{ x: 4, z: 7, radius: 8, type: 'village' }, { x: 80, z: 90, radius: 13, type: 'lake' }],
    roads: [road],
    water: (x, z) => Math.hypot(x, z) < 14 ? 2.3 : 99
  });
  const sampler = makeSampler(state);
  for (let biome = 0; biome < biomes.length; biome++) {
    state.biome = biome;
    for (const [x, z, slope] of [[0, 0, .1], [4, 7, .7], [10, 0, 1.4], [28, 4, .9], [80, 90, .2]]) {
      assert.equal(sampler.soilK(x, z), legacySoilK(x, z));
      const actual = channels(sampler.terrainColor(x, z, slope, new Color()));
      const expected = channels(legacyColor(x, z, slope, state, new Color()));
      actual.forEach((value, i) => assert.ok(Math.abs(value - expected[i]) < 1e-12, `biome ${biome}, sample ${x},${z}, channel ${i}: ${value} != ${expected[i]}`));
    }
  }
});

test('terrain color sampler follows changing biome, pads, roads and water state', () => {
  const state = makeState();
  const sampler = makeSampler(state);
  const sample = [0, 0, .4];
  const initial = channels(sampler.terrainColor(...sample, new Color()));
  state.biome = 4;
  state.pads = [{ x: 0, z: 0, radius: 10, type: 'village' }];
  state.roads = [road];
  state.water = () => 1;
  const changed = channels(sampler.terrainColor(...sample, new Color()));
  assert.notDeepEqual(changed, initial);
  const lakeOnly = makeState({ pads: [{ x: 0, z: 0, radius: 10, type: 'lake' }] });
  const lakeSampler = makeSampler(lakeOnly);
  assert.deepEqual(channels(lakeSampler.terrainColor(...sample, new Color())), channels(makeSampler(makeState()).terrainColor(...sample, new Color())));
});
