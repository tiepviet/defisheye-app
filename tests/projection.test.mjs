import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_DUAL,
  DEFAULT_FISHEYE,
  dualFisheyeDirection,
  dualFisheyeUV,
  fisheyeUV,
  normalizeCircle,
} from "../src/lib/projection.js";

const near = (actual, expected, epsilon = 1e-6) =>
  assert.ok(
    Math.abs(actual - expected) < epsilon,
    `expected ${actual} ≈ ${expected}`
  );

test("normalizeCircle keeps image-space coordinates (y grows down)", () => {
  const c = normalizeCircle(960, 480, 400, 1920, 960);
  near(c.x, 0.5);
  near(c.y, 0.5);
  near(c.rx, 400 / 1920);
  near(c.ry, 400 / 960);

  const offCenter = normalizeCircle(480, 240, 100, 1920, 960);
  near(offCenter.x, 0.25);
  near(offCenter.y, 0.25);
});

test("fisheye: the +Y pole sits at the disk center", () => {
  const [u, v] = fisheyeUV(0, 1, 0, DEFAULT_FISHEYE);
  near(u, 0.5);
  near(v, 0.5);
});

test("fisheye: the -Y pole sits on the disk rim", () => {
  const [u, v] = fisheyeUV(0, -1, 0, DEFAULT_FISHEYE);
  near(u, 0.5 - DEFAULT_FISHEYE.rx);
  near(v, 0.5);
});

test("fisheye: the equator sits halfway between center and rim", () => {
  const [uFront, vFront] = fisheyeUV(0, 0, -1, DEFAULT_FISHEYE);
  near(uFront, 0.5);
  near(vFront, 0.5 - DEFAULT_FISHEYE.ry * 0.5);

  const [uRight, vRight] = fisheyeUV(1, 0, 0, DEFAULT_FISHEYE);
  near(uRight, 0.5 - DEFAULT_FISHEYE.rx * 0.5);
  near(vRight, 0.5);
});

test("dual fisheye: front and back poles land at the center of their disk", () => {
  const [uFront, vFront] = dualFisheyeUV(
    0,
    0,
    -1,
    DEFAULT_DUAL.circle1,
    DEFAULT_DUAL.circle2
  );
  near(uFront, DEFAULT_DUAL.circle1.x);
  near(vFront, 1 - DEFAULT_DUAL.circle1.y);

  const [uBack, vBack] = dualFisheyeUV(
    0,
    0,
    1,
    DEFAULT_DUAL.circle1,
    DEFAULT_DUAL.circle2
  );
  near(uBack, DEFAULT_DUAL.circle2.x);
  near(vBack, 1 - DEFAULT_DUAL.circle2.y);
});

test("dual fisheye: the seam (z = 0) is the rim of each lens disk", () => {
  const c1 = { x: 0.25, y: 0.5, rx: 0.2, ry: 0.4 };
  const c2 = { x: 0.75, y: 0.5, rx: 0.2, ry: 0.4 };

  const [uFront, vFront] = dualFisheyeUV(1, 0, -1e-9, c1, c2);
  near(uFront, 0.45);
  near(vFront, 0.5);

  // The back lens is mounted rotated 180° about Y, so its u axis is mirrored.
  const [uBack, vBack] = dualFisheyeUV(1, 0, 1e-9, c1, c2);
  near(uBack, 0.55);
  near(vBack, 0.5);
});

test("dual fisheye: image up maps to the top of both disks", () => {
  const c1 = { x: 0.25, y: 0.5, rx: 0.2, ry: 0.4 };
  const c2 = { x: 0.75, y: 0.5, rx: 0.2, ry: 0.4 };

  const [u, v] = dualFisheyeUV(0, 1, -1e-9, c1, c2);
  near(u, 0.25);
  near(v, 0.9);
});

test("dual fisheye: UV radius scales with the polar angle", () => {
  const c1 = { x: 0.25, y: 0.5, rx: 0.2, ry: 0.4 };
  const c2 = { x: 0.75, y: 0.5, rx: 0.2, ry: 0.4 };
  const d = Math.SQRT1_2;

  const [u, v] = dualFisheyeUV(0, d, -d, c1, c2);
  near(u, 0.25);
  near(v, 0.5 + 0.2);
});

test("dual fisheye: direction and UV are inverse of each other", () => {
  const { circle1, circle2 } = DEFAULT_DUAL;
  for (const front of [true, false]) {
    const circle = front ? circle1 : circle2;
    for (const [dx, dy] of [[0, 0], [0.3, -0.6], [-0.7, 0.2]]) {
      const [u, v] = dualFisheyeUV(
        ...dualFisheyeDirection(dx, dy, front),
        circle1,
        circle2,
        { front }
      );
      near(u, circle.x + dx * circle.rx);
      near(v, 1 - circle.y + dy * circle.ry);
    }
  }
  assert.equal(dualFisheyeDirection(0.8, 0.8, true), null);
});

test("fisheye: a 180° lens puts the horizon on the disk rim", () => {
  const [u, v] = fisheyeUV(1, 0, 0, DEFAULT_FISHEYE, 180);
  near(u, 0.5 - DEFAULT_FISHEYE.rx);
  near(v, 0.5);
});
