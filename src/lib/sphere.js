import { SphereGeometry } from "three";
import {
  DEFAULT_DUAL,
  DEFAULT_FISHEYE,
  DEFAULT_LENS_FOV,
  dualFisheyeUV,
  fisheyeUV,
} from "./projection.js";

const RADIUS = 30;

/**
 * Sphere whose UVs sample the source frame for a lens type.
 *
 * Projected modes use separate triangles: each one samples a single lens disk
 * (a triangle shared by both disks would smear the frame between them), and
 * triangles outside the lens field of view are left out.
 */
export function buildSphereGeometry({ lensType, circles = [], lensFov }) {
  const sphere = new SphereGeometry(RADIUS, 256, 128);
  if (lensType !== "fisheye" && lensType !== "dualfisheye") {
    // Default UVs face outwards; mirror them for a camera inside the sphere.
    return sphere.scale(-1, 1, 1);
  }

  const dual = lensType === "dualfisheye";
  const fov = lensFov || DEFAULT_LENS_FOV[lensType];
  const single = circles[0] || DEFAULT_FISHEYE;
  const frontCircle = circles[0] || DEFAULT_DUAL.circle1;
  const backCircle = circles[1] || DEFAULT_DUAL.circle2;
  const maxPolar = ((fov / 2) * Math.PI) / 180;

  const geometry = sphere.toNonIndexed();
  sphere.dispose();
  const normals = geometry.attributes.normal;
  const uvs = geometry.attributes.uv;
  let kept = 0;

  for (let i = 0; i < normals.count; i += 3) {
    const corners = [i, i + 1, i + 2].map((n) => [
      normals.getX(n),
      normals.getY(n),
      normals.getZ(n),
    ]);
    const center = [0, 1, 2].map((axis) =>
      corners.reduce((sum, corner) => sum + corner[axis] / 3, 0)
    );
    const front = center[2] <= 0;
    const axis = dual ? Math.abs(center[2]) : center[1];
    if (Math.acos(Math.min(1, axis / Math.hypot(...center))) > maxPolar) continue;

    corners.forEach(([x, y, z], corner) => {
      const [u, v] = dual
        ? dualFisheyeUV(x, y, z, frontCircle, backCircle, { front, fov })
        : fisheyeUV(x, y, z, single, fov);
      const target = kept + corner;
      geometry.attributes.position.setXYZ(target, x * RADIUS, y * RADIUS, z * RADIUS);
      normals.setXYZ(target, x, y, z);
      uvs.setXY(target, u, v);
    });
    kept += 3;
  }

  geometry.setDrawRange(0, kept);
  return geometry;
}
