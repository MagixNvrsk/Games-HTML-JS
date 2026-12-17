// WebGL static vertex-buffer allocation and upload, isolated from renderer state.
export function createStaticBuffer(gl, data, usage) {
  if (!gl) throw new TypeError('A WebGL context is required');
  if (!data || typeof data.length !== 'number') {
    throw new TypeError('Buffer data must be an array-like value');
  }

  const buffer = gl.createBuffer();
  if (!buffer) throw new Error('Unable to create WebGL buffer');

  try {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage ?? gl.STATIC_DRAW);
    return buffer;
  } catch (error) {
    gl.deleteBuffer(buffer);
    throw error;
  }
}
