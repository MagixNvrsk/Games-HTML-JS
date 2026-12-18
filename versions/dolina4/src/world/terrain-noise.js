// Deterministic terrain noise. The seed is read lazily because each level
// replaces levelSeed while the game is running.
export function createTerrainNoise(getLevelSeed) {
  const hash = (x, z, s = 0) => {
    let n = Math.imul(x | 0, 374761393)
      ^ Math.imul(z | 0, 668265263)
      ^ getLevelSeed()
      ^ Math.imul(s | 0, 974711);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };

  const noise = (x, z) => {
    let ix = Math.floor(x), iz = Math.floor(z);
    let fx = x - ix, fz = z - iz;
    fx = fx * fx * (3 - 2 * fx);
    fz = fz * fz * (3 - 2 * fz);
    const a = hash(ix, iz), b = hash(ix + 1, iz);
    const c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
    const ab = a + (b - a) * fx;
    const cd = c + (d - c) * fx;
    return ab + (cd - ab) * fz;
  };

  const fbm = (x, z) => noise(x, z) * .55
    + noise(x * 2.13 + 31, z * 2.13 - 12) * .27
    + noise(x * 4.7 - 20, z * 4.7 + 7) * .18;

  return { hash, noise, fbm };
}
