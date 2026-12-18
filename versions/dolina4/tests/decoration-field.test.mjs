import test from 'node:test';
import assert from 'node:assert/strict';
import { createDecorationField } from '../src/world/decoration-field.js';

test('tracks reserved large props across decoration families', () => {
  const field = createDecorationField();
  field.reserve([{ x: 10, z: 10 }], 2.5);
  assert.equal(field.isClear(12, 10, 0.5), false);
  assert.equal(field.isClear(14, 10, 0.5), true);
});

test('supports reservations across spatial bucket boundaries and negative coordinates', () => {
  const field = createDecorationField({ cellSize: 4 });
  field.reserve([{ x: -0.1, z: 3.9 }], 2);
  assert.equal(field.isClear(1, 4, 1), false);
  assert.equal(field.isClear(-4, 4, 1), true);
});

test('allows overlapping low vegetation when no clearance is requested', () => {
  const field = createDecorationField();
  field.reserve([{ x: 0, z: 0 }], 3);
  assert.equal(field.isClear(0, 0, 0), true);
});
