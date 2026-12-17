// Shared pure math helpers used by the game runtime.
export const PI = Math.PI;
export const TAU = PI * 2;
export const cos = Math.cos;
export const sin = Math.sin;
export const abs = Math.abs;
export const hypot = Math.hypot;

export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const mod = (x, n) => ((x % n) + n) % n;
export const diff = (a, b) => mod(a - b + PI, TAU) - PI;
