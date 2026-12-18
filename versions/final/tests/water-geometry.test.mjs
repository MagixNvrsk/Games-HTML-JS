import test from 'node:test';
import assert from 'node:assert/strict';
import { getRiverCenterZ, isWaterClearanceBlocked } from '../src/modules/core/water-geometry.js';

test('river centerline preserves the original sinusoidal profile', () => {
  assert.equal(getRiverCenterZ(0), -61);
  assert.equal(getRiverCenterZ(Math.PI / (2 * 0.062)), -57.5);
  assert.equal(getRiverCenterZ(-Math.PI / (2 * 0.062)), -64.5);
});

test('water clearance uses strict river and elliptical lake boundaries', () => {
  const lake = { x: 10, z: 20, r: 5 };

  assert.equal(isWaterClearanceBlocked(0, 3.99, 0, lake, 4, 2), true);
  assert.equal(isWaterClearanceBlocked(0, 4, 0, lake, 4, 2), false);
  assert.equal(isWaterClearanceBlocked(10, 26.99, 0, lake, 4, 2), true);
  assert.equal(isWaterClearanceBlocked(10, 27, 0, lake, 4, 2), false);
});

test('lake clearance preserves the original 1.2 z-axis scale', () => {
  const lake = { x: 0, z: 0, r: 10 };

  assert.equal(isWaterClearanceBlocked(0, 9.99, 100, lake, 1, 0), true);
  assert.equal(isWaterClearanceBlocked(0, 10, 100, lake, 1, 0), false);
  assert.equal(isWaterClearanceBlocked(12, 0, 100, lake, 1, 0), true);
  assert.equal(isWaterClearanceBlocked(12.01, 0, 100, lake, 1, 0), false);
});
