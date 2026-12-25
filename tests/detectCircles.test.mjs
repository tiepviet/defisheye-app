import assert from "node:assert/strict";
import test from "node:test";
import { detectCircles } from "../src/lib/detectCircles.js";

function makeImage(width, height, draw) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) data[i * 4 + 3] = 255;

  const fillCircle = (cx, cy, radius, value) => {
    for (let y = Math.max(0, cy - radius); y <= Math.min(height - 1, cy + radius); y += 1) {
      for (let x = Math.max(0, cx - radius); x <= Math.min(width - 1, cx + radius); x += 1) {
        if ((x - cx) ** 2 + (y - cy) ** 2 <= radius * radius) {
          const index = (y * width + x) * 4;
          data[index] = value;
          data[index + 1] = value;
          data[index + 2] = value;
        }
      }
    }
  };

  draw({ fillCircle });
  return { data, width, height };
}

const near = (actual, expected, tolerance, label) =>
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${label}: expected ${actual} ≈ ${expected} (±${tolerance})`
  );

test("detects two disks in a 2:1 dual-fisheye frame", () => {
  const image = makeImage(240, 120, ({ fillCircle }) => {
    fillCircle(60, 60, 50, 180);
    fillCircle(180, 60, 50, 180);
  });

  const circles = detectCircles(image, { count: 2 });
  assert.equal(circles.length, 2);

  near(circles[0].x, 60, 2, "circle 1 x");
  near(circles[0].y, 60, 2, "circle 1 y");
  near(circles[0].r, 50, 2, "circle 1 r");
  near(circles[1].x, 180, 2, "circle 2 x");
  near(circles[1].y, 60, 2, "circle 2 y");
  near(circles[1].r, 50, 2, "circle 2 r");
  assert.ok(circles.every((circle) => circle.confidence > 0.8));
});

test("detects a single off-center disk", () => {
  const image = makeImage(200, 200, ({ fillCircle }) => {
    fillCircle(80, 110, 70, 160);
  });

  const [circle] = detectCircles(image, { count: 1 });
  assert.ok(circle);
  near(circle.x, 80, 3, "x");
  near(circle.y, 110, 3, "y");
  near(circle.r, 70, 3, "r");
});

test("returns no circles for a black frame", () => {
  const image = makeImage(160, 80, () => {});
  assert.deepEqual(detectCircles(image, { count: 2 }), []);
});

test("detects a disk inscribed in a square frame", () => {
  const image = makeImage(200, 200, ({ fillCircle }) => {
    fillCircle(100, 100, 100, 180);
  });

  const [circle] = detectCircles(image, { count: 1 });
  assert.ok(circle);
  near(circle.x, 100, 3, "x");
  near(circle.y, 100, 3, "y");
  near(circle.r, 100, 3, "r");
});

test("keeps the detected disk when the other half is empty", () => {
  const image = makeImage(240, 120, ({ fillCircle }) => {
    fillCircle(60, 60, 45, 200);
  });

  const circles = detectCircles(image, { count: 2 });
  assert.equal(circles.length, 1);
  near(circles[0].x, 60, 3, "x");
});

test("ignores isolated bright pixels outside the disk", () => {
  const image = makeImage(240, 240, ({ fillCircle }) => {
    fillCircle(120, 120, 80, 180);
    fillCircle(4, 6, 1, 255);
    fillCircle(235, 230, 0, 255);
  });

  const [circle] = detectCircles(image, { count: 1 });
  assert.ok(circle);
  near(circle.x, 120, 3, "x");
  near(circle.y, 120, 3, "y");
  near(circle.r, 80, 3, "r");
});
