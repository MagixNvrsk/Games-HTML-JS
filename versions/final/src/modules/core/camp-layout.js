// Pure coordinate descriptors for the campfire decoration; interaction and rendering stay in the world runtime.
export function createCampLayout({ site }) {
  if (!site || !['x', 'y', 'z'].every(key => Number.isFinite(site[key]))) {
    throw new TypeError('site must contain finite x, y and z coordinates');
  }
  const { x, y, z } = site;
  return {
    center: { x, y, z },
    ring: Array.from({ length: 10 }, (_, i) => {
      const angle = i * Math.PI * 2 / 10;
      return { x: x + Math.cos(angle) * 1.06, y: y + .16, z: z + Math.sin(angle) * 1.06 };
    }),
    logs: Array.from({ length: 3 }, (_, j) => ({ x, y: y + .14 + j * .11, z, rotation: j * 1.1 })),
    seats: [-1, 1].map(side => ({ x: x + side * 2.54, y: y + .35, z }))
  };
}
