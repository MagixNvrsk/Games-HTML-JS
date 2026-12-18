/** Deterministic stratified placement with bounded random top-up. */
export function planEvenPlacements({ count, random, x0, z0, size, isValid, maxAttempts, variantCount = 1 }) {
  const target = Math.max(0, Math.floor(count));
  if (!target) return [];
  const side = Math.max(1, Math.ceil(Math.sqrt(target)));
  const cells = Array.from({ length: side * side }, (_, i) => i);
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  const placed = [];
  const tryPoint = (x, z) => {
    if (isValid(x, z)) placed.push({ x, z });
  };
  for (const cell of cells) {
    if (placed.length >= target) break;
    const cx = cell % side, cz = Math.floor(cell / side);
    const cellSize = size / side;
    tryPoint(x0 + (cx + random()) * cellSize, z0 + (cz + random()) * cellSize);
  }
  const limit = maxAttempts ?? Math.max(200, target * 80);
  for (let attempt = 0; placed.length < target && attempt < limit; attempt++) {
    tryPoint(x0 + random() * size, z0 + random() * size);
  }
  const variants = Math.max(1, Math.floor(variantCount));
  const assignments = Array.from({ length: placed.length }, (_, i) => i % variants);
  for (let i = assignments.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [assignments[i], assignments[j]] = [assignments[j], assignments[i]];
  }
  return placed.map((point, i) => ({ ...point, variantIndex: assignments[i] }));
}
