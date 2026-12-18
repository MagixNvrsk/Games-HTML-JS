import test from 'node:test';
import assert from 'node:assert/strict';
import { planEvenPlacements } from '../src/world/decoration-placement.js';
import { rng } from '../src/core/math.js';
const plan = (opts) => planEvenPlacements({ random: rng(12345), x0: 0, z0: 0, size: 64, isValid: () => true, ...opts });
test('places the requested count and spreads first-pass points across the chunk', () => {
  const points = plan({ count: 16 });
  assert.equal(points.length, 16);
  const occupied = new Set(points.map(({x,z}) => Math.floor(x/16) + ',' + Math.floor(z/16)));
  assert.equal(occupied.size, 16);
});
test('tops up rejected stratified candidates to the target count', () => {
  const points = plan({ count: 20, isValid: (x,z) => !(x < 32 && z < 32) });
  assert.equal(points.length, 20);
  assert.ok(points.every(({x,z}) => !(x < 32 && z < 32)));
});
test('is deterministic for the same seed and constraints', () => {
  const make = () => planEvenPlacements({ count: 25, random: rng(77), x0: -64, z0: 128, size: 64, isValid: (x,z) => x + z > 80 });
  assert.deepEqual(make(), make());
});
test('stops at the bounded attempt limit when valid area is insufficient', () => {
  assert.deepEqual(plan({ count: 5, isValid: () => false, maxAttempts: 7 }), []);
});

test('balances subtype assignments with at most one-item difference', () => {
  const points = plan({ count: 23, variantCount: 5 });
  const counts = Array.from({ length: 5 }, (_, variant) => points.filter(point => point.variantIndex === variant).length);
  assert.deepEqual([...counts].sort((a,b) => a-b), [4, 4, 5, 5, 5]);
});
test('retains subtype balance when some candidate locations are rejected', () => {
  const points = plan({ count: 17, variantCount: 4, isValid: (x,z) => x > 10 || z > 10 });
  assert.equal(points.length, 17);
  const counts = Array.from({ length: 4 }, (_, variant) => points.filter(point => point.variantIndex === variant).length);
  assert.ok(Math.max(...counts) - Math.min(...counts) <= 1);
});

test('keeps a spacing buffer between accepted points when space is available', () => {
  const points = plan({ count: 36, minDistance: 4 });
  for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) {
    assert.ok(Math.hypot(points[i].x - points[j].x, points[i].z - points[j].z) >= 4 - 1e-9);
  }
});
test('relaxes spacing in stages rather than underfilling a constrained valid patch', () => {
  const points = plan({ count: 18, minDistance: 12, isValid: (x,z) => x < 12 && z < 64 });
  assert.equal(points.length, 18);
  assert.ok(points.every(({x,z}) => x < 12 && z < 64));
});

test('soft candidate bias favours its preferred half while preserving the target', () => {
  const points = plan({ count: 8, candidateBias: (x) => x < 32 ? 1 : 0 });
  assert.equal(points.length, 8);
  assert.ok(points.every(({x}) => x < 32));
});

test('unbiased fallback preserves the target when a preference rejects every candidate', () => {
  const points = plan({ count: 12, candidateBias: () => 0 });
  assert.equal(points.length, 12);
});
