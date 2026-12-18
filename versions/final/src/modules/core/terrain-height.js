// Pure deterministic terrain hashing, interpolation and base-height sampling.
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

export function hashTerrain2(x, z, seed, s = 0) {
  let n = Math.imul(x | 0, 374761393) ^
    Math.imul(z | 0, 668265263) ^
    seed ^
    Math.imul(s, 974711);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export function terrainNoise(x, z, seed) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const a = smooth(0, 1, x - ix);
  const b = smooth(0, 1, z - iz);
  return mix(
    mix(hashTerrain2(ix, iz, seed), hashTerrain2(ix + 1, iz, seed), a),
    mix(hashTerrain2(ix, iz + 1, seed), hashTerrain2(ix + 1, iz + 1, seed), a),
    b
  );
}

export function getBaseTerrainHeight(x, z, seed, level) {
  const amplitude = [5, 7, 13, 6, 7, 4, 7, 5, 11, 8, 6, 5][level];
  return 1.45 +
    (terrainNoise(x * 0.028 + 8, z * 0.028 - 13, seed) - 0.34) * amplitude +
    (terrainNoise(x * 0.083, z * 0.083, seed) - 0.5) * 1.2 +
    Math.sin(x * 0.055 + z * 0.025) * 0.8 +
    smooth(79, 119, Math.max(Math.abs(x), Math.abs(z))) * 9;
}
