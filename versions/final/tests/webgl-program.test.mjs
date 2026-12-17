import test from 'node:test';
import assert from 'node:assert/strict';
import { createWebGLProgram } from '../src/modules/core/webgl-program.js';

function mockGL({ compile = true, link = true } = {}) {
  const calls = [];
  let next = 0;
  const gl = {
    VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, COMPILE_STATUS: 3, LINK_STATUS: 4,
    createShader: type => ({ id: ++next, type }),
    shaderSource: (shader, source) => calls.push(['shaderSource', shader.type, source]),
    compileShader: shader => calls.push(['compileShader', shader.type]),
    getShaderParameter: () => compile,
    getShaderInfoLog: () => 'shader compile failed',
    createProgram: () => ({ id: ++next }),
    attachShader: (program, shader) => calls.push(['attachShader', program.id, shader.type]),
    bindAttribLocation: (program, location, name) => calls.push(['bindAttribLocation', location, name]),
    linkProgram: () => calls.push(['linkProgram']),
    getProgramParameter: () => link,
    getProgramInfoLog: () => 'program link failed',
    useProgram: program => calls.push(['useProgram', program.id]),
    getUniformLocation: (program, name) => ({ program: program.id, name }),
    deleteShader: shader => calls.push(['deleteShader', shader.id]),
    deleteProgram: program => calls.push(['deleteProgram', program.id])
  };
  return { gl, calls };
}

const config = {
  vertexSource: 'vertex source',
  fragmentSource: 'fragment source',
  attributes: [{ name: 'aPosition', location: 0 }, { name: 'aColor', location: 1 }],
  uniforms: ['eye', 'fogColor']
};

test('compiles, links, binds attributes, activates program and resolves uniforms', () => {
  const { gl, calls } = mockGL();
  const result = createWebGLProgram(gl, config);
  assert.ok(result.program);
  assert.deepEqual(Object.keys(result.uniforms), ['eye', 'fogColor']);
  assert.deepEqual(result.uniforms.eye, { program: result.program.id, name: 'eye' });
  assert.ok(calls.some(call => call[0] === 'bindAttribLocation' && call[1] === 1 && call[2] === 'aColor'));
  assert.ok(calls.some(call => call[0] === 'useProgram'));
  assert.equal(calls.filter(call => call[0] === 'deleteShader').length, 2);
});

test('throws a shader compilation error and releases allocated shaders', () => {
  const { gl, calls } = mockGL({ compile: false });
  assert.throws(() => createWebGLProgram(gl, config), /shader compile failed/);
  assert.equal(calls.filter(call => call[0] === 'deleteShader').length, 1);
});

test('throws a program link error and releases program and shaders', () => {
  const { gl, calls } = mockGL({ link: false });
  assert.throws(() => createWebGLProgram(gl, config), /program link failed/);
  assert.equal(calls.filter(call => call[0] === 'deleteProgram').length, 1);
  assert.equal(calls.filter(call => call[0] === 'deleteShader').length, 2);
});

test('requires a WebGL context', () => {
  assert.throws(() => createWebGLProgram(null, config), /WebGL context is required/);
});
