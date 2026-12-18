// Pure spatial descriptors for puzzle landmarks. Rendering and puzzle state stay in the world runtime.
export function createPuzzleLayout({ sites, level }) {
  if (!sites || typeof sites !== 'object') throw new TypeError('sites must be an object');
  if (!Number.isInteger(level) || level < 0) throw new TypeError('level must be a non-negative integer');
  for (const id of ['stone', 'statues', 'gear']) {
    const site = sites[id];
    if (!site || !['x', 'y', 'z'].every(key => Number.isFinite(site[key]))) {
      throw new TypeError(`sites.${id} must contain finite x, y and z coordinates`);
    }
  }
  const { stone, statues, gear } = sites;
  const statueScales = level === 2 ? [1, 1.35, .72] : [1, 1, 1];
  const statueItems = Array.from({ length: 3 }, (_, i) => {
    const scale = statueScales[i];
    return {
      index: i,
      x: statues.x + (i - 1) * 4.6,
      y: statues.y,
      z: statues.z - (i === 1 ? .82 : 0),
      scale,
      interaction: { x: statues.x + (i - 1) * 4.6, y: statues.y + 1.18, z: statues.z - (i === 1 ? .82 : 0) }
    };
  });
  const gearSupports = [-1, 1].map(side => ({ x: gear.x + side * 2.1, y: gear.y + .3, z: gear.z }));
  const gearTiles = [];
  const gearChimes = [];
  if (level % 4 === 0) {
    for (let j = 0; j < 4; j++) {
      const x = gear.x - 1.42 + j * .96;
      const y = gear.y + 2.57 - j * .12;
      gearChimes.push({ x, y, stemHeight: gear.y + 3.65 - y - .56 });
    }
  } else {
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      gearTiles.push({ x: gear.x + j * .67, y: gear.y + 2.43 + k * .62, z: gear.z, colorIndex: j + k });
    }
  }
  return {
    stone: {
      center: { x: stone.x, y: stone.y, z: stone.z },
      runeBars: Array.from({ length: 3 }, (_, i) => ({ y: stone.y + 1.35 + i * .65, z: stone.z + .95, leftX: stone.x, rightX: stone.x + .35 }))
    },
    statues: { center: { x: statues.x, y: statues.y, z: statues.z }, items: statueItems },
    gear: {
      center: { x: gear.x, y: gear.y, z: gear.z },
      supports: gearSupports,
      header: { x: gear.x, y: gear.y + 3.66, z: gear.z },
      chimes: gearChimes,
      tiles: gearTiles
    }
  };
}
