import test from 'node:test';
import assert from 'node:assert/strict';
import { createLifeLayout } from '../src/modules/core/life-layout.js';

function fixture({ blocked = () => false } = {}) {
  let draws = 0;
  const random = () => { draws++; return ((draws * 37) % 997) / 997; };
  const sites = {
    farm: { x: 10, z: 20 },
    grove: { x: -30, z: 40 },
    house: { x: 50, z: -60 }
  };
  const roads = Array.from({ length: 3 }, (_, i) => ({
    a: { x: i * 10, z: i * -5 }, x: 12 + i, z: -8 - i
  }));
  const sourceSnapshot = structuredClone({ sites, roads });
  const layout = createLifeLayout({
    sites, roads, random,
    floorY: (x, z) => x * .01 + z * .02,
    ground: (x, z) => x * .03 + z * .04,
    blocked
  });
  return { layout, draws, sites, roads, sourceSnapshot };
}

test('life planner places nine sheep and preserves their legacy fields', () => {
  const { layout } = fixture();
  assert.equal(layout.creatures.length, 9);
  assert.deepEqual(layout.creatures.map(item => item.i), [0,1,2,3,4,5,6,7,8]);
  for (const sheep of layout.creatures) {
    assert.equal(sheep.hx, sheep.x);
    assert.equal(sheep.hz, sheep.z);
    assert.equal(sheep.angle, 0);
    assert.ok(sheep.phase >= 0 && sheep.phase < Math.PI * 2);
    assert.equal(sheep.y, sheep.x * .01 + sheep.z * .02);
  }
});

test('life planner lays out road collectibles with the same deterministic sequence', () => {
  const first = fixture(), second = fixture();
  assert.deepEqual(first.layout, second.layout);
  assert.equal(first.layout.coins.length, 29);
  assert.equal(first.draws, 114);
  assert.deepEqual(first.layout.coins.map(item => item.i), Array.from({length:29},(_,i)=>i));
});

test('blocked coin positions are filtered after consuming all three placement draws', () => {
  const { layout, draws } = fixture({ blocked: (_x, _z, y) => y > .1 });
  assert.ok(layout.coins.length < 29);
  assert.equal(draws, 114);
});

test('life planner does not mutate source site or road coordinates', () => {
  const { sites, roads, sourceSnapshot } = fixture();
  assert.deepEqual({ sites, roads }, sourceSnapshot);
});
