/**
 * UV projection math for the supported lens types.
 *
 * Circle = { x, y, rx, ry } normalized to the source image:
 *  - x, y : circle center in image space (origin at the top-left, y grows down).
 *  - rx, ry: radii along the u and v axes, in UV units (0..1).
 *
 * Three.js UVs have their origin at the bottom-left (v grows up), so UVs are
 * written as v = 1 - y.
 */

// Full-sphere (360x180) fisheye stored in one disk
// (the disk covers 61.1% of the width and 80% of the height).
export const DEFAULT_FISHEYE = { x: 0.5, y: 0.5, rx: 0.6111, ry: 0.8 };

// 2:1 dual-fisheye image: front lens disk on the left, back lens disk on the
// right. Defaults describe the standard layout where each disk is inscribed in
// its half of the frame.
export const DEFAULT_DUAL = {
  circle1: { x: 0.25, y: 0.5, rx: 0.249, ry: 0.498 },
  circle2: { x: 0.75, y: 0.5, rx: 0.249, ry: 0.498 },
};

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

/**
 * Full-sphere fisheye: the +Y pole sits at the disk center and the -Y pole on
 * the disk rim. r = polar angle / PI  (0 at +Y, 1 at -Y).
 */
export function fisheyeUV(x, y, z, circle) {
  const r = Math.acos(clamp(y, -1, 1)) / Math.PI;
  const theta = Math.atan2(z, x);
  return [
    circle.x - circle.rx * r * Math.cos(theta),
    1 - circle.y + circle.ry * r * Math.sin(theta),
  ];
}

/**
 * Dual fisheye: the front hemisphere (-Z) maps into circle1 and the back
 * hemisphere (+Z) into circle2. The camera looks down -Z, so the center of the
 * screen samples the center of the front lens and the seam is the great circle
 * z = 0. Each disk uses an equidistant projection:
 * UV radius = polar angle / (PI / 2).
 */
export function dualFisheyeUV(x, y, z, circle1, circle2) {
  const front = z <= 0;
  const circle = front ? circle1 : circle2;
  const rho = Math.sqrt(x * x + y * y);
  const polar = Math.acos(clamp(front ? -z : z, -1, 1));
  const correction = rho === 0 ? 1 : (polar / rho) * (2 / Math.PI);
  return [
    (front ? x : -x) * circle.rx * correction + circle.x,
    (1 - circle.y) + y * circle.ry * correction,
  ];
}

/** Convert a circle from image pixels to the normalized projection format. */
export function normalizeCircle(cx, cy, radius, imageWidth, imageHeight) {
  return {
    x: cx / imageWidth,
    y: cy / imageHeight,
    rx: radius / imageWidth,
    ry: radius / imageHeight,
  };
}
