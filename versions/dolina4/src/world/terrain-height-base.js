import { mix, smooth } from '../core/math.js';

// Creates base terrain samplers while reading the active biome dynamically.
export function createTerrainBase({ getBiome, biomes, noise }) {
  const edgeK = (x, z) => smooth(150, 215, Math.max(Math.abs(x), Math.abs(z)));
  const rawHeight = (x, z) => {
    const biome = getBiome();
    const B = biomes[biome];
    const a = noise(x * .0105, z * .0105);
    const b = noise(x * .029 + 80, z * .029 + 35);
    const c = noise(x * .068 - 20, z * .068 + 90);
    const d = noise(x * .17 + 5, z * .17 - 9);
    let h = 1.5 + B.amp * (a * .74 + b * .24) + c * 1.25 + d * .34;
    if (biome === 2) h = mix(h, Math.floor(h / 4) * 4 + smooth(.62, .95, (h / 4) % 1) * 4, .4);
    if (biome === 3) h += Math.sin(x * .05 + z * .022) * 1.4;
    return h + edgeK(x, z) * 14;
  };
  return { edgeK, rawHeight };
}
