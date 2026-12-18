import { mix, smooth } from '../core/math.js';

// Surface queries keep reading mutable level state through getters, so the
// sampler remains valid across level rebuilds without changing call sites.
export function createTerrainSurface({
  getBiome, getRoads, getPads, getLake, getRiverWater,
  rawHeight, nearestRoad, riverZ
}) {
  function height(x, z) {
    let h = rawHeight(x, z);
    const rd = nearestRoad(x, z, getRoads());
    if (rd.d < rd.w / 2 + 6) h = mix(h, rd.y, 1 - smooth(rd.w / 2, rd.w / 2 + 6, rd.d));
    for (const p of getPads()) {
      const dx = x - p.x, dz = z - p.z, r = p.radius + 8;
      if (dx > r || dx < -r || dz > r || dz < -r) continue;
      const d = Math.hypot(dx, dz);
      if (d < r) h = mix(h, p.y, 1 - smooth(p.radius, r, d));
    }
    const rv = Math.abs(z - riverZ(x));
    if (Math.abs(x) < 177 && rv < 13) h = mix(h, getRiverWater() - 1.4, 1 - smooth(3.8, 13, rv));
    const lake = getLake();
    if (lake) {
      const d = Math.hypot(x - lake.x, (z - lake.z) * 1.15);
      if (d < 15.5) h = mix(h, lake.y - 2.5, 1 - smooth(10, 15.5, d));
    }
    return h;
  }

  function waterD(x, z) {
    let d = Math.abs(x) < 180 ? Math.abs(z - riverZ(x)) - 4.5 : 99;
    const lake = getLake();
    if (lake) d = Math.min(d, Math.hypot(x - lake.x, (z - lake.z) * 1.15) - 11.5);
    return d;
  }

  function waterLevel(x, z) {
    if (getBiome() === 4) return -1e9;
    if (Math.abs(x) < 178 && Math.abs(z - riverZ(x)) < 7) return getRiverWater();
    const lake = getLake();
    if (lake && Math.hypot(x - lake.x, (z - lake.z) * 1.15) < 13) return lake.y - .5;
    return -1e9;
  }

  return { height, waterD, waterLevel };
}
