import test from 'node:test';
import assert from 'node:assert/strict';
import { createStaticBuffer } from '../src/modules/core/webgl-buffer.js';

function mockGL({ create = true, uploadError = null } = {}) {
  const calls = [];
  const buffer = { id: 1 };
  const gl = {
    ARRAY_BUFFER: 34962,
    STATIC_DRAW: 35044,
    STREAM_DRAW: 35040,
    createBuffer: () => { calls.push(['createBuffer']); return create ? buffer : null; },
    bindBuffer: (target, value) => calls.push(['bindBuffer', target, value]),
    bufferData: (target, data, usage) => {
      calls.push(['bufferData', target, data, usage]);
      if (uploadError) throw uploadError;
    },
    deleteBuffer: value => calls.push(['deleteBuffer', value])
  };
  return { gl, calls, buffer };
}

test('creates, binds and uploads a static vertex buffer', () => {
  const { gl, calls, buffer } = mockGL();
  const data = new Float32Array([1, 2, 3]);
  assert.equal(createStaticBuffer(gl, data), buffer);
  assert.deepEqual(calls.map(call => call[0]), ['createBuffer', 'bindBuffer', 'bufferData']);
  assert.deepEqual(calls[1], ['bindBuffer', gl.ARRAY_BUFFER, buffer]);
  assert.deepEqual(calls[2], ['bufferData', gl.ARRAY_BUFFER, data, gl.STATIC_DRAW]);
});

test('allows an explicit usage hint', () => {
  const { gl, calls, buffer } = mockGL();
  assert.equal(createStaticBuffer(gl, new Float32Array([1]), gl.STREAM_DRAW), buffer);
  assert.equal(calls.at(-1)[3], gl.STREAM_DRAW);
});

test('rejects a missing WebGL context or invalid data', () => {
  assert.throws(() => createStaticBuffer(null, []), /WebGL context is required/);
  const { gl } = mockGL();
  assert.throws(() => createStaticBuffer(gl, null), /array-like/);
});

test('reports buffer allocation failure', () => {
  const { gl } = mockGL({ create: false });
  assert.throws(() => createStaticBuffer(gl, []), /Unable to create WebGL buffer/);
});

test('releases the buffer when upload fails', () => {
  const failure = new Error('upload failed');
  const { gl, calls, buffer } = mockGL({ uploadError: failure });
  assert.throws(() => createStaticBuffer(gl, [], gl.STATIC_DRAW), /upload failed/);
  assert.deepEqual(calls.at(-1), ['deleteBuffer', buffer]);
});
