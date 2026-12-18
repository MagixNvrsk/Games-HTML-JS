// Deterministic spatial layout for a Dolina level: sites, roads and lake placement.
// The caller owns the seeded RNG; this module preserves its exact call order.
export function createWorldLayout({ level, random, bridgeY = 1.8 }) {
  if (!Number.isInteger(level) || level < 0) {
    throw new TypeError('level must be a non-negative integer');
  }
  if (typeof random !== 'function') {
    throw new TypeError('random must be a function');
  }

  const pads = [];
  const roads = [];
  const sites = {};
  const addSite = (id, x, z, r, y) => {
    const value = { id, x, z, r, y };
    pads.push(value);
    sites[id] = value;
    return value;
  };
  const addRoad = (a, b, w = 3.3) => {
    const x = b.x - a.x;
    const z = b.z - a.z;
    roads.push({ a, b, x, z, len: x * x + z * z || 1, w });
  };

  const j = () => random() * 7 - 3.5;
  const mirror = level === 0 ? 1 : (random() < 0.5 ? -1 : 1);
  const s = mirror;

  const start = addSite('start', 0, 68, 10, 5.8);
  const tower = addSite('tower', 0, 0, 10, 2.35);
  const mill = addSite('mill', s * (39 + j()), -21 + j(), 14, 3.6 + random() * 1.45);
  const well = addSite('well', -s * (36 + j()), -23 + j(), 10, 2.3 + random());
  const farm = addSite('farm', -s * (43 + j()), 35 + j(), 16, 3 + random());
  const grove = addSite('grove', s * (43 + j()), 39 + j(), 11, 2.9 + random());
  const house = addSite('house', -s * (20 + j() * 0.5), 10 + j(), 8, 3.1);
  const statues = addSite('statues', s * (21 + j() * 0.5), 15 + j(), 8, 3.6 + random());
  const stone = addSite('stone', -s * (14 + j() * 0.55), 45 + j(), 5.7, 4.25);
  const camp = addSite('camp', s * 13, 51, 6, 4.8);
  const gear = addSite('gear', (level >= 6 ? s : -s) * (16 + j()), -39 + j(), 7, 2.5);
  const north = addSite('north', 0, -73, 3.5, bridgeY);
  const south = addSite('south', 0, -49, 3.5, bridgeY);
  const shrine = addSite('shrine', -s * (34 + j()), -80 + j(), 8, 4.8);
  const gateSite = addSite('gate', level >= 6 ? Math.round(j() * 3) : 0, -98, 8, 3.25);
  const lake = { x: s * (level === 7 ? 65 : 70), z: 72, r: level === 7 ? 28 : 18 };

  addRoad({ x: 0, z: 107, y: 8 }, start, 5.4);
  addRoad(start, tower, 5.4);
  addRoad(tower, south, 5.4);
  addRoad(south, north, 5.3);
  addRoad(north, gateSite, 5.4);

  for (const q of [mill, well, farm, grove, house, statues, stone, camp, gear]) {
    const z = q.z + (q === mill ? 10 : q === farm || q === house ? 6 : q === statues ? 3 : 2);
    const y = z > 0
      ? tower.y + (start.y - tower.y) * (z / 68)
      : tower.y + (south.y - tower.y) * (-z / 49);
    const a = { x: 0, z, y };
    addRoad(a, { x: q.x, z, y: q.y }, q === mill || q === farm ? 3.8 : 3);
  }

  addRoad({ x: 0, z: -80, y: 2.3 }, shrine, 3.3);
  addRoad({ x: house.x, z: house.z + 6, y: house.y }, { x: farm.x, z: farm.z + 6, y: farm.y }, 2.8);
  addRoad({ x: statues.x, z: statues.z + 3, y: statues.y }, { x: grove.x, z: grove.z + 3, y: grove.y }, 2.8);
  addRoad({ x: camp.x, z: camp.z + 2, y: camp.y }, { x: grove.x, z: grove.z + 3, y: grove.y }, 2.6);
  addRoad({ x: stone.x, z: stone.z + 2, y: stone.y }, { x: farm.x, z: farm.z + 6, y: farm.y }, 2.7);
  addRoad({ x: grove.x, z: grove.z + 4, y: grove.y }, { x: lake.x - s * (lake.r + 5), z: lake.z, y: 2.7 }, 2.7);

  return { pads, roads, sites, lake, mirror, gateSite };
}
