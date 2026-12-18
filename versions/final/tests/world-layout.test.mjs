import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorldLayout } from '../src/modules/core/world-layout.js';

function constantRandom(value = 0.25) {
  let calls = 0;
  return { random: () => { calls++; return value; }, calls: () => calls };
}

test('level zero layout preserves the established site coordinates and road network', () => {
  const rng = constantRandom();
  const layout = createWorldLayout({ level: 0, random: rng.random, bridgeY: 1.8 });

  assert.equal(rng.calls(), 23);
  assert.equal(layout.mirror, 1);
  assert.equal(layout.pads.length, 15);
  assert.equal(layout.roads.length, 20);
  assert.deepEqual(layout.sites.mill, { id: 'mill', x: 37.25, z: -22.75, r: 14, y: 3.9625 });
  assert.deepEqual(layout.sites.well, { id: 'well', x: -34.25, z: -24.75, r: 10, y: 2.55 });
  assert.deepEqual(layout.sites.farm, { id: 'farm', x: -41.25, z: 33.25, r: 16, y: 3.25 });
  assert.deepEqual(layout.sites.shrine, { id: 'shrine', x: -32.25, z: -81.75, r: 8, y: 4.8 });
  assert.deepEqual(layout.lake, { x: 70, z: 72, r: 18 });
  assert.equal(layout.gateSite, layout.sites.gate);
  assert.equal(layout.pads[0], layout.sites.start);
  assert.equal(layout.roads[0].w, 5.4);
  assert.equal(layout.roads[0].len, 39 * 39 + 39 * 39);
});

test('late level layout preserves mirrored placement and gate randomization', () => {
  const rng = constantRandom();
  const layout = createWorldLayout({ level: 7, random: rng.random });

  assert.equal(rng.calls(), 25);
  assert.equal(layout.mirror, -1);
  assert.equal(layout.sites.mill.x, -37.25);
  assert.equal(layout.sites.farm.x, 41.25);
  assert.equal(layout.sites.gear.x, -14.25);
  assert.equal(layout.gateSite.x, -5);
  assert.deepEqual(layout.lake, { x: -65, z: 72, r: 28 });
});

test('same seeded random stream produces identical layout data', () => {
  const makeRandom = () => {
    let state = 0x12345678;
    return () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 0x100000000;
    };
  };
  const a = createWorldLayout({ level: 4, random: makeRandom() });
  const b = createWorldLayout({ level: 4, random: makeRandom() });
  assert.deepEqual(a, b);
});

test('world layout requires an explicit level and random source', () => {
  assert.throws(() => createWorldLayout({ level: -1, random: () => 0.5 }), /level/);
  assert.throws(() => createWorldLayout({ level: 1 }), /random/);
});
