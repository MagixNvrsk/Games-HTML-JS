// Pure terrain surface color sampler. All world-dependent inputs are explicit.
import { abs, hypot, clamp, smooth } from './math.js';
import { blend } from './color.js';

export function getTerrainColor(x, z, y, {
  noise,
  roadData,
  pads,
  level,
  palette
}) {
  let n = noise(x * 0.043, z * 0.043);
  let color = blend(palette[0], palette[1], clamp(n * 0.83 + 0.12, 0, 1));
  const road = roadData(x, z);
  if (road.d < road.w / 2 + 1.6) {
    color = blend(color, palette[5], 1 - smooth(road.w / 2 - 0.6, road.w / 2 + 1.4, road.d));
  }
  for (const pad of pads) {
    const a = x - pad.x;
    const b = z - pad.z;
    if (abs(a) > pad.r || abs(b) > pad.r) continue;
    const distance = hypot(a, b);
    if (distance < pad.r * 0.83) {
      color = blend(color, palette[5], (1 - smooth(0, pad.r, distance)) * 0.36);
    }
  }
  if (y < 1.4) color = blend(color, level === 4 ? 0xe6f4fc : 0xdfc68d, 0.66);
  if (y > 8.4) color = blend(color, palette[4], smooth(8.4, 17, y) * 0.75);
  return color;
}
