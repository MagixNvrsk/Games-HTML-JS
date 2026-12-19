// Pure spatial plan for the well, its roof, bench and nearby interaction points.
// Geometry, collision registration, NPC behavior and rendering stay in the world runtime.
export function createWellLayout({ site, settlement, roofColor }) {
  if (!site || !['x', 'y', 'z'].every(key => Number.isFinite(site[key]))) {
    throw new TypeError('site must contain finite x, y and z coordinates');
  }
  if (!Number.isFinite(roofColor)) throw new TypeError('roofColor must be finite');
  const well = settlement?.well;
  for (const id of ['bench', 'herb', 'lantern']) {
    const point = well?.[id];
    const keys = id === 'herb' ? ['x', 'z'] : ['x', 'y', 'z'];
    if (!point || !keys.every(key => Number.isFinite(point[key]))) {
      throw new TypeError(`settlement.well.${id} must contain finite ${keys.join(', ')} coordinates`);
    }
  }

  const { x, y, z } = site;
  const { bench, herb, lantern } = well;

  return {
    center: site,
    stones: Array.from({ length: 15 }, (_, index) => {
      const angle = index * Math.PI * 2 / 15;
      return {
        x: x + Math.sin(angle) * 1.56,
        y: y + 0.6,
        z: z + Math.cos(angle) * 1.56,
        width: 0.69,
        height: 1.2,
        depth: 0.45,
        color: index % 2 ? 0xbfb391 : 0xded1aa,
        angle
      };
    }),
    water: { x, y: y + 0.35, z, radius: 1.43, color: 0x367f8e },
    posts: [-1, 1].map(side => ({
      x: x + side * 1.74, y: y + 1.83, z,
      width: 0.2, height: 3.67, depth: 0.2, color: 0x794b2c
    })),
    roof: [-1, 1].map(side => ({
      x: x + side * 1.06, y: y + 4, z,
      width: 2.57, height: 0.18, depth: 3.82,
      color: roofColor, angle: 0, roll: -side * 0.48
    })),
    crossbeam: {
      x, y: y + 2.66, z,
      width: 3.7, height: 0.18, depth: 0.18, color: 0x9b6b3f
    },
    winch: {
      x: x + 0.49, y: y + 1.06, z,
      radiusBottom: 0.037, radiusTop: 0.037, height: 1.6,
      color: 0x66503b, segments: 5
    },
    bucket: {
      x: x + 0.49, y: y + 0.86, z,
      radiusBottom: 0.3, radiusTop: 0.35, height: 0.49,
      color: 0x97613a, segments: 8
    },
    collision: { x, z, radius: 1.89, top: y + 1.23 },
    bench: {
      seat: {
        x: bench.x, y: y + 0.52, z: bench.z,
        width: 2.52, height: 0.14, depth: 0.68, color: 0xb7783c
      },
      back: {
        x: bench.x, y: y + 1.13, z: bench.z - 0.35,
        width: 2.52, height: 0.44, depth: 0.12, color: 0xb7783c
      },
      supports: [-1, 1].map(side => ({
        x: bench.x + side * 0.99, y: y + 0.33, z: bench.z,
        width: 0.13, height: 0.64, depth: 0.44, color: 0x744b2a
      })),
      collision: {
        x: bench.x, z: bench.z,
        width: 2.52, depth: 0.68, top: y + 0.58
      }
    },
    lantern,
    herb
  };
}
