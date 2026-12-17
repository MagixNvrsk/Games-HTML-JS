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
