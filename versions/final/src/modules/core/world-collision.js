// Collision checks for world-space obstacles, independent of gameplay state.
export function isWorldPositionBlocked(x, z, y, blocks, radius) {
  for (const block of blocks) {
    if (y >= block.top - 0.08 || (block.enabled && !block.enabled())) continue;

    const dx = Math.abs(x - block.x);
    const dz = Math.abs(z - block.z);
    if (block.r) {
      const extent = block.r + radius;
      if (dx < extent && dz < extent && dx * dx + dz * dz < extent ** 2) return true;
    } else if (dx < block.w + radius && dz < block.d + radius) {
      return true;
    }
  }
  return false;
}
