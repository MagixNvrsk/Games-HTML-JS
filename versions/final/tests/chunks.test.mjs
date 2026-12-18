import test from 'node:test';
import assert from 'node:assert/strict';
import { createChunkDescriptor } from '../src/modules/core/world-chunks.js';

test('preserves the renderer chunk key and center for positive coordinates', () => {
  assert.deepEqual(createChunkDescriptor(0, 0), {
    key: '0,0,0', x: 12, z: 12, detail: false
  });
  assert.deepEqual(createChunkDescriptor(24, 48), {
    key: '1,2,0', x: 36, z: 60, detail: false
  });
});

test('uses floor-based chunk coordinates for negative world positions', () => {
  assert.deepEqual(createChunkDescriptor(-0.1, -24), {
    key: '-1,-1,0', x: -12, z: -12, detail: false
  });
  assert.deepEqual(createChunkDescriptor(-24.01, -48.01), {
    key: '-2,-3,0', x: -36, z: -60, detail: false
  });
});

test('keeps detail buckets separate without changing their world center', () => {
  const regular = createChunkDescriptor(23.9, 24.1, false);
  const detail = createChunkDescriptor(23.9, 24.1, true);
  assert.equal(regular.key, '0,1,0');
  assert.equal(detail.key, '0,1,1');
  assert.equal(detail.x, regular.x);
  assert.equal(detail.z, regular.z);
  assert.equal(detail.detail, true);
});

test('supports an explicit chunk size', () => {
  assert.deepEqual(createChunkDescriptor(16, -16, false, 16), {
    key: '1,-1,0', x: 24, z: -8, detail: false
  });
});
