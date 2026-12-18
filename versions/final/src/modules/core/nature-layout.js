// Pure procedural placement planner for vegetation and decorative landmarks.
// Rendering stays in 04-world.js. All random draws happen here in legacy order.
export function createNatureLayout({
  level, mobile, webgl, random, freeSpace, ground, roadData,
  riverCenter, lake, pads, palette, mirror
}) {
  const trees = [], shrubs = [], vegetation = [], bushes = [], flowers = [];
  const specialTrees = [], specialStructures = [], landmarks = [];
  const count = (level === 1 ? 670 : level === 3 || level === 7 ? 246 : 430)
    * (mobile ? .73 : 1) * (webgl ? 1 : .44);

  for (let i = 0; i < count; i++) {
    const x = random() * 221 - 110, z = random() * 221 - 110;
    if (!freeSpace(x, z, 2.1)) continue;
    const y = ground(x, z), scale = .69 + random() * .88;
    if (level === 3 && random() < .48) {
      const item = {
        type: 'shrub', x, y, z, scale,
        sproutHeights: [-1, 1].map(() => (.6 + random()) * scale)
      };
      shrubs.push(item);
      vegetation.push(item);
    } else {
      let kind = palette[9];
      if (level === 1 && random() < .22) kind = 'oak';
      let crystalHeights = null;
      if (kind === 'crystal') {
        crystalHeights = [6 * scale];
        for (let j = 1; j < 5; j++) crystalHeights.push((2 + random() * 2) * scale);
      }
      const item = { type: 'tree', x, y, z, scale, kind, crystalHeights };
      trees.push(item);
      vegetation.push(item);
    }
  }

  for (let i = 0; i < (webgl ? 680 : 210); i++) {
    const x = random() * 209 - 104, z = random() * 209 - 104;
    if (!freeSpace(x, z, .5)) continue;
    const y = ground(x, z), scale = .35 + random() * 1.35;
    if (random() < .42) {
      const heightScale = .48 + random() * .37;
      bushes.push({ x, y, z, scale, heightScale, berry: true });
    } else {
      bushes.push({ x, y, z, scale, berry: false });
    }
  }

  const amount = (webgl ? (mobile ? 5100 : 10000) : 1200)
    * (level === 3 || level === 4 ? .4 : 1);
  const flowerColors = [0xffcd3d, 0xfff1ce, 0xef7956, 0xf398a4, 0x8e76c8, 0x79bde9];
  for (let i = 0; i < amount; i++) {
    const x = random() * 211 - 105, z = random() * 211 - 105;
    const road = roadData(x, z);
    if (road.d < road.w * .54 || Math.abs(z - riverCenter(x)) < 5
      || Math.hypot(x - lake.x, (z - lake.z) * 1.2) < lake.r) continue;
    let skip = false;
    for (const pad of pads) {
      if ((x - pad.x) ** 2 + (z - pad.z) ** 2 < (pad.r * .63) ** 2) {
        skip = true;
        break;
      }
    }
    if (skip) continue;
    const y = ground(x, z), scale = .38 + random() * 1.1;
    if (random() < (level === 6 ? .63 : .17)) {
      flowers.push({
        type: 'flower', x, y, z, scale,
        color: level === 6 ? (i % 2 ? 0xb59ae6 : 0x8861b8) : flowerColors[i % 6]
      });
    } else {
      const blades = [];
      for (let j = 0; j < 3; j++) {
        const angle = random() * Math.PI * 2, length = (.28 + random() * .4) * scale;
        const light = .78 + random() * .31;
        blades.push({ angle, length, light });
      }
      flowers.push({ type: 'grass', x, y, z, scale, blades, color: i % 2 ? palette[1] : palette[0] });
    }
  }

  if (level === 9) {
    for (let i = 0; i < 14; i++) {
      const x = random() * 180 - 90, z = random() * 180 - 90;
      const y = 19 + random() * 23, width = 5 + random() * 6;
      specialTrees.push({ x, y, z, width, scale: .74, kind: 'cherry' });
    }
  }

  if (level === 8 || level === 10 || level === 11) {
    for (let i = 0; i < 36; i++) {
      const x = random() * 195 - 97, z = random() * 195 - 97;
      if (!freeSpace(x, z, 3)) continue;
      const y = ground(x, z);
      specialStructures.push({
        x, y, z,
        height: level === 11 ? null : 2 + random() * 5,
        kind: level === 11 ? 'arch' : 'pillar'
      });
    }
  }

  for (let i = 0; i < 4; i++) {
    const x = mirror * (62 + i * 8), z = -28 - i * 4;
    landmarks.push({ x, z, height: 4 + i % 2 * 1.5 });
  }

  return { trees, shrubs, vegetation, bushes, flowers, specialTrees, specialStructures, landmarks };
}
