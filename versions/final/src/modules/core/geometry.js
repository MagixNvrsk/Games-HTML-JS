/** Pack renderer triangles into the existing seven-float vertex layout. */
export function appendTriangleVertices(vertices, a, b, c, color, intensity = 1, wind = false) {
  const red = Math.min(1, (color >> 16 & 255) * intensity / 255);
  const green = Math.min(1, (color >> 8 & 255) * intensity / 255);
  const blue = Math.min(1, (color & 255) * intensity / 255);
  const effect = color > 0xffffff ? 1 : 0;
  vertices.push(
    a[0], a[1], a[2], red, green, blue, effect,
    b[0], b[1], b[2], red, green, blue, effect,
    c[0], c[1], c[2], red, green, blue, wind ? -1 : effect
  );
  return vertices;
}

/** Append two triangles in the renderer's established quad winding order. */
export function appendQuadVertices(vertices, a, b, c, d, color, intensity = 1) {
  appendTriangleVertices(vertices, a, b, c, color, intensity);
  appendTriangleVertices(vertices, a, c, d, color, intensity);
  return vertices;
}

/** Convert the renderer's packed vertex stream into upload-ready geometry data. */
export function createGeometryData(vertices) {
  return {
    n: vertices.length / 7,
    data: new Float32Array(vertices),
  };
}
