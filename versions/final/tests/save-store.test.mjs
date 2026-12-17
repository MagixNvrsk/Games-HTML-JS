import test from 'node:test';
import assert from 'node:assert/strict';
import { createSaveStore } from '../src/modules/core/save-store.js';

function memoryStorage(initial = null) {
  let value = initial;
  return {
    getItem(key) { return value; },
    setItem(key, next) { value = next; }
  };
}

test('reads a valid saved game', () => {
  const storage = memoryStorage(JSON.stringify({ version: 4, levels: Array(12).fill({}) }));
  const store = createSaveStore({
    getStorage: () => storage,
    key: 'save',
    validate: value => value?.version === 4 && value.levels?.length === 12
  });
  assert.equal(store.read(() => ({ fresh: true })).version, 4);
  assert.equal(store.available, true);
});

test('uses defaults when saved data is invalid', () => {
  const store = createSaveStore({
    getStorage: () => memoryStorage('{broken'),
    key: 'save',
    validate: () => true
  });
  assert.deepEqual(store.read(() => ({ fresh: true })), { fresh: true });
  assert.equal(store.available, false);
});

test('writes and reads a value', () => {
  const storage = memoryStorage();
  const store = createSaveStore({
    getStorage: () => storage,
    key: 'save',
    validate: value => value?.version === 4
  });
  assert.equal(store.write({ version: 4 }), true);
  assert.deepEqual(store.read(() => null), { version: 4 });
  assert.equal(store.available, true);
});

test('handles unavailable storage without throwing', () => {
  const store = createSaveStore({
    getStorage: () => { throw new Error('blocked'); },
    key: 'save',
    validate: () => true
  });
  assert.deepEqual(store.read(() => ({ fresh: true })), { fresh: true });
  assert.equal(store.write({ version: 4 }), false);
  assert.equal(store.available, false);
});


import { SAVE_KEY, createBlankLevel, isCompatibleSave } from '../src/modules/core/save-schema.js';

test('save schema creates a fresh level with expected defaults', () => {
  const level = createBlankLevel();
  assert.equal(SAVE_KEY, 'valleys.dawn.letters.v4');
  assert.equal(level.hp, 3);
  assert.equal(level.food, 2);
  assert.equal(level.started, false);
  assert.equal(level.pos, null);
});

test('save schema accepts only version 4 with twelve levels', () => {
  assert.equal(isCompatibleSave({ version: 4, levels: Array(12).fill({}) }), true);
  assert.equal(isCompatibleSave({ version: 3, levels: Array(12).fill({}) }), false);
  assert.equal(isCompatibleSave({ version: 4, levels: Array(11).fill({}) }), false);
  assert.equal(isCompatibleSave(null), false);
});
