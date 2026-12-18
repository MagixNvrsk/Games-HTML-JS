import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerrainGeometry } from '../src/world/terrain-geometry-build.js';

test('terrain geometry preserves Three.js construction and normal calculation order', () => {
  const calls = [];
  class BufferAttribute {
    constructor(array, itemSize) {
      this.array = array;
      this.itemSize = itemSize;
      calls.push(['BufferAttribute', array, itemSize]);
    }
  }
  class BufferGeometry {
    constructor() { calls.push(['BufferGeometry']); this.attributes = {}; }
    setAttribute(name, attribute) { calls.push(['setAttribute', name, attribute]); this.attributes[name] = attribute; }
    setIndex(index) { calls.push(['setIndex', index]); this.index = index; }
    computeVertexNormals() { calls.push(['computeVertexNormals']); }
  }
  const THREE = { BufferGeometry, BufferAttribute };
  const buffers = {
    pos: new Float32Array([1, 2, 3]),
    colr: new Float32Array([.1, .2, .3]),
    uv: new Float32Array([.4, .5]),
    idx: [0, 0, 0]
  };
  const geometry = createTerrainGeometry(THREE, buffers);
  assert.ok(geometry instanceof BufferGeometry);
  assert.deepEqual(calls.map(call => call[0]), [
    'BufferGeometry',
    'BufferAttribute', 'setAttribute',
    'BufferAttribute', 'setAttribute',
    'BufferAttribute', 'setAttribute',
    'setIndex',
    'computeVertexNormals'
  ]);
  assert.deepEqual(calls[1], ['BufferAttribute', buffers.pos, 3]);
  assert.deepEqual(calls[2], ['setAttribute', 'position', geometry.attributes.position]);
  assert.deepEqual(calls[3], ['BufferAttribute', buffers.colr, 3]);
  assert.deepEqual(calls[4], ['setAttribute', 'color', geometry.attributes.color]);
  assert.deepEqual(calls[5], ['BufferAttribute', buffers.uv, 2]);
  assert.deepEqual(calls[6], ['setAttribute', 'uv', geometry.attributes.uv]);
  assert.deepEqual(calls[7], ['setIndex', buffers.idx]);
  assert.deepEqual(calls[8], ['computeVertexNormals']);
});
