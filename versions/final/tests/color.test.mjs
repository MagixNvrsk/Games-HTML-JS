import test from 'node:test';
import assert from 'node:assert/strict';
import { rgb, hex, cssRGB, blend } from '../src/modules/core/color.js';

test('rgb converts packed RGB to normalized channels', () => {
  assert.deepEqual(rgb(0x804020), [128 / 255, 64 / 255, 32 / 255]);
  assert.deepEqual(rgb(0xffffff), [1, 1, 1]);
});

test('hex formats six-digit CSS colors', () => {
  assert.equal(hex(0xabc), '#000abc');
  assert.equal(hex(0x12abef), '#12abef');
  assert.equal(hex(0xff12abef), '#12abef');
});

test('cssRGB clamps channels and rounds to integer bytes', () => {
  assert.equal(cssRGB([0, 0.5, 1]), 'rgb(0,128,255)');
  assert.equal(cssRGB([-1, 0.25, 2]), 'rgb(0,64,255)');
});

test('blend interpolates packed colors with original integer truncation', () => {
  assert.equal(blend(0x000000, 0xffffff, 0), 0x000000);
  assert.equal(blend(0x000000, 0xffffff, 1), 0xffffff);
  assert.equal(blend(0x000000, 0xffffff, 0.5), 0x7f7f7f);
  assert.equal(blend(0xff0000, 0x0000ff, 0.5), 0x7f007f);
});
