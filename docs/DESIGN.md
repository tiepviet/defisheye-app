# Design

## Structure

| File | Role |
| --- | --- |
| `src/App.vue` | Home screen; owns settings, calibration and the current view |
| `src/components/ViewerSettingsPopup.vue` | Picks lens type, media type and source |
| `src/components/LensSettings.vue` | Calibration workspace (Konva) |
| `src/components/MediaPlayer.vue` | Media loading, Three.js scene, player controls |
| `src/lib/projection.js` | Direction ↔ UV math |
| `src/lib/sphere.js` | Builds the sphere geometry for a lens |
| `src/lib/view.js` | Keyboard yaw and pitch |
| `src/lib/detectCircles.js` | Finds lens disks in a frame |
| `src/lib/sample.js` | Draws the built-in sample |
| `src/lib/storage.js` | Preferences in `localStorage` |

The player, the calibration view and `hls.js` are loaded on demand. Everything
in `src/lib` except `sample.js` and `storage.js` runs without a browser and is
covered by `npm test`.

## Coordinates

| Space | Origin | Axes |
| --- | --- | --- |
| Image | Top-left | `x` right, `y` down |
| UV | Bottom-left | `u` right, `v` up, so `v = 1 − y` |
| World | Sphere center | `+X` right, `+Y` up, `−Z` front |

A lens circle is `{ x, y, rx, ry }`: center and radii divided by the image width
and height. A round disk in a 2:1 frame therefore has `ry = 2 · rx`.

## Projections

Lenses are modelled as equidistant: the distance from the disk center grows
linearly with the angle from the lens axis. `F` is the lens field of view in
radians, rim to rim.

**Dual fisheye.** The front lens looks at `−Z`, the back lens at `+Z`. For a unit
direction `(x, y, z)`:

```
θ = acos(|z|)              angle from the lens axis
ρ = √(x² + y²)
k = θ / ρ · 2 / F          (k = 1 on the axis)

front:  u = cx + x · k · rx      v = 1 − cy + y · k · ry
back:   u = cx − x · k · rx      v = 1 − cy + y · k · ry
```

The back lens is turned 180° about `Y`, which mirrors its horizontal axis. The
seam is the plane `z = 0`, 90° from both axes. With `F = 180°` it falls on the
disk rim. A wider lens records past the seam, so the seam moves inside the rim.

**Fisheye.** The lens looks at `+Y`:

```
r = acos(y) / (F / 2)      φ = atan2(z, x)

u = cx − rx · r · cos φ    v = 1 − cy + ry · r · sin φ
```

`F` defaults to 360°, a disk that holds the whole sphere.

**Equirectangular.** The default `SphereGeometry` UVs, mirrored for a viewer
inside the sphere.

## Sphere geometry

UVs are written once per vertex, not in a shader, so the formulas exist in one
testable place. Triangles do not share vertices in the projected modes. Each
triangle belongs to the lens that contains its center; a triangle with corners
on both disks would stretch the frame between them and draw a dark line along
the seam. Triangles outside the lens field of view are not drawn.

## Camera

The camera sits at the sphere center. `OrbitControls` needs a non-zero distance
to its target, so the camera is 0.01 units away from it on a sphere of radius 30.
Zoom changes the camera field of view (45°–120°). The rotate speed is negative
and scales with zoom, so the picture follows the pointer. Roll turns the sphere
about `Z`, because `OrbitControls` assumes `Y` is up.

## Circle detection

The frame is reduced to 720 px, and pixels brighter than a threshold are counted
per row and column. Rows and columns with only a few bright pixels are ignored
as noise. The remaining box gives the center, and half of its shorter side the
radius. A box works for disks that touch the frame edge, where fitting a circle
to the clipped border would overestimate the radius.

## Ownership and cleanup

- The settings drawer owns the object URL of a chosen file until **Start
  viewer**, then `App.vue` does. The owner revokes it.
- `MediaPlayer` is remounted for each source. `dispose()` stops the render loop,
  removes listeners and releases media and GPU resources. Every `await` during
  loading checks `disposed` afterwards.
- A calibration is stored with its lens type and ignored for any other type.
- The sample ignores the saved lens settings and does not change them.
