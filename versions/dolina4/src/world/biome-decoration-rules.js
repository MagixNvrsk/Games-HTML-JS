/**
 * Soft, deterministic placement preferences for Dolina 4 natural decoration.
 * Probabilities bias candidate acceptance; they never replace terrain/keep-out
 * validity checks and the planner has an unbiased top-up fallback.
 */
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function createBiomeDecorationBias({ biome, noise, waterD }) {
  const patchField = (x, z) => noise(x * .021 + 41, z * .021 - 17);

  return (category) => (x, z) => {
    if ((category === 'tree' || category === 'bush') && biome === 1) {
      // The forest prefers broad, softly clustered patches.
      return .42 + .58 * clamp(patchField(x, z), 0, 1);
    }
    if ((category === 'tree' || category === 'bush') && (biome === 0 || biome === 5)) {
      // Meadows and orchards retain open gaps between groups.
      return .58 + .42 * (1 - clamp(patchField(x, z), 0, 1));
    }
    if (category === 'reed') {
      // Reeds favour the existing water-edge band, without widening it.
      const edgeDistance = Math.abs(waterD(x, z));
      return .35 + .65 * (1 - clamp(edgeDistance / 2.4, 0, 1));
    }
    if (category === 'flower' && biome !== 3 && biome !== 4) {
      // Flowers gently favour moist margins; the original soil/noise masks
      // remain authoritative and the preference is deliberately subtle.
      const edgeDistance = Math.max(0, waterD(x, z));
      return .72 + .28 * (1 - clamp(edgeDistance / 8, 0, 1));
    }
    return 1;
  };
}
