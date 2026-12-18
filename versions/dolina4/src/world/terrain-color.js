// Color sampling for the terrain surface. Mutable level data is read via getters.
export function createTerrainColor({
  getBiome, biomes, roadColors, lin, noise, fbm, smooth, hash, waterD,
  getPads, getRoads, nearestRoad
}) {
  function soilK(x, z) {
    return smooth(.58, .78, noise(x * .055 + 13, z * .055 - 21));
  }

  function terrainColor(x, z, slope, out) {
    const biome = getBiome();
    const B = biomes[biome];
    out.copy(lin(B.ground)).lerp(lin(B.accent), smooth(.35, .75, fbm(x * .02, z * .02)) * .8);
    out.lerp(lin(B.soil), soilK(x, z) * .8);
    const wd = waterD(x, z);
    if (wd < 6) out.lerp(lin(biome === 4 ? 0xcfe4ee : 0xe8d49a), (1 - smooth(0, 6, wd)) * .9);
    for (const p of getPads()) {
      if (p.type === 'lake') continue;
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < p.radius) out.lerp(lin(B.soil), (1 - smooth(p.radius * .45, p.radius, d)) * .55);
    }
    const nr = nearestRoad(x, z, getRoads());
    if (nr.d < nr.w / 2 + 2.2) out.lerp(lin(roadColors[biome]), (1 - smooth(nr.w / 2 - .6, nr.w / 2 + 2.2, nr.d)) * .95);
    out.lerp(lin(B.rock), smooth(.5, 1.2, slope) * .9);
    return out.multiplyScalar(.84 + hash(Math.round(x * 2), Math.round(z * 2), 12) * .3);
  }

  return { soilK, terrainColor };
}
