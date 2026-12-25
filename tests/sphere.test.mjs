import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_DUAL } from "../src/lib/projection.js";
import { buildSphereGeometry } from "../src/lib/sphere.js";

function triangles(geometry) {
  const uv = geometry.attributes.uv;
  const position = geometry.attributes.position;
  const result = [];
  for (let i = 0; i < geometry.drawRange.count; i += 3) {
    result.push(
      [i, i + 1, i + 2].map((n) => ({
        u: uv.getX(n),
        v: uv.getY(n),
        y: position.getY(n),
        z: position.getZ(n),
      }))
    );
  }
  return result;
}

const coveredArea = (geometry) => triangles(geometry).length;

test("dual fisheye: every triangle samples exactly one lens disk", () => {
  const { circle1, circle2 } = DEFAULT_DUAL;
  const inside = ({ u, v }, circle) =>
    Math.hypot((u - circle.x) / circle.rx, (v - circle.y) / circle.ry) <= 1.001;

  const all = triangles(buildSphereGeometry({ lensType: "dualfisheye" }));
  assert.equal(all.length, 256 * 127 * 2);
  const broken = all.filter(
    (corners) =>
      !corners.every((corner) => inside(corner, circle1)) &&
      !corners.every((corner) => inside(corner, circle2))
  );
  assert.equal(broken.length, 0);
});

test("dual fisheye: a wider lens moves the seam inside the disk rim", () => {
  const geometry = buildSphereGeometry({ lensType: "dualfisheye", lensFov: 200 });
  const { circle1 } = DEFAULT_DUAL;
  const radii = triangles(geometry)
    .flat()
    .filter(({ u }) => u < 0.5)
    .map(({ u, v }) => Math.hypot((u - circle1.x) / circle1.rx, (v - circle1.y) / circle1.ry));
  assert.ok(Math.abs(radii.reduce((a, b) => Math.max(a, b)) - 0.9) < 1e-3);
});

test("fisheye: directions outside the lens field of view are not drawn", () => {
  const full = buildSphereGeometry({ lensType: "fisheye" });
  const hemisphere = buildSphereGeometry({ lensType: "fisheye", lensFov: 180 });
  assert.ok(coveredArea(hemisphere) < coveredArea(full));
  assert.ok(triangles(hemisphere).flat().every(({ y }) => y > -1e-3));
});
