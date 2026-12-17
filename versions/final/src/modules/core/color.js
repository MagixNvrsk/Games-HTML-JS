import { clamp, mix } from './math.js';

/** Convert a packed 0xRRGGBB integer to normalized RGB channels. */
export function rgb(value) {
  return [(value >>> 16 & 255) / 255, (value >>> 8 & 255) / 255, (value & 255) / 255];
}

/** Format a packed color as a six-digit CSS hex string. */
export function hex(value) {
  return '#' + (value & 0xffffff).toString(16).padStart(6, '0');
}

/** Format normalized RGB channels as a CSS rgb() string. */
export function cssRGB(channels) {
  return `rgb(${channels.map(value => Math.round(clamp(value, 0, 1) * 255)).join(',')})`;
}

/** Blend two packed 0xRRGGBB colors, preserving the original bitwise rounding. */
export function blend(a, b, amount) {
  return ((mix(a >> 16 & 255, b >> 16 & 255, amount) | 0) << 16)
    | ((mix(a >> 8 & 255, b >> 8 & 255, amount) | 0) << 8)
    | (mix(a & 255, b & 255, amount) | 0);
}
