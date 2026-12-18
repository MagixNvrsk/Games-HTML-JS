import test from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../src/core/math.js';
import { createDecorationField } from '../src/world/decoration-field.js';
import { createDecorationScatter } from '../src/world/decoration-scatter.js';

test('scatter applies shared occupancy checks and reserves accepted points', () => {
  const field = createDecorationField({ cellSize: 4 });
  const scatter = createDecorationScatter({ field, x0: 0, z0: 0, size: 64 });
  const first = scatter(4, rng(101), () => true, 1, 0, 2);
  const second = scatter(4, rng(202), () => true, 1, .5, 0);

  assert.equal(first.length, 4);
  assert.equal(second.length, 4);
  for (const point of second) {
    for (const reserved of first) {
      assert.ok(Math.hypot(point.x - reserved.x, point.z - reserved.z) >= 2.5 - 1e-9);
    }
  }
});

test('scatter forwards soft bias and preserves subtype balance', () => {
  const field = createDecorationField();
  const scatter = createDecorationScatter({ field, x0: 0, z0: 0, size: 64 });
  const points = scatter(12, rng(303), () => true, 3, 0, 0, () => 1);
  assert.equal(points.length, 12);
  const variants = [0, 1, 2].map(index => points.filter(point => point.variantIndex === index).length);
  assert.deepEqual(variants, [4, 4, 4]);
});
