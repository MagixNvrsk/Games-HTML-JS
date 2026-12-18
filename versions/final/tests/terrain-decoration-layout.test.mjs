import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerrainDecorationLayout } from '../src/modules/core/terrain-decoration-layout.js';

function fixture(level = 1) {
  let draws = 0;
  const random = () => { draws++; return ((draws * 53) % 991) / 991; };
  const lake = { x: 12, z: -24, r: 18 };
  const layout = createTerrainDecorationLayout({
    level, random, lake, riverCenter: x => 7 + Math.sin(x * .03) * 2,
    bridgeY: 3.2, palette: [0,1,2,3,4,5,6,7,8,9],
    blend: (a, b, t) => ({ a, b, t })
  });
  return { layout, draws, lake };
}

test('terrain decoration planner emits stable mountain and river descriptor counts', () => {
  const a = fixture(), b = fixture();
  assert.deepEqual(a.layout, b.layout);
  assert.equal(a.layout.mountains.length, 42);
  assert.equal(a.layout.river.length, 80);
  assert.equal(a.layout.lakeRipples.length, 115);
  assert.equal(a.layout.boats.length, 2);
  assert.equal(a.draws, 42 * 5 + 80 * 10 + 115 * 4 + 2 * 2);
});

test('level seven retains seven boats and mountain cap distribution', () => {
  const { layout } = fixture(7);
  assert.equal(layout.boats.length, 7);
  assert.deepEqual(layout.mountains.filter(item => item.i % 4 === 0).map(item => item.capColor),
    layout.mountains.filter(item => item.i % 4 === 0).map(() => 0xe7e8d9));
});

test('water marks and ripples stay inside their original placement ranges', () => {
  const { layout, lake } = fixture();
  for (const segment of layout.river) {
    assert.equal(segment.marks.length, 3);
    assert.ok(segment.marks.every(mark => mark.x >= segment.x && mark.x <= segment.x + 3));
    assert.ok(segment.marks.every(mark => Math.abs(mark.z - segment.z) <= 4));
  }
  assert.ok(layout.lakeRipples.every(ripple => ripple.radius >= 0 && ripple.radius <= lake.r));
  assert.ok(layout.lakeRipples.every(ripple => ripple.angle >= 0 && ripple.angle < Math.PI * 2));
  assert.ok(layout.lakeRipples.every(ripple => ripple.thickness >= .045 && ripple.thickness < .125));
});

test('terrain decoration planner does not mutate lake or preserve deterministic bridge height', () => {
  const { layout, lake } = fixture();
  assert.deepEqual(lake, { x: 12, z: -24, r: 18 });
  assert.equal(layout.bridgeY, 3.2);
});
