import { Spherical } from "three";

const POLE_MARGIN = 0.01;

/**
 * Turn a camera that orbits the origin (and looks at it) by yaw/pitch radians.
 * Positive yaw looks right, positive pitch looks up, whatever the heading.
 */
export function turnCamera(position, yaw, pitch) {
  const view = new Spherical().setFromVector3(position);
  view.theta -= yaw;
  view.phi = Math.min(Math.PI - POLE_MARGIN, Math.max(POLE_MARGIN, view.phi + pitch));
  return position.setFromSpherical(view);
}
