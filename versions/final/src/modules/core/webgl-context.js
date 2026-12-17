// WebGL context acquisition with the renderer's existing graceful fallback.
export function createWebGLContext(canvas, attributes) {
  if (!canvas || typeof canvas.getContext !== 'function') return null;
  try {
    return canvas.getContext('webgl', attributes);
  } catch {
    return null;
  }
}
