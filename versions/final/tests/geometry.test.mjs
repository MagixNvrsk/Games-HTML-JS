import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendQuadVertices,
  appendTriangleVertices,
  createGeometryData
} from '../src/modules/core/geometry.js';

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

test('packs triangle positions and repeated color channels in the seven-float layout', () => {
  const vertices = [];
  const a = [1, 2, 3], b = [4, 5, 6], c = [7, 8, 9];
  const result = appendTriangleVertices(vertices, a, b, c, 0x804020, 0.5);
  assert.equal(result, vertices);
  assert.deepEqual(vertices, [
    1, 2, 3, 128 / 255, 64 / 255, 32 / 255, 0,
    4, 5, 6, 128 / 255, 64 / 255, 32 / 255, 0,
    7, 8, 9, 128 / 255, 64 / 255, 32 / 255, 0
  ]);
});

test('preserves emissive and wind vertex flags', () => {
  const vertices = [];
  appendTriangleVertices(vertices, [0, 0, 0], [1, 0, 0], [0, 1, 0], 0x1ffffff, 1, true);
  assert.deepEqual([vertices[6], vertices[13], vertices[20]], [1, 1, -1]);
});

test('clamps packed color channels at one', () => {
  const vertices = [];
  appendTriangleVertices(vertices, [0, 0, 0], [1, 0, 0], [0, 1, 0], 0xffffff, 2);
  assert.deepEqual([vertices[3], vertices[4], vertices[5]], [1, 1, 1]);
});

test('packs quads as two triangles with the established shared diagonal', () => {
  const vertices = [];
  const a = [0, 0, 0], b = [1, 0, 0], c = [1, 1, 0], d = [0, 1, 0];
  appendQuadVertices(vertices, a, b, c, d, 0x336699);
  assert.equal(vertices.length, 42);
  assert.deepEqual(vertices.slice(0, 21).filter((_, i) => i % 7 < 3), [...a, ...b, ...c]);
  assert.deepEqual(vertices.slice(21).filter((_, i) => i % 7 < 3), [...a, ...c, ...d]);
});
