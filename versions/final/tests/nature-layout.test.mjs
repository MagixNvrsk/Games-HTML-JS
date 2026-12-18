import test from 'node:test';
import assert from 'node:assert/strict';
import { createNatureLayout } from '../src/modules/core/nature-layout.js';

function fixture({ level = 1, webgl = false, mobile = false, values = [], constant = null, treeKind = 'oak' } = {}) {
  let index = 0;
  const calls = [];
  const random = () => {
    calls.push(index);
    if (constant !== null) { index++; return constant; }
    return values.length ? values[index++ % values.length] : ((index++ * 37) % 997) / 997;
  };
  const layout = createNatureLayout({
    level, mobile, webgl, random,
    freeSpace: () => true,
    ground: (x, z) => x * .01 + z * .02,
    roadData: () => ({ d: 100, w: 1 }),
    riverCenter: () => -1000,
    lake: { x: 1000, z: 1000, r: 1 },
    pads: [],
    palette: ['#1', '#2', '#3', '#4', '#5', '#6', '#7', '#8', '#9', treeKind],
    mirror: 1
  });
  return { layout, draws: index };
}

test('nature planner emits stable descriptor counts and preserves seeded sequence', () => {
  const a = fixture({ level: 1 });
  const b = fixture({ level: 1 });
  assert.deepEqual(a.layout, b.layout);
  assert.equal(a.layout.trees.length, 295);
  assert.equal(a.layout.vegetation.length, 295);
  assert.equal(a.layout.bushes.length, 210);
  assert.equal(a.layout.flowers.length, 1200);
  assert.equal(a.layout.landmarks.length, 4);
  assert.equal(a.draws, b.draws);
  for (const patch of a.layout.flowers.filter(item => item.type === 'grass')) {
    assert.equal(patch.blades.length, 3);
    assert.ok(patch.blades.every(blade => blade.angle >= 0 && blade.angle < Math.PI * 2));
  }
});

test('legacy level-one random draw count is unchanged', () => {
  const { draws } = fixture({ level: 1, constant: .9 });
  assert.equal(draws, 17620);
});

test('level three shrub branch keeps its conditional random draw order', () => {
  const { layout } = fixture({ level: 3, values: [.1] });
  assert.equal(layout.shrubs.length, 109);
  assert.equal(layout.trees.length, 0);
  assert.equal(layout.shrubs[0].sproutHeights.length, 2);
});

test('crystal tree variations are fully planned, without renderer-side random calls', () => {
  const { layout } = fixture({ level: 2, treeKind: 'crystal' });
  assert.ok(layout.trees.every(tree => tree.kind === 'crystal' && tree.crystalHeights.length === 5));
  assert.ok(layout.trees.every(tree => tree.crystalHeights.every(Number.isFinite)));
});

test('special level structures and mirrored landmarks are represented as data', () => {
  const { layout } = fixture({ level: 11 });
  assert.equal(layout.specialStructures.length, 36);
  assert.ok(layout.specialStructures.every(item => item.kind === 'arch' && item.height === null));
  assert.deepEqual(layout.landmarks.map(item => item.x), [62, 70, 78, 86]);
});
