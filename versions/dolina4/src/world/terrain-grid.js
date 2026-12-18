// Builds the terrain chunk's sampled vertex attributes and triangle indices.
// Decorative placement remains in app.js so its RNG call sequence is untouched.
export function createTerrainGrid({ chunkX, chunkZ, chunkSize, segments, height, terrainColor, createColor }) {
  const n = segments, st = chunkSize / n, N = n + 1, M = N + 1;
  const X0 = chunkX, Z0 = chunkZ;
  const pos = new Float32Array(N * N * 3);
  const colr = new Float32Array(N * N * 3);
  const uv = new Float32Array(N * N * 2);
  const hs = new Float32Array(M * M);
  const idx = [];
  for (let iz = 0; iz < M; iz++) {
    for (let ix = 0; ix < M; ix++) hs[iz * M + ix] = height(X0 + ix * st, Z0 + iz * st);
  }
  const color = createColor();
  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const i = iz * N + ix, x = X0 + ix * st, z = Z0 + iz * st, y = hs[iz * M + ix];
      const slope = Math.hypot(hs[iz * M + ix + 1] - y, hs[(iz + 1) * M + ix] - y) / st;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      uv[i * 2] = x / 7; uv[i * 2 + 1] = z / 7;
      terrainColor(x, z, slope, color);
      colr[i * 3] = color.r; colr[i * 3 + 1] = color.g; colr[i * 3 + 2] = color.b;
    }
  }
  for (let z = 0; z < n; z++) {
    for (let x = 0; x < n; x++) {
      const a = z * N + x, b = a + 1, c = a + N, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  return { pos, colr, uv, idx, heights: hs, vertexCount: N * N, segments: n };
}
