import test from 'node:test';
import assert from 'node:assert/strict';
import { TAU, clamp, mix, smooth, angDiff, rng } from '../src/core/math.js';

test('angle and scalar helpers preserve expected boundaries', () => {
  assert.equal(TAU, Math.PI * 2);
  assert.equal(clamp(4, 0, 3), 3);
  assert.equal(clamp(-1, 0, 3), 0);
  assert.equal(mix(10, 20, 0.25), 12.5);
  assert.equal(smooth(0, 1, 0), 0);
  assert.equal(smooth(0, 1, 1), 1);
  assert.equal(angDiff(Math.PI * 1.5, 0), -Math.PI / 2);
});

test('seeded RNG is deterministic and remains in [0, 1)', () => {
  const a = rng(123456), b = rng(123456);
  const values = Array.from({ length: 32 }, () => a());
  assert.deepEqual(values, Array.from({ length: 32 }, () => b()));
  assert.ok(values.every(value => value >= 0 && value < 1));
});
