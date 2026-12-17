// Versioned save format shared by the runtime and persistence adapter.
export const SAVE_KEY = 'valleys.dawn.letters.v4';

export function createBlankLevel() {
  return {
    started: false, lam: 0, puz: 0, page: 0, coins: 0, pet: 0,
    hp: 3, food: 2, step: 0, met: false, fire: false, watch: false,
    done: false, reveal: false, doors: 0, time: 0, pos: null,
    vehicles: null, tries: 0
  };
}

export function isCompatibleSave(value) {
  return !!(
    value &&
    value.version === 4 &&
    Array.isArray(value.levels) &&
    value.levels.length === 12
  );
}
