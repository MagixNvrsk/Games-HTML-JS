// Pure composition of procedural terrain and world-surface height adjustments.
const abs = Math.abs;
const hypot = Math.hypot;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function getGroundSurfaceHeight(x, z, {
  baseHeight,
  roadData,
  pads,
  riverCenterZ,
  lake
}) {
  let y = baseHeight(x, z);
  const road = roadData(x, z);
  if (road.d < road.w * 0.5 + 4.5) {
    y = mix(road.y, y, smooth(road.w * 0.5, road.w * 0.5 + 4.5, road.d));
  }
  for (const pad of pads) {
    const a = abs(x - pad.x);
    const b = abs(z - pad.z);
    if (a > pad.r + 6 || b > pad.r + 6) continue;
    y = mix(pad.y, y, smooth(pad.r, pad.r + 6, hypot(a, b)));
  }
  const riverDistance = abs(z - riverCenterZ(x));
  if (riverDistance < 9) {
    y = mix(-0.85, y, smooth(3.5, 9, riverDistance));
  }
  if (lake) {
    const lakeDistance = hypot(x - lake.x, (z - lake.z) * 1.2);
    if (lakeDistance < lake.r + 5) {
      y = mix(-1.1, y, smooth(lake.r - 2, lake.r + 5, lakeDistance));
    }
  }
  return y;
}
