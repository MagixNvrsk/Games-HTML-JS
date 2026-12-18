import test from 'node:test';
import assert from 'node:assert/strict';
import { getTerrainColor } from '../src/modules/core/terrain-color.js';

const palette = [0x204060, 0x6080a0, 0, 0, 0x8899aa, 0xc0a080];
const noRoad = () => ({ d: 1000, w: 4, y: 0 });
const context = (overrides = {}) => ({
  noise: () => 0,
  roadData: noRoad,
  pads: [],
  level: 1,
  palette,
  ...overrides
});

test('base terrain color preserves the original noise blend', () => {
  assert.equal(getTerrainColor(0, 0, 5, context()), 0x274767);
});

test('road color fades with the original strict boundary and smooth range', () => {
  assert.equal(getTerrainColor(0, 0, 5, context({
    roadData: () => ({ d: 2, w: 4, y: 0 })
  })), 0x9e8c7a);
});

test('site pad tint is applied only inside the original inner radius', () => {
  assert.equal(getTerrainColor(0, 0, 5, context({
    pads: [{ x: 0, z: 0, r: 10 }]
  })), 0x5e6770);
  assert.equal(getTerrainColor(9, 0, 5, context({
    pads: [{ x: 0, z: 0, r: 10 }]
  })), 0x274767);
});

test('lowland tint retains the special level-four palette', () => {
  assert.equal(getTerrainColor(0, 0, 0, context({ level: 4 })), 0xa5b9c9);
  assert.equal(getTerrainColor(0, 0, 0, context({ level: 3 })), 0xa09a80);
});

test('high altitude tint uses the original height fade and palette slot', () => {
  assert.equal(getTerrainColor(0, 0, 12, context()), 0x425e7a);
});
