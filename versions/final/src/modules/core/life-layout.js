// Pure placement planner for ambient sheep and collectible sparks.
export function createLifeLayout({ sites, roads, random, floorY, ground, blocked }) {
  const creatures = [];
  const coins = [];

  for (let i = 0; i < 9; i++) {
    const site = i < 4 ? sites.farm : i < 7 ? sites.grove : sites.house;
    const x = site.x + (i % 2 ? 1 : -1) * (6 + random() * 8);
    const z = site.z + 8 + random() * 6;
    creatures.push({
      x, z, y: floorY(x, z), hx: x, hz: z,
      phase: random() * Math.PI * 2, i, angle: 0
    });
  }

  for (let i = 0; i < 29; i++) {
    const road = roads[i % roads.length];
    const t = .17 + random() * .66;
    const x = road.a.x + road.x * t + (random() - .5) * 2;
    const z = road.a.z + road.z * t + (random() - .5) * 2;
    if (blocked(x, z, ground(x, z))) continue;
    coins.push({ x, y: floorY(x, z) + .65, z, i });
  }

  return { creatures, coins };
}
