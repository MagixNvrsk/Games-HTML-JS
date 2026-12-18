import test from 'node:test';
import assert from 'node:assert/strict';
import { hashTerrain2, terrainNoise, getBaseTerrainHeight } from '../src/modules/core/terrain-height.js';

test('terrain hash is deterministic and keeps the optional salt contract', () => {
  assert.equal(hashTerrain2(12, -8, 12345), hashTerrain2(12, -8, 12345, 0));
  assert.notEqual(hashTerrain2(12, -8, 12345), hashTerrain2(12, -8, 12345, 9));
  assert.equal(hashTerrain2(12, -8, 12345), 0.11194374205357016);
});

test('terrain noise interpolates deterministic lattice samples', () => {
  assert.equal(terrainNoise(0, 0, 12345), terrainNoise(0, 0, 12345));
  assert.ok(terrainNoise(-1.25, 2.75, 12345) >= 0);
  assert.ok(terrainNoise(-1.25, 2.75, 12345) <= 1);
});

test('base terrain height matches fixed seed, coordinate and level fixtures', () => {
  const fixtures = [
    [0, 0, 12345, 0, 0.4097537335613167],
    [37.25, -81.5, 12345, 4, 0.916086035730808],
    [-112.75, 23.125, 0xdeadbeef, 11, 12.773385818162277],
    [119.5, -120.25, 987654321, 7, 9.985922186712433]
  ];
  for (const [x, z, seed, level, expected] of fixtures) {
    assert.ok(Math.abs(getBaseTerrainHeight(x, z, seed, level) - expected) < 1e-12);
  }
});

test('terrain sampling responds to explicit seed and level arguments', () => {
  assert.notEqual(getBaseTerrainHeight(24, -31, 1, 0), getBaseTerrainHeight(24, -31, 2, 0));
  assert.notEqual(getBaseTerrainHeight(24, -31, 12345, 0), getBaseTerrainHeight(24, -31, 12345, 1));
});
