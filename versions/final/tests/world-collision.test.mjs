import test from 'node:test';
import assert from 'node:assert/strict';
import { isWorldPositionBlocked } from '../src/modules/core/world-collision.js';

test('box obstacles preserve strict horizontal bounds and vertical clearance', () => {
  const blocks = [{ x: 0, z: 0, w: 1, d: 2, top: 3 }];
  assert.equal(isWorldPositionBlocked(1.49, 0, 0, blocks, 0.5), true);
  assert.equal(isWorldPositionBlocked(1.5, 0, 0, blocks, 0.5), false);
  assert.equal(isWorldPositionBlocked(0, 0, 2.91, blocks, 0.5), true);
  assert.equal(isWorldPositionBlocked(0, 0, 2.92, blocks, 0.5), false);
  assert.equal(isWorldPositionBlocked(0, 0, 2.93, blocks, 0.5), false);
});

test('circle obstacles use the expanded radius and original axis prefilter', () => {
  const blocks = [{ x: 0, z: 0, r: 1, top: 10 }];
  assert.equal(isWorldPositionBlocked(1.4, 0, 0, blocks, 0.5), true);
  assert.equal(isWorldPositionBlocked(1.5, 0, 0, blocks, 0.5), false);
  assert.equal(isWorldPositionBlocked(1.2, 1.2, 0, blocks, 0.5), false);
});

test('disabled obstacles are skipped and enabled callbacks remain dynamic', () => {
  let active = false;
  const blocks = [
    { x: 0, z: 0, w: 2, d: 2, top: 10, enabled: () => active }
  ];
  assert.equal(isWorldPositionBlocked(0, 0, 0, blocks, 0.2), false);
  active = true;
  assert.equal(isWorldPositionBlocked(0, 0, 0, blocks, 0.2), true);
});

test('empty obstacle lists never block a position', () => {
  assert.equal(isWorldPositionBlocked(0, 0, 0, [], 0.5), false);
});
