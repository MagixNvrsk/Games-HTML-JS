import test from 'node:test';
import assert from 'node:assert/strict';
import { createPuzzleLayout } from '../src/modules/core/puzzle-layout.js';

const sites = {
  stone: { x: 2, y: 1, z: 3 },
  statues: { x: 10, y: 2, z: 20 },
  gear: { x: -4, y: 3, z: 8 }
};

test('puzzle landmarks preserve stone bars, statue positions and interaction anchors', () => {
  const plan = createPuzzleLayout({ sites, level: 2 });
  assert.equal(plan.stone.runeBars.length, 3);
  assert.deepEqual(plan.stone.runeBars[0], { y: 2.35, z: 3.95, leftX: 2, rightX: 2.35 });
  assert.deepEqual(plan.statues.items.map(({ x, y, z, scale }) => ({ x, y, z, scale })), [
    { x: 5.4, y: 2, z: 20, scale: 1 },
    { x: 10, y: 2, z: 19.18, scale: 1.35 },
    { x: 14.6, y: 2, z: 20, scale: .72 }
  ]);
  assert.equal(plan.statues.items[1].interaction.x, 10);
  assert.ok(Math.abs(plan.statues.items[1].interaction.y - 3.18) < 1e-12);
  assert.equal(plan.statues.items[1].interaction.z, 19.18);
  assert.deepEqual(sites.statues, { x: 10, y: 2, z: 20 });
});

test('gear decoration layout follows level puzzle variant', () => {
  const chimes = createPuzzleLayout({ sites, level: 4 }).gear;
  assert.equal(chimes.chimes.length, 4);
  assert.equal(chimes.tiles.length, 0);
  assert.equal(chimes.chimes[0].x, -5.42);
  const tiles = createPuzzleLayout({ sites, level: 5 }).gear;
  assert.equal(tiles.chimes.length, 0);
  assert.equal(tiles.tiles.length, 9);
  assert.deepEqual(tiles.tiles[0], { x: -4.67, y: 4.81, z: 7.38, colorIndex: -2 });
});

test('planner rejects incomplete sites and invalid levels', () => {
  assert.throws(() => createPuzzleLayout({ sites: {}, level: 0 }), /sites\.stone/);
  assert.throws(() => createPuzzleLayout({ sites, level: -1 }), /level/);
});
