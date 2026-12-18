// Transactional creation of a complete renderer GPU resource set.
import { createWebGLProgram } from './webgl-program.js';
import { createStaticBuffer } from './webgl-buffer.js';

export function createWebGLRendererResources(gl, {
  vertexSource,
  fragmentSource,
  attributes = [],
  uniforms = [],
  geometries = [],
  configure
}) {
  if (!gl) throw new TypeError('A WebGL context is required');
  if (!Array.isArray(geometries)) throw new TypeError('Geometries must be an array');

  const linked = createWebGLProgram(gl, { vertexSource, fragmentSource, attributes, uniforms });
  const buffers = [];
  try {
    for (const geometry of geometries) {
      if (!geometry || !geometry.data || typeof geometry.data.length !== 'number') {
        throw new TypeError('Each geometry must contain array-like data');
      }
      buffers.push(createStaticBuffer(gl, geometry.data));
    }
    configure?.(gl, linked);
    if (typeof gl.isContextLost === 'function' && gl.isContextLost()) {
      throw new Error('WebGL context was lost while creating renderer resources');
    }
    return { program: linked.program, uniforms: linked.uniforms, buffers };
  } catch (error) {
    const contextLost = typeof gl.isContextLost === 'function' && gl.isContextLost();
    if (!contextLost) {
      for (const buffer of buffers) gl.deleteBuffer(buffer);
      gl.deleteProgram(linked.program);
    }
    throw error;
  }
}
