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

// Degrees covered by one lens disk, from rim to rim.
export const DEFAULT_LENS_FOV = { fisheye: 360, dualfisheye: 180 };

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

/**
 * Single fisheye: the +Y pole sits at the disk center. With the default 360°
 * lens the -Y pole is on the disk rim. r = polar angle / (fov / 2).
 */
export function fisheyeUV(x, y, z, circle, fov = DEFAULT_LENS_FOV.fisheye) {
  const r = Math.acos(clamp(y, -1, 1)) / ((fov * Math.PI) / 360);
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
 * UV radius = polar angle / (fov / 2). `front` picks the lens explicitly for
 * points on the seam, which belong to both disks.
 */
export function dualFisheyeUV(x, y, z, circle1, circle2, options = {}) {
  const { front = z <= 0, fov = DEFAULT_LENS_FOV.dualfisheye } = options;
  const circle = front ? circle1 : circle2;
  const rho = Math.sqrt(x * x + y * y);
  const polar = Math.acos(clamp(front ? -z : z, -1, 1));
  const correction = rho === 0 ? 1 : (polar / rho) * (360 / (fov * Math.PI));
  return [
    (front ? x : -x) * circle.rx * correction + circle.x,
    (1 - circle.y) + y * circle.ry * correction,
  ];
}

/**
 * Inverse of dualFisheyeUV: the unit direction seen at (dx, dy) inside a lens
 * disk, where dx/dy are offsets from the disk center in disk radii (dy grows
 * up). Returns null outside the disk.
 */
export function dualFisheyeDirection(dx, dy, front) {
  const rho = Math.hypot(dx, dy);
  if (rho > 1) return null;
  const polar = (rho * Math.PI) / 2;
  const scale = rho === 0 ? 0 : Math.sin(polar) / rho;
  const z = Math.cos(polar);
  return front ? [dx * scale, dy * scale, -z] : [-dx * scale, dy * scale, z];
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
