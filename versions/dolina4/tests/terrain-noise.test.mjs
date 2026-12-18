import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerrainNoise } from '../src/world/terrain-noise.js';

function legacy(seed) {
  const mix = (a, b, t) => a + (b - a) * t;
  const hash = (x, z, s = 0) => {
    let n = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ seed ^ Math.imul(s | 0, 974711);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };
  const noise = (x, z) => {
    let ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
    fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz);
    return mix(mix(hash(ix, iz), hash(ix + 1, iz), fx), mix(hash(ix, iz + 1), hash(ix + 1, iz + 1), fx), fz);
  };
  const fbm = (x, z) => noise(x, z) * .55 + noise(x * 2.13 + 31, z * 2.13 - 12) * .27 + noise(x * 4.7 - 20, z * 4.7 + 7) * .18;
  return { hash, noise, fbm };
}

test('terrain hash/noise/fbm match the original formulas for several seeds', () => {
  for (const seed of [0, 1, 0x12345678, 0xffffffff]) {
    let activeSeed = seed;
    const actual = createTerrainNoise(() => activeSeed);
    const expected = legacy(seed);
    for (const [x, z] of [[0, 0], [1.25, -9.5], [-128.75, 43.125], [190, -182]]) {
      for (const s of [0, 12, -7]) assert.equal(actual.hash(x, z, s), expected.hash(x, z, s));
      assert.equal(actual.noise(x, z), expected.noise(x, z));
      assert.equal(actual.fbm(x, z), expected.fbm(x, z));
    }
  }
});

test('terrain noise follows level seed changes without recreating the module', () => {
  let seed = 7;
  const actual = createTerrainNoise(() => seed);
  const first = actual.fbm(12.5, -31.25);
  seed = 99;
  assert.notEqual(actual.fbm(12.5, -31.25), first);
  assert.equal(actual.fbm(12.5, -31.25), legacy(99).fbm(12.5, -31.25));
});
