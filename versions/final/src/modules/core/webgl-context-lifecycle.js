// WebGL context lifecycle event observer.
// This module reports browser events; it deliberately does not recreate GPU resources.
export function observeWebGLContext(canvas, { onLost, onRestored } = {}) {
  if (!canvas || typeof canvas.addEventListener !== 'function' ||
      typeof canvas.removeEventListener !== 'function') {
    throw new TypeError('A canvas event target is required');
  }

  let disposed = false;
  const handleLost = event => {
    event.preventDefault();
    onLost?.(event);
  };
  const handleRestored = event => {
    onRestored?.(event);
  };

  canvas.addEventListener('webglcontextlost', handleLost, false);
  canvas.addEventListener('webglcontextrestored', handleRestored, false);

  return {
    dispose() {
      if (disposed) return;
      disposed = true;
      canvas.removeEventListener('webglcontextlost', handleLost, false);
      canvas.removeEventListener('webglcontextrestored', handleRestored, false);
    }
  };
}
