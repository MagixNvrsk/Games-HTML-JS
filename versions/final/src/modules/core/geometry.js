/** Convert the renderer's packed vertex stream into upload-ready geometry data. */
export function createGeometryData(vertices) {
  return {
    n: vertices.length / 7,
    data: new Float32Array(vertices),
  };
}
