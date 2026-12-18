// Pure descriptor planner for distant terrain and water decorations.
// Every random draw is kept in the same order as the legacy buildTerrain().
export function createTerrainDecorationLayout({ level, random, lake, riverCenter, bridgeY, palette, blend }) {
  const mountains = [];
  for (let i = 0; i < 42; i++) {
    const angle = i * Math.PI * 2 / 42;
    const x = Math.cos(angle) * (133 + random() * 30);
    const z = Math.sin(angle) * (133 + random() * 30);
    const height = (level === 2 ? 25 : 12) + random() * 40;
    const width = 17 + random() * 21;
    const rotation = random();
    mountains.push({
      i, x, z, height, width, rotation,
      baseColor: blend(palette[4], 0x6b8494, .38),
      capColor: level === 2 || level === 4 || i % 4 === 0
        ? 0xe7e8d9 : blend(palette[4], 0xb0aea0, .4)
    });
  }

  const river = [];
  for (let x = -120; x < 120; x += 3) {
    const z = riverCenter(x), nextZ = riverCenter(x + 3);
    const light = .95 + random() * .08;
    const marks = [];
    for (let i = 0; i < 3; i++) {
      marks.push({
        x: x + random() * 3,
        z: z + (random() - .5) * 8,
        width: .4 + random() * 1.9
      });
    }
    river.push({ x, z, nextZ, light, marks });
  }

  const lakeRipples = [];
  for (let i = 0; i < 115; i++) {
    const angle = random() * Math.PI * 2;
    const radius = random() * lake.r;
    const width = .5 + random() * 2;
    const thickness = .045 + random() * .08;
    lakeRipples.push({ angle, radius, width, thickness });
  }

  const boats = [];
  const boatCount = level === 7 ? 7 : 2;
  for (let i = 0; i < boatCount; i++) {
    boats.push({
      i,
      x: lake.x + (random() - .5) * lake.r * 1.3,
      z: lake.z + (random() - .5) * lake.r * .96
    });
  }

  return { mountains, river, lakeRipples, boats, bridgeY };
}
