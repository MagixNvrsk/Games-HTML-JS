import test from 'node:test';
import assert from 'node:assert/strict';
import { nearestRoad, riverZ } from '../src/world/terrain-geometry.js';

function legacyNearestRoad(x, z, roads) {
  let d = 1e9, y = 0, w = 4;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  for (const r of roads) {
    const dx = r.b.x - r.a.x, dz = r.b.z - r.a.z;
    const t = clamp(((x - r.a.x) * dx + (z - r.a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    const dd = Math.hypot(x - r.a.x - dx * t, z - r.a.z - dz * t);
    if (dd < d) { d = dd; y = mix(r.a.y, r.b.y, t); w = r.w; }
  }
  return { d, y, w };
}

test('nearest road matches the legacy segment projection and tie behavior', () => {
  const roads = [
    { a: { x: -10, z: 0, y: 2 }, b: { x: 10, z: 0, y: 6 }, w: 5.7 },
    { a: { x: 0, z: -10, y: 8 }, b: { x: 0, z: 10, y: 4 }, w: 3.4 },
    { a: { x: 3, z: 3, y: 1 }, b: { x: 3, z: 3, y: 1 }, w: 2 }
  ];
  for (const [x, z] of [[0, 2], [4, -3], [-15, 0], [3, 3], [40, 40]]) {
    assert.deepEqual(nearestRoad(x, z, roads), legacyNearestRoad(x, z, roads));
  }
  assert.deepEqual(nearestRoad(12, 9, []), { d: 1e9, y: 0, w: 4 });
});

test('river centerline preserves the original formula', () => {
  for (const x of [-178, -90, -1, 0, 1, 90, 178]) {
    assert.equal(riverZ(x), -116 + Math.sin(x * .025) * 8);
  }
});
