// WebGL shader compilation and program linking, isolated from game state.
export function createWebGLProgram(gl, {
  vertexSource,
  fragmentSource,
  attributes = [],
  uniforms = []
}) {
  if (!gl) throw new TypeError('A WebGL context is required');

  const shaders = [];
  let program = null;
  const compile = (type, source, label) => {
    const shader = gl.createShader(type);
    if (!shader) throw new Error(`Unable to create ${label} shader`);
    shaders.push(shader);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) || `Unable to compile ${label} shader`);
    }
    return shader;
  };

  try {
    const vertexShader = compile(gl.VERTEX_SHADER, vertexSource, 'vertex');
    const fragmentShader = compile(gl.FRAGMENT_SHADER, fragmentSource, 'fragment');
    program = gl.createProgram();
    if (!program) throw new Error('Unable to create WebGL program');
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    for (const { name, location } of attributes) {
      gl.bindAttribLocation(program, location, name);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || 'Unable to link WebGL program');
    }
    gl.useProgram(program);
    const locations = {};
    for (const name of uniforms) locations[name] = gl.getUniformLocation(program, name);
    return { program, uniforms: locations };
  } catch (error) {
    if (program) gl.deleteProgram(program);
    throw error;
  } finally {
    for (const shader of shaders) gl.deleteShader(shader);
  }
}
