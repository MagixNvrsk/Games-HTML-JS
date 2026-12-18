import test from 'node:test';
import assert from 'node:assert/strict';
import { createCampLayout } from '../src/modules/core/camp-layout.js';

test('camp decoration preserves fire ring, stacked logs and side seats', () => {
  const site = { x: 4, y: 2, z: -7 };
  const plan = createCampLayout({ site });
  assert.deepEqual(plan.center, site);
  assert.equal(plan.ring.length, 10);
  assert.ok(Math.abs(plan.ring[0].x - 5.06) < 1e-12);
  assert.ok(Math.abs(plan.ring[0].y - 2.16) < 1e-12);
  assert.ok(Math.abs(plan.ring[0].z + 7) < 1e-12);
  assert.equal(plan.logs.length, 3);
  const expectedLogs = [[2.14, 0], [2.25, 1.1], [2.36, 2.2]];
  plan.logs.forEach((log, index) => {
    assert.ok(Math.abs(log.y - expectedLogs[index][0]) < 1e-12);
    assert.ok(Math.abs(log.rotation - expectedLogs[index][1]) < 1e-12);
  });
  assert.deepEqual(plan.seats, [
    { x: 1.46, y: 2.35, z: -7 },
    { x: 6.54, y: 2.35, z: -7 }
  ]);
  assert.deepEqual(site, { x: 4, y: 2, z: -7 });
});

test('camp layout rejects invalid site coordinates', () => {
  assert.throws(() => createCampLayout({ site: { x: 0, y: NaN, z: 1 } }), /site/);
  assert.throws(() => createCampLayout({ site: null }), /site/);
});
