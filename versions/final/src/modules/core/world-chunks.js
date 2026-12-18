/** Calculate the stable world-space descriptor for a renderer chunk. */
export function createChunkDescriptor(x, z, detail = false, size = 24) {
  const column = Math.floor(x / size);
  const row = Math.floor(z / size);
  return {
    key: column + ',' + row + ',' + (detail ? 1 : 0),
    x: column * size + size / 2,
    z: row * size + size / 2,
    detail
  };
}
