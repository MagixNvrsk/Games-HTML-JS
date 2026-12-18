// Pure road-segment projection used by terrain sampling.
export function findRoadData(x, z, roads) {
  let distanceSquared = 1e7;
  let y = 0;
  let width = 3;

  for (const road of roads) {
    const t = Math.max(0, Math.min(1,
      ((x - road.a.x) * road.x + (z - road.a.z) * road.z) / road.len
    ));
    const dx = x - road.a.x - t * road.x;
    const dz = z - road.a.z - t * road.z;
    const candidate = dx * dx + dz * dz;

    if (candidate < distanceSquared) {
      distanceSquared = candidate;
      y = road.a.y + (road.b.y - road.a.y) * t;
      width = road.w;
    }
  }

  return { d: Math.sqrt(distanceSquared), y, w: width };
}
