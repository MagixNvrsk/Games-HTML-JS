import { planEvenPlacements } from './decoration-placement.js';

/**
 * Creates the shared chunk-level decoration scatter function.
 * Keeps spacing, occupancy checks and reservation in one place so each
 * decoration family uses the same placement rules.
 */
export function createDecorationScatter({ field, x0, z0, size }) {
  return (count, random, valid, variantCount = 1, clearance = 0, reserveRadius = 0, candidateBias) => {
    const side = Math.max(1, Math.ceil(Math.sqrt(Math.max(0, count))));
    const points = planEvenPlacements({
      count,
      random,
      x0,
      z0,
      size,
      isValid: (x, z) => field.isClear(x, z, clearance) && valid(x, z),
      minDistance: (size / side) * .18,
      variantCount,
      candidateBias
    });
    field.reserve(points, reserveRadius);
    return points;
  };
}
