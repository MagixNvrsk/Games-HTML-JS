import test from 'node:test';
import assert from 'node:assert/strict';
import { createSettlementLayout } from '../src/modules/core/settlement-layout.js';

const sites = {
  house: { x: -20, y: 3.1, z: 10 },
  farm: { x: -43, y: 3, z: 35 },
  well: { x: -36, y: 2.3, z: -23 },
  grove: { x: 43, y: 2.9, z: 39 },
  mill: { x: 39, y: 3.6, z: -21 },
  camp: { x: 13, y: 4.8, z: 51 }
};

test('settlement planner preserves established landmark coordinates', () => {
  const plan = createSettlementLayout({ sites, mirror: 1 });
  assert.deepEqual(plan.farm.bread, { x: -35.45, y: 3.8, z: 40.24 });
  assert.deepEqual(plan.farm.cropCenter, { x: -52.6, z: 35 });
  assert.deepEqual(plan.farm.horse, { x: -35.4, z: 36.3 });
  assert.deepEqual(plan.well.bench, { x: -39.35, y: 3.4499999999999997, z: -20.240000000000002 });
  assert.deepEqual(plan.grove.lantern, { x: 44.45, y: 3.58, z: 43.37 });
  assert.equal(plan.grove.geese.length, 3);
  assert.deepEqual(plan.mill.ramp, { x: 34.33, y: 3.6, z: -8.2 });
  assert.deepEqual(plan.village.cart, { x: 5.3, z: 65.1 });
});

test('mirrored settlement coordinates follow the level mirror', () => {
  const plan = createSettlementLayout({ sites, mirror: -1 });
  assert.equal(plan.farm.bread.x, -50.55);
  assert.equal(plan.farm.cropCenter.x, -33.4);
  assert.equal(plan.farm.horse.x, -50.6);
  assert.equal(plan.mill.balcony.x, 43.67);
  assert.equal(plan.village.keeper.x, 1.6);
});

test('planner does not mutate source sites', () => {
  const original = JSON.parse(JSON.stringify(sites));
  const plan = createSettlementLayout({ sites, mirror: 1 });
  plan.farm.bread.x = 999;
  assert.deepEqual(sites, original);
});

test('planner validates its required inputs', () => {
  assert.throws(() => createSettlementLayout({ sites: null, mirror: 1 }), /sites/);
  assert.throws(() => createSettlementLayout({ sites, mirror: 0 }), /mirror/);
  assert.throws(() => createSettlementLayout({ sites: {}, mirror: 1 }), /sites.house/);
});
