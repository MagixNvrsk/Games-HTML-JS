import test from 'node:test';
import assert from 'node:assert/strict';
import { createWebGLRendererResources } from '../src/modules/core/webgl-renderer-resources.js';

function mockGL({ failUploadAt = 0, lost = false } = {}) {
  const calls = [];
  let shaderId = 0, bufferId = 0, uploadCount = 0;
  const gl = {
    VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, COMPILE_STATUS: 3, LINK_STATUS: 4,
    ARRAY_BUFFER: 5, STATIC_DRAW: 6, DEPTH_TEST: 7, LEQUAL: 8, CULL_FACE: 9,
    createShader: type => ({ id: ++shaderId, type }),
    shaderSource: () => {}, compileShader: () => {}, getShaderParameter: () => true,
    createProgram: () => ({ id: 1 }), attachShader: () => {}, bindAttribLocation: () => {},
    linkProgram: () => {}, getProgramParameter: () => true, useProgram: () => {},
    getUniformLocation: (_program, name) => ({ name }), deleteShader: () => {},
    deleteProgram: value => calls.push(['deleteProgram', value]),
    createBuffer: () => ({ id: ++bufferId }),
    bindBuffer: () => {},
    bufferData: () => { uploadCount++; if (uploadCount === failUploadAt) throw new Error('upload failed'); },
    deleteBuffer: value => calls.push(['deleteBuffer', value]),
    enableVertexAttribArray: () => {}, enable: () => {}, depthFunc: () => {},
    disable: () => {}, clearColor: () => {},
    isContextLost: () => lost
  };
  return { gl, calls };
}

const config = {
  vertexSource: 'vertex',
  fragmentSource: 'fragment',
  attributes: [{ name: 'position', location: 0 }],
  uniforms: ['projection']
};

test('creates program and all geometry buffers as one resource set', () => {
  const { gl } = mockGL();
  let configured = false;
  const geometries = [{ data: new Float32Array([1, 2, 3]) }, { data: new Float32Array([4, 5, 6]) }];
  const result = createWebGLRendererResources(gl, {
    ...config, geometries, configure: () => { configured = true; }
  });
  assert.ok(result.program);
  assert.deepEqual(Object.keys(result.uniforms), ['projection']);
  assert.equal(result.buffers.length, 2);
  assert.equal(configured, true);
});

test('rolls back earlier buffers and program if a later geometry upload fails', () => {
  const { gl, calls } = mockGL({ failUploadAt: 2 });
  const geometries = [{ data: [1, 2, 3] }, { data: [4, 5, 6] }];
  assert.throws(() => createWebGLRendererResources(gl, { ...config, geometries }), /upload failed/);
  assert.equal(calls.filter(call => call[0] === 'deleteBuffer').length, 2);
  assert.equal(calls.filter(call => call[0] === 'deleteProgram').length, 1);
});

test('rolls back resources if renderer state configuration fails', () => {
  const { gl, calls } = mockGL();
  assert.throws(() => createWebGLRendererResources(gl, {
    ...config,
    geometries: [{ data: [1, 2, 3] }],
    configure: () => { throw new Error('state setup failed'); }
  }), /state setup failed/);
  assert.equal(calls.filter(call => call[0] === 'deleteBuffer').length, 1);
  assert.equal(calls.filter(call => call[0] === 'deleteProgram').length, 1);
});

test('does not issue cleanup calls against a lost context', () => {
  const { gl, calls } = mockGL({ lost: true });
  assert.throws(() => createWebGLRendererResources(gl, {
    ...config,
    geometries: [{ data: [1, 2, 3] }],
    configure: () => { throw new Error('lost'); }
  }), /lost/);
  assert.equal(calls.length, 0);
});

test('rejects malformed geometry before uploading it', () => {
  const { gl, calls } = mockGL();
  assert.throws(() => createWebGLRendererResources(gl, { ...config, geometries: [{}] }), /array-like/);
  assert.equal(calls.filter(call => call[0] === 'deleteProgram').length, 1);
});
