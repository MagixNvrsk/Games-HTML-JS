import test from 'node:test';
import assert from 'node:assert/strict';
import { createWellLayout } from '../src/modules/core/well-layout.js';

const site = { x: 4, y: 2, z: -7 };
const settlement = {
  well: {
    bench: { x: 0.65, y: 3.15, z: -4.24 },
    herb: { x: 7.1, z: -4.82 },
    lantern: { x: 0.65, y: 3.15, z: -4.24 }
  }
};

test('well plan preserves masonry, roof, winch, bucket and bench dimensions', () => {
  const plan = createWellLayout({ site, settlement, roofColor: 0x123456 });

  assert.deepEqual(plan.center, site);
  assert.equal(plan.stones.length, 15);
  assert.ok(Math.abs(plan.stones[0].x - 4) < 1e-12);
  assert.ok(Math.abs(plan.stones[0].y - 2.6) < 1e-12);
  assert.ok(Math.abs(plan.stones[0].z + 5.44) < 1e-12);
  assert.equal(plan.stones[0].width, 0.69);
  assert.equal(plan.stones[0].height, 1.2);
  assert.equal(plan.stones[0].depth, 0.45);
  assert.equal(plan.stones[0].color, 0xded1aa);
  assert.equal(plan.stones[1].color, 0xbfb391);

  assert.deepEqual(plan.water, { x: 4, y: 2.35, z: -7, radius: 1.43, color: 0x367f8e });
  assert.deepEqual(plan.posts, [
    { x: 2.26, y: 3.83, z: -7, width: 0.2, height: 3.67, depth: 0.2, color: 0x794b2c },
    { x: 5.74, y: 3.83, z: -7, width: 0.2, height: 3.67, depth: 0.2, color: 0x794b2c }
  ]);
  assert.equal(plan.roof.length, 2);
  assert.equal(plan.roof[0].color, 0x123456);
  assert.equal(plan.roof[0].roll, 0.48);
  assert.equal(plan.roof[1].roll, -0.48);
  assert.deepEqual(plan.crossbeam, {
    x: 4, y: 4.66, z: -7, width: 3.7, height: 0.18, depth: 0.18, color: 0x9b6b3f
  });
  assert.deepEqual(plan.winch, {
    x: 4.49, y: 3.06, z: -7, radiusBottom: 0.037, radiusTop: 0.037,
    height: 1.6, color: 0x66503b, segments: 5
  });
  assert.deepEqual(plan.bucket, {
    x: 4.49, y: 2.86, z: -7, radiusBottom: 0.3, radiusTop: 0.35,
    height: 0.49, color: 0x97613a, segments: 8
  });
});

test('well plan preserves collision and bench interaction coordinates', () => {
  const plan = createWellLayout({ site, settlement, roofColor: 0x123456 });

  assert.deepEqual(plan.collision, { x: 4, z: -7, radius: 1.89, top: 3.23 });
  assert.deepEqual(plan.bench.seat, {
    x: 0.65, y: 2.52, z: -4.24,
    width: 2.52, height: 0.14, depth: 0.68, color: 0xb7783c
  });
  assert.deepEqual(plan.bench.back, {
    x: 0.65, y: 3.13, z: -4.59,
    width: 2.52, height: 0.44, depth: 0.12, color: 0xb7783c
  });
  assert.deepEqual(plan.bench.supports.map(({ x, y, z }) => ({ x, y, z })), [
    { x: -0.33999999999999997, y: 2.33, z: -4.24 },
    { x: 1.6400000000000001, y: 2.33, z: -4.24 }
  ]);
  assert.deepEqual(plan.bench.collision, {
    x: 0.65, z: -4.24, width: 2.52, depth: 0.68, top: 2.58
  });
  assert.deepEqual(plan.lantern, settlement.well.lantern);
  assert.deepEqual(plan.herb, settlement.well.herb);
  assert.deepEqual(site, { x: 4, y: 2, z: -7 });
});

test('well layout rejects missing or invalid coordinates', () => {
  assert.throws(() => createWellLayout({ site: null, settlement, roofColor: 0x123456 }), /site/);
  assert.throws(() => createWellLayout({ site: { x: 0, y: NaN, z: 1 }, settlement, roofColor: 0x123456 }), /site/);
  assert.throws(() => createWellLayout({ site, settlement: null, roofColor: 0x123456 }), /settlement\.well\.bench/);
  assert.throws(() => createWellLayout({
    site, roofColor: 0x123456, settlement: { well: { ...settlement.well, herb: { x: 1, z: Infinity } } }
  }), /settlement\.well\.herb/);
  assert.throws(() => createWellLayout({ site, settlement }), /roofColor/);
});
