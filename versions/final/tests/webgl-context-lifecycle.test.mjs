import test from 'node:test';
import assert from 'node:assert/strict';
import { observeWebGLContext } from '../src/modules/core/webgl-context-lifecycle.js';

class MockCanvas extends EventTarget {}

test('prevents the default context-loss behavior and notifies the lost callback', () => {
  const canvas = new MockCanvas();
  let received = null;
  const observer = observeWebGLContext(canvas, { onLost: event => { received = event; } });
  const event = new Event('webglcontextlost', { cancelable: true });
  canvas.dispatchEvent(event);
  assert.equal(event.defaultPrevented, true);
  assert.equal(received, event);
  observer.dispose();
});

test('notifies the restored callback without claiming GPU resources were rebuilt', () => {
  const canvas = new MockCanvas();
  let received = null;
  const observer = observeWebGLContext(canvas, { onRestored: event => { received = event; } });
  const event = new Event('webglcontextrestored');
  canvas.dispatchEvent(event);
  assert.equal(received, event);
  observer.dispose();
});

test('supports omitted callbacks', () => {
  const canvas = new MockCanvas();
  const observer = observeWebGLContext(canvas);
  assert.doesNotThrow(() => canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true })));
  assert.doesNotThrow(() => canvas.dispatchEvent(new Event('webglcontextrestored')));
  observer.dispose();
});

test('dispose removes both listeners and is idempotent', () => {
  const canvas = new MockCanvas();
  let lost = 0, restored = 0;
  const observer = observeWebGLContext(canvas, {
    onLost: () => { lost++; },
    onRestored: () => { restored++; }
  });
  observer.dispose();
  observer.dispose();
  canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
  canvas.dispatchEvent(new Event('webglcontextrestored'));
  assert.equal(lost, 0);
  assert.equal(restored, 0);
});

test('rejects targets without event listener support', () => {
  assert.throws(() => observeWebGLContext({}), /event target/);
});
