import test from 'node:test';
import assert from 'node:assert/strict';
import { createWebGLContext } from '../src/modules/core/webgl-context.js';

test('requests the WebGL context with the supplied attributes', () => {
  const context = { name: 'webgl-context' };
  const attributes = { alpha: true, antialias: false };
  let received;
  const canvas = { getContext: (type, options) => { received = [type, options]; return context; } };
  assert.equal(createWebGLContext(canvas, attributes), context);
  assert.deepEqual(received, ['webgl', attributes]);
});

test('returns null when WebGL is unavailable', () => {
  assert.equal(createWebGLContext({ getContext: () => null }, {}), null);
  assert.equal(createWebGLContext({}, {}), null);
});

test('contains browser context acquisition exceptions for the existing 2D fallback', () => {
  const canvas = { getContext: () => { throw new Error('context unavailable'); } };
  assert.equal(createWebGLContext(canvas, {}), null);
});
