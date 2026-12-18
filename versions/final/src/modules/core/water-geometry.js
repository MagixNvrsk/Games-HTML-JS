/** Deterministic river profile and water-clearance calculations. */
export function getRiverCenterZ(x) {
  return -61 + Math.sin(x * 0.062) * 3.5;
}

/**
 * Return whether a point is inside the reserved river or lake clearance.
 * The caller supplies the original margins so gameplay placement policy
 * remains owned by the world runtime.
 */
export function isWaterClearanceBlocked(x, z, riverCenterZ, lake, riverClearance, lakeClearance) {
  return Math.abs(z - riverCenterZ) < riverClearance ||
    Math.hypot(x - lake.x, (z - lake.z) * 1.2) < lake.r + lakeClearance;
}
