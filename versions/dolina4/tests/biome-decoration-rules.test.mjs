import test from 'node:test';
import assert from 'node:assert/strict';
import { createBiomeDecorationBias } from '../src/world/biome-decoration-rules.js';

const noise = (x, z) => (Math.sin(x * 3 + z * 5) + 1) / 2;
const waterD = (x, z) => Math.abs(z) - 4.5;

test('forest tree and bush preferences form broad deterministic clusters', () => {
  const bias = createBiomeDecorationBias({ biome: 1, noise, waterD });
  assert.equal(bias('tree')(12, 8), bias('tree')(12, 8));
  assert.ok(bias('tree')(12, 8) >= .42 && bias('tree')(12, 8) <= 1);
  assert.equal(bias('tree')(12, 8), bias('bush')(12, 8));
});

test('meadow tree and bush preferences favour open patches', () => {
  const bias = createBiomeDecorationBias({ biome: 0, noise, waterD });
  const patch = (x, z) => noise(x * .021 + 41, z * .021 - 17);
  const a = bias('tree')(12, 8), b = bias('tree')(30, 20);
  assert.ok(a >= .58 && a <= 1 && b >= .58 && b <= 1);
  assert.equal(a, .58 + .42 * (1 - patch(12, 8)));
});

test('reed preference peaks at the water edge and does not widen its valid band', () => {
  const bias = createBiomeDecorationBias({ biome: 2, noise, waterD });
  assert.ok(bias('reed')(0, 4.5) > bias('reed')(0, 6.5));
  assert.ok(bias('reed')(0, 6.9) < 1);
});

test('flowers have a subtle water-margin preference except in desert and snow', () => {
  const meadow = createBiomeDecorationBias({ biome: 0, noise, waterD });
  const desert = createBiomeDecorationBias({ biome: 3, noise, waterD });
  assert.ok(meadow('flower')(0, 4.5) > meadow('flower')(0, 12.5));
  assert.equal(desert('flower')(0, 4.5), 1);
});

test('unrelated decoration categories remain unbiased', () => {
  const bias = createBiomeDecorationBias({ biome: 1, noise, waterD });
  assert.equal(bias('rock')(10, 20), 1);
});
