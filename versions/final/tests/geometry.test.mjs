import test from 'node:test';
import assert from 'node:assert/strict';
import { createGeometryData } from '../src/modules/core/geometry.js';

test('creates a Float32Array while preserving the renderer vertex count', () => {
  const vertices = [0, 1, 2, 0.1, 0.2, 0.3, 1, 3, 4, 5, 0.4, 0.5, 0.6, 0];
  const result = createGeometryData(vertices);
  assert.equal(result.n, 2);
  assert.ok(result.data instanceof Float32Array);
  assert.deepEqual(result.data, new Float32Array(vertices));
});

test('supports empty geometry', () => {
  const result = createGeometryData([]);
  assert.equal(result.n, 0);
  assert.equal(result.data.length, 0);
});

test('preserves the existing fractional count for incomplete vertex streams', () => {
  const result = createGeometryData([1, 2, 3]);
  assert.equal(result.n, 3 / 7);
  assert.equal(result.data.length, 3);
});
