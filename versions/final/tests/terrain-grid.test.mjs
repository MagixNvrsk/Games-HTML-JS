import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerrainGridSampler } from '../src/modules/core/terrain-grid.js';

test('terrain cell samples four corners in the original winding order', () => {
  const sampler = createTerrainGridSampler({
    step: 2,
    sampleHeight: (x, z) => x + z * 2,
    sampleColor: (x, z, y) => [x, z, y],
    hash2: (x, z, salt = 0) => (x + z + salt) / 100
  });
  const cell = sampler.cell(4, 6);
  assert.deepEqual(cell.a, [4, 16, 6]);
  assert.deepEqual(cell.b, [6, 18, 6]);
  assert.deepEqual(cell.c, [4, 20, 8]);
  assert.deepEqual(cell.d, [6, 22, 8]);
  assert.deepEqual(cell.color, [5, 7, 16]);
});

test('terrain cell preserves slope lighting and per-triangle hash variation', () => {
  const sampler = createTerrainGridSampler({
    step: 2,
    sampleHeight: (x, z) => x * 2 + z * 3,
    sampleColor: () => 0x123456,
    hash2: (x, z, salt = 0) => salt === 0 ? 0.25 : 0.75
  });
  const cell = sampler.cell(0, 0);
  const slopeLight = 0.96 + 4 * 0.07 - 6 * 0.055;
  assert.ok(Math.abs(cell.lightA - slopeLight * 0.98) < 1e-12);
  assert.ok(Math.abs(cell.lightB - slopeLight * 1.02) < 1e-12);
  assert.equal(cell.color, 0x123456);
});

test('terrain vertex cache reuses shared corners between adjacent cells', () => {
  let samples = 0;
  const sampler = createTerrainGridSampler({
    step: 3,
    sampleHeight: (x, z) => { samples++; return x - z; },
    sampleColor: () => 0,
    hash2: () => 0.5
  });
  sampler.cell(0, 0);
  assert.equal(samples, 4);
  sampler.cell(3, 0);
  assert.equal(samples, 6);
  assert.deepEqual(sampler.vertex(3, 3), [3, 0, 3]);
  assert.equal(samples, 6);
});

test('terrain slope lighting clamps to the original range', () => {
  const sampler = createTerrainGridSampler({
    step: 2,
    sampleHeight: (x, z) => x * 100 - z * 100,
    sampleColor: () => 1,
    hash2: () => 0.5
  });
  const cell = sampler.cell(0, 0);
  assert.ok(cell.lightA <= 1.19 * 1);
  assert.ok(cell.lightA >= 0.67 * 0.96);
});
