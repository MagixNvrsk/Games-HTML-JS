import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendQuadVertices,
  appendTriangleVertices,
  appendBlockVertices,
  appendColumnVertices,
  appendBlobVertices,
  appendBeamVertices,
  appendDiskVertices,
  buildGeometryData,
  createGeometryData
} from '../src/modules/core/geometry.js';

test('creates a Float32Array while preserving the renderer vertex count', () => {
  const vertices = [0, 1, 2, 0.1, 0.2, 0.3, 1, 3, 4, 5, 0.4, 0.5, 0.6, 0];
  const result = createGeometryData(vertices);
  assert.equal(result.n, 2);
  assert.ok(result.data instanceof Float32Array);
  assert.deepEqual(result.data, new Float32Array(vertices));
});

test('supports empty geometry', () => {
  const result = createGeometryData([]);
  assert.equal(result.n, 0);
  assert.equal(result.data.length, 0);
});

test('preserves the existing fractional count for incomplete vertex streams', () => {
  const result = createGeometryData([1, 2, 3]);
  assert.equal(result.n, 3 / 7);
  assert.equal(result.data.length, 3);
});

test('packs triangle positions and repeated color channels in the seven-float layout', () => {
  const vertices = [];
  const a = [1, 2, 3], b = [4, 5, 6], c = [7, 8, 9];
  const result = appendTriangleVertices(vertices, a, b, c, 0x804020, 0.5);
  assert.equal(result, vertices);
  assert.deepEqual(vertices, [
    1, 2, 3, 64 / 255, 32 / 255, 16 / 255, 0,
    4, 5, 6, 64 / 255, 32 / 255, 16 / 255, 0,
    7, 8, 9, 64 / 255, 32 / 255, 16 / 255, 0
  ]);
});

test('preserves emissive and wind vertex flags', () => {
  const vertices = [];
  appendTriangleVertices(vertices, [0, 0, 0], [1, 0, 0], [0, 1, 0], 0x1ffffff, 1, true);
  assert.deepEqual([vertices[6], vertices[13], vertices[20]], [1, 1, -1]);
});

test('clamps packed color channels at one', () => {
  const vertices = [];
  appendTriangleVertices(vertices, [0, 0, 0], [1, 0, 0], [0, 1, 0], 0xffffff, 2);
  assert.deepEqual([vertices[3], vertices[4], vertices[5]], [1, 1, 1]);
});

test('packs quads as two triangles with the established shared diagonal', () => {
  const vertices = [];
  const a = [0, 0, 0], b = [1, 0, 0], c = [1, 1, 0], d = [0, 1, 0];
  appendQuadVertices(vertices, a, b, c, d, 0x336699);
  assert.equal(vertices.length, 42);
  assert.deepEqual(vertices.slice(0, 21).filter((_, i) => i % 7 < 3), [...a, ...b, ...c]);
  assert.deepEqual(vertices.slice(21).filter((_, i) => i % 7 < 3), [...a, ...c, ...d]);
});

test('appends a box with six faces and preserves the first face vertex order',()=>{
 const vertices=[];appendBlockVertices(vertices,0,0,0,2,4,6,0xffffff);
 assert.equal(vertices.length,252);
 assert.deepEqual(vertices.slice(0,21).filter((_,i)=>i%7<3),[-1,-2,-3,1,-2,-3,1,2,-3]);
});
test('appends tapered and pointed columns with the established facet counts',()=>{
 const tapered=[];appendColumnVertices(tapered,0,0,0,2,1,3,0xffffff,8);
 assert.equal(tapered.length,8*84);
 const pointed=[];appendColumnVertices(pointed,0,0,0,2,0,3,0xffffff,8);
 assert.equal(pointed.length,8*42);
});
test('appends blob, beam and elliptical disk geometry deterministically',()=>{
 const blob=[],beam=[],disk=[];
 appendBlobVertices(blob,1,2,3,2,1,3,0xabcdef,7,.25);
 appendBeamVertices(beam,[0,0,0],[0,2,0],.2,0xabcdef);
 appendDiskVertices(disk,1,2,3,4,0xabcdef,2,12);
 assert.equal(blob.length,7*84);assert.equal(beam.length,6*42);assert.equal(disk.length,12*21);
 assert.ok([...blob,...beam,...disk].every(Number.isFinite));
});


test('builds packed model geometry through an isolated vertex callback', () => {
  let received;
  const result = buildGeometryData(vertices => {
    received = vertices;
    appendTriangleVertices(vertices, [0, 0, 0], [1, 0, 0], [0, 1, 0], 0x336699);
  });
  assert.ok(Array.isArray(received));
  assert.equal(result.n, 3);
  assert.ok(result.data instanceof Float32Array);
  assert.equal(result.data.length, 21);
  assert.deepEqual([...result.data.slice(0, 3)], [0, 0, 0]);
});

test('does not leak partially built model data when a builder throws', () => {
  let received;
  assert.throws(() => buildGeometryData(vertices => {
    received = vertices;
    vertices.push(1, 2, 3);
    throw new Error('model build failed');
  }), /model build failed/);
  assert.deepEqual(received, [1, 2, 3]);
});
