import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { turnCamera } from "../src/lib/view.js";

const looking = (position) => position.clone().negate().normalize();
const near = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-6, `expected ${actual} ≈ ${expected}`);

test("yaw turns right from the front to +X and keeps the distance", () => {
  const position = turnCamera(new Vector3(0, 0, 0.01), Math.PI / 2, 0);
  near(looking(position).x, 1);
  near(position.length(), 0.01);
});

test("pitch looks up by the same angle at every heading", () => {
  for (const yaw of [0, Math.PI / 2, Math.PI, 4]) {
    const position = turnCamera(new Vector3(0, 0, 0.01), yaw, 0);
    near(looking(turnCamera(position, 0, 0.4)).y, Math.sin(0.4));
  }
});

test("pitch stops before the pole", () => {
  const position = turnCamera(new Vector3(0, 0, 0.01), 0, 10);
  assert.ok(looking(position).y < 1);
  assert.ok(looking(position).y > 0.999);
});
