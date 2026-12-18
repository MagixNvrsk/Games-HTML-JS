// Deterministic terrain grid sampling, separated from renderer batching and GPU work.
import { clamp } from './math.js';

export function createTerrainGridSampler({
  step,
  sampleHeight,
  sampleColor,
  hash2
}) {
  const cache = new Map();

  function vertex(x, z) {
    const key = (x + 200) * 1024 + z + 200;
    if (!cache.has(key)) cache.set(key, [x, sampleHeight(x, z), z]);
    return cache.get(key);
  }

  function cell(x, z) {
    const a = vertex(x, z);
    const b = vertex(x + step, z);
    const c = vertex(x, z + step);
    const d = vertex(x + step, z + step);
    const color = sampleColor(x + step * 0.5, z + step * 0.5, a[1]);
    const slopeLight = clamp(
      0.96 + (b[1] - a[1]) * 0.07 - (c[1] - a[1]) * 0.055,
      0.67,
      1.19
    );
    return {
      a, b, c, d, color,
      lightA: slopeLight * (0.96 + hash2(x, z) * 0.08),
      lightB: slopeLight * (0.96 + hash2(x, z, 9) * 0.08)
    };
  }

  return { vertex, cell };
}
