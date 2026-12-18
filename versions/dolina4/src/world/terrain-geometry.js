import { clamp, mix } from '../core/math.js';

// Exact legacy road-segment projection and nearest-segment selection.
export function nearestRoad(x, z, roads) {
  let d = 1e9, y = 0, w = 4;
  for (const r of roads) {
    const dx = r.b.x - r.a.x, dz = r.b.z - r.a.z;
    const t = clamp(((x - r.a.x) * dx + (z - r.a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    const dd = Math.hypot(x - r.a.x - dx * t, z - r.a.z - dz * t);
    if (dd < d) { d = dd; y = mix(r.a.y, r.b.y, t); w = r.w; }
  }
  return { d, y, w };
}

// River centerline used by terrain, water and collision surfaces.
export function riverZ(x) {
  return -116 + Math.sin(x * .025) * 8;
}
