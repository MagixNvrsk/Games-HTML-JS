import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerrainBase } from '../src/world/terrain-height-base.js';

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;
const noise = (x, z) => {
  const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

function legacyRawHeight(x, z, biome, biomes) {
  const B = biomes[biome];
  const a = noise(x * .0105, z * .0105), b = noise(x * .029 + 80, z * .029 + 35);
  const c = noise(x * .068 - 20, z * .068 + 90), d = noise(x * .17 + 5, z * .17 - 9);
  let h = 1.5 + B.amp * (a * .74 + b * .24) + c * 1.25 + d * .34;
  if (biome === 2) h = mix(h, Math.floor(h / 4) * 4 + smooth(.62, .95, (h / 4) % 1) * 4, .4);
  if (biome === 3) h += Math.sin(x * .05 + z * .022) * 1.4;
  return h + smooth(150, 215, Math.max(Math.abs(x), Math.abs(z))) * 14;
}

test('base terrain height matches the original formula for all six biomes', () => {
  const biomes = [9, 12, 27, 11, 12, 7].map(amp => ({ amp }));
  let activeBiome = 0;
  const sampler = createTerrainBase({ getBiome: () => activeBiome, biomes, noise });
  for (activeBiome = 0; activeBiome < biomes.length; activeBiome++) {
    for (const [x, z] of [[0, 0], [45.5, -31.25], [-177, 80], [190, -182], [215, 0]]) {
      assert.equal(sampler.rawHeight(x, z), legacyRawHeight(x, z, activeBiome, biomes));
      assert.equal(sampler.edgeK(x, z), smooth(150, 215, Math.max(Math.abs(x), Math.abs(z))));
    }
  }
});

test('base terrain sampler observes biome changes without recreation', () => {
  const biomes = [9, 38, 27, 11, 12, 7].map(amp => ({ amp }));
  let activeBiome = 0;
  const sampler = createTerrainBase({ getBiome: () => activeBiome, biomes, noise });
  const first = sampler.rawHeight(35, -72);
  activeBiome = 1;
  assert.equal(sampler.rawHeight(35, -72), legacyRawHeight(35, -72, 1, biomes));
  assert.notEqual(sampler.rawHeight(35, -72), first);
});
