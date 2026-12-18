/** Shared spatial occupancy for large natural props across decoration families. */
export function createDecorationField({ cellSize = 4 } = {}) {
  const cells = new Map();
  const key = (x, z) => Math.floor(x / cellSize) + ',' + Math.floor(z / cellSize);
  function nearby(x, z, radius) {
    const reach = Math.ceil(radius / cellSize);
    const cx = Math.floor(x / cellSize), cz = Math.floor(z / cellSize);
    const found = [];
    for (let dz = -reach; dz <= reach; dz++) for (let dx = -reach; dx <= reach; dx++) {
      const bucket = cells.get((cx + dx) + ',' + (cz + dz));
      if (bucket) found.push(...bucket);
    }
    return found;
  }
  return {
    isClear(x, z, clearance = 0) {
      if (clearance <= 0) return true;
      return nearby(x, z, clearance + 4).every(point =>
        (point.x - x) ** 2 + (point.z - z) ** 2 >= (point.radius + clearance) ** 2
      );
    },
    reserve(points, radius) {
      if (!(radius > 0)) return;
      for (const { x, z } of points) {
        const bucketKey = key(x, z);
        if (!cells.has(bucketKey)) cells.set(bucketKey, []);
        cells.get(bucketKey).push({ x, z, radius });
      }
    }
  };
}
