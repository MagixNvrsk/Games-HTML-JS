import test from 'node:test';
import assert from 'node:assert/strict';
import { getGroundSurfaceHeight } from '../src/modules/core/terrain-surface.js';

const flatRoad = () => ({ d: 1000, w: 4, y: 0 });
const base = () => 10;

test('ground height remains the base height outside surface features', () => {
  assert.equal(getGroundSurfaceHeight(100, 100, {
    baseHeight: base, roadData: flatRoad, pads: [], riverCenterZ: () => -1000, lake: null
  }), 10);
});

test('road transition uses the original 4.5-unit smooth fade', () => {
  const roadData = () => ({ d: 4, w: 4, y: 2 });
  const result = getGroundSurfaceHeight(0, 0, {
    baseHeight: base, roadData, pads: [], riverCenterZ: () => -1000, lake: null
  });
  assert.ok(Math.abs(result - 5.336076817558299) < 1e-12);
});

test('site pads flatten the center and preserve the original six-unit fade', () => {
  const context = {
    baseHeight: base, roadData: flatRoad,
    pads: [{ x: 0, z: 0, r: 5, y: 3 }],
    riverCenterZ: () => -1000, lake: null
  };
  assert.equal(getGroundSurfaceHeight(0, 0, context), 3);
  assert.equal(getGroundSurfaceHeight(11, 0, context), 10);
});

test('river and lake depressions are applied in their original order', () => {
  const context = {
    baseHeight: base, roadData: flatRoad, pads: [],
    riverCenterZ: () => 0,
    lake: { x: 0, z: 0, r: 10 }
  };
  const riverOnly = getGroundSurfaceHeight(50, 5, { ...context, lake: null });
  const both = getGroundSurfaceHeight(0, 5, context);
  assert.ok(riverOnly < 10);
  assert.ok(both <= riverOnly);
});
