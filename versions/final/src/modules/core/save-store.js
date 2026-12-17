// Isolated persistence adapter. Game state and schema remain owned by the runtime.
export function createSaveStore({ getStorage, key, validate }) {
  let available = true;

  return {
    get available() {
      return available;
    },

    read(createDefault) {
      try {
        const storage = getStorage();
        const raw = storage.getItem(key);
        if (raw === null) return createDefault();
        const value = JSON.parse(raw);
        if (validate(value)) {
          available = true;
          return value;
        }
        return createDefault();
      } catch {
        available = false;
        return createDefault();
      }
    },

    write(value) {
      try {
        getStorage().setItem(key, JSON.stringify(value));
        available = true;
        return true;
      } catch {
        available = false;
        return false;
      }
    }
  };
}
