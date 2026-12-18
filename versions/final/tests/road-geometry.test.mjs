import test from 'node:test';
import assert from 'node:assert/strict';
import { findRoadData } from '../src/modules/core/road-geometry.js';

test('projects onto the nearest road segment and interpolates its height', () => {
  const roads = [
    { a: { x: 0, z: 0, y: 2 }, b: { x: 10, z: 0, y: 6 }, x: 10, z: 0, len: 100, w: 4 },
    { a: { x: 0, z: 8, y: 9 }, b: { x: 10, z: 8, y: 9 }, x: 10, z: 0, len: 100, w: 2 }
  ];

  assert.deepEqual(findRoadData(5, 1, roads), { d: 1, y: 4, w: 4 });
  assert.deepEqual(findRoadData(5, 7, roads), { d: 1, y: 9, w: 2 });
});

test('clamps projection to segment endpoints', () => {
  const roads = [
    { a: { x: 2, z: 3, y: 5 }, b: { x: 8, z: 3, y: 11 }, x: 6, z: 0, len: 36, w: 3 }
  ];

  assert.deepEqual(findRoadData(-1, 3, roads), { d: 3, y: 5, w: 3 });
  assert.deepEqual(findRoadData(11, 3, roads), { d: 3, y: 11, w: 3 });
});

test('preserves the empty-road fallback values', () => {
  assert.deepEqual(findRoadData(0, 0, []), { d:: Math.sqrt(1e7), y: 0, w: 3 });
});
