# Design Analysis — Defisheye 360 Viewer

This document describes the architecture, the projection math, the data flow,
and the engineering decisions behind the viewer. It also records the gaps found
in the original implementation and how they were closed.

---

## 1. Purpose and scope

The application lets a user inspect footage captured with wide-angle lenses
(360° fisheye, dual-fisheye, or equirectangular) in an interactive 3D viewer
that runs entirely in the browser.

In scope:

- Loading an image, a video file, or an HLS live stream.
- Reprojecting the source onto the inside of a sphere.
- Navigating the sphere (rotate, zoom, reset, play/pause).
- Calibrating the lens circle(s) from a still frame and applying them.
- Clear loading and error states.

Out of scope: uploading or transcoding media, automatic lens detection, VR
headsets, playback of DRM-protected streams, and multi-user features.

---

## 2. Requirements

### 2.1 Functional

| ID | Requirement |
| --- | --- |
| F1 | Select a lens type, media type, and media source (URL or local file). |
| F2 | Render equirectangular, full-sphere fisheye, and dual-fisheye sources. |
| F3 | Rotate the view with pointer drag and arrow keys. |
| F4 | Zoom through the camera FOV, with the scroll wheel and a two-finger pinch. |
| F5 | Reset the view to the initial orientation and FOV. |
| F6 | Pause/resume video and live streams. |
| F7 | Fit one or two circles on a still frame and apply them to the viewer. |
| F8 | Return to the menu without leaving background GL work running. |
| F9 | Report load failures instead of spinning forever. |
| F10 | Correct the camera roll for sideways-mounted footage. |

### 2.2 Non-functional

| ID | Requirement |
| --- | --- |
| N1 | All processing client-side; no media leaves the machine. |
| N2 | One WebGL context and one animation loop per player instance. |
| N3 | No listener, texture, geometry, or object-URL leaks after leaving the viewer. |
| N4 | Responsive layout from phone to desktop; touch and mouse input. |
| N5 | Projection math unit-tested independently of the DOM. |
| N6 | Production bundle builds with Vite without errors. |

---

## 3. Architecture

### 3.1 Overview

```mermaid
graph TD
  App["App.vue<br/>view state + settings + calibration"]
  Settings["ViewerSettingsPopup.vue<br/>source + validation"]
  Lens["LensSettings.vue<br/>Konva calibration"]
  Player["MediaPlayer.vue<br/>Three.js scene"]
  Projection["lib/projection.js<br/>pure UV math"]
  Three["three.js + OrbitControls"]
  Hls["hls.js"]
  Konva["Konva"]

  App -->|mediaSource, mediaType, lensType| Player
  App -->|circles| Player
  App --> Settings
  App --> Lens
  Settings -->|confirm| App
  Lens -->|apply: lensType + circles| App
  Player --> Projection
  Player --> Three
  Player --> Hls
  Lens --> Konva
```

The app has three views — menu, player, calibration — plus a settings modal
overlay. `App.vue` owns the data; the children are presentational and emit
intent events.

### 3.2 Components

| Component | Responsibilities | Emits |
| --- | --- | --- |
| `App.vue` | View state machine, selected settings, calibration keyed by lens type | — |
| `ViewerSettingsPopup.vue` | Collects lens type, media type, URL/local file; validates; infers media type from a chosen file | `confirm`, `cancel` |
| `LensSettings.vue` | Loads a still frame, hosts the Konva stage, fits/clamps circle(s), normalizes coordinates | `apply`, `close` |
| `MediaPlayer.vue` | Creates the renderer/scene/camera, loads media, rewrites UVs, runs controls and the render loop, disposes everything | `close` |
| `lib/projection.js` | Pure functions: `fisheyeUV`, `dualFisheyeUV`, `normalizeCircle`, defaults | — |

### 3.3 Data model

```js
// App.vue
settings = {
  mediaSource: string,   // URL, blob: URL, or data: URL
  mediaType: "image" | "video" | "live",
  lensType: "equirectangular" | "fisheye" | "dualfisheye",
}

calibration = {
  lensType: "fisheye" | "dualfisheye",
  circles: [
    { x: number, y: number, rx: number, ry: number }, // normalized, image space
  ],
}
```

`MediaPlayer` receives `circles` only when `calibration.lensType` equals the
selected `settings.lensType`; otherwise it falls back to the built-in defaults.

`MediaPlayer` props:

| Prop | Type | Meaning |
| --- | --- | --- |
| `mediaSource` | `String` | Media URL or object URL |
| `mediaType` | `String` | `image`, `video`, or `live` |
| `lensType` | `String` | Projection to apply |
| `circles` | `Array` | Normalized calibration circles (0, 1, or 2) |

---

## 4. Interaction flows

### 4.1 View state machine

```mermaid
stateDiagram-v2
  [*] --> menu
  menu --> settings: Viewer settings
  settings --> menu: Cancel
  settings --> player: Start
  menu --> lens: Lens calibration
  lens --> menu: Apply / Cancel
  menu --> player: Resume viewer
  player --> menu: Back
```

`playerKey` is incremented every time new settings are confirmed, forcing a
fresh `MediaPlayer` instance (new media, new UVs) instead of mutating a running
scene.

### 4.2 Starting the viewer

```mermaid
sequenceDiagram
  participant U as User
  participant S as ViewerSettingsPopup
  participant A as App
  participant P as MediaPlayer

  U->>S: choose lens/media/URL or file
  S->>S: validate, infer media type
  S-->>A: confirm({ mediaSource, lensType, mediaType })
  A->>A: settings = payload; playerKey++
  A->>P: mount with settings + matching circles
  P->>P: init renderer → load media → rewrite UVs → start loop
```

### 4.3 Lens calibration

```mermaid
sequenceDiagram
  participant U as User
  participant L as LensSettings
  participant A as App
  participant P as MediaPlayer

  U->>L: choose still frame
  L->>L: build stage, place 1–2 circles
  U->>L: drag / resize circles
  L->>L: normalize center and radius
  U->>L: Apply
  L-->>A: { lensType, circles[] }
  A->>A: store calibration
  U->>A: Resume viewer
  A->>P: circles (only if lens types match)
  P->>P: buildSphereGeometry() rewrites UVs
```

---

## 5. Projection math

### 5.1 Coordinate systems

| Space | Origin | Axes | Used by |
| --- | --- | --- | --- |
| Image space | Top-left | `x` right, `y` down | Calibration circles, UI readouts |
| UV space | Bottom-left | `u` right, `v` up | Texture sampling |
| World space | Sphere center | `x`, `y`, `z` | Three.js geometry |

The conversion between image space and UV space is `v = 1 - y`. Three.js
textures use `flipY = true` by default, so image row 0 corresponds to `v = 1`.

A calibration circle is stored as `{ x, y, rx, ry }`, where `x`, `y` are the
center and `rx`, `ry` the radii along `u` and `v`, all normalized to the source
image:

```
x  = cx / imageWidth      rx = radius / imageWidth
y  = cy / imageHeight     ry = radius / imageHeight
```

A circle that is round in pixels becomes an ellipse in UV space when the image
is not square. This is intentional and preserves the fitted disk.

### 5.2 Dual fisheye

Both disks are equidistant projections of a hemisphere. The camera faces `-Z`,
so the left disk carries the front hemisphere and the right disk the back
hemisphere. For the front disk the lens axis is `-Z`:

```
n = (x, y, z), |n| = 1
θ  = acos(-z)                   polar angle from the lens axis, 0..π/2
ρ  = sqrt(x² + y²) = sin θ
r  = 2θ / π                     normalized disk radius, 0..1
```

Dividing by `ρ` projects the normal onto the unit circle, and the `2/π` factor
converts the polar angle into a disk radius:

```
correction = (θ / ρ) · (2 / π)          (limit 1 at the pole, where ρ → 0)

u =  x · rx · correction + cx
v =  y · ry · correction + (1 − cy)
```

For the back disk (`+Z`) the lens is rotated 180° about Y, so its image `u` axis
points to world `-X`:

```
u = -x · rx · correction + cx
v =  y · ry · correction + (1 − cy)
```

The seam between the disks is the great circle `z = 0`. Looking forward, the
camera samples the center of the front disk; the seam is 90° away and is not
visible in a 90° FOV. The two disks are separate textures, so the seam can still
show parallax or exposure differences between the lenses.

> The original code split the sphere by latitude (`±Y`), which put a horizontal
> seam at the horizon with ordinary front/back camera exports. The Insta360
> footage in `temp/` exposed this; the split was changed to `±Z`.

### 5.3 Full-sphere fisheye

A single disk that contains the whole sphere (360°×180°). The `+Y` pole is at
the disk center and the `-Y` pole on the rim:

```
θ = acos(y) ∈ [0, π]
r = θ / π ∈ [0, 1]
φ = atan2(z, x)

u = cx − rx · r · cos φ
v = (1 − cy) + ry · r · sin φ
```

The original implementation computed `r` with `asin(sqrt(x²+z²)) / π` and a
`1 − r` correction for `y < 0`; this is algebraically identical to `acos(y)/π`
and was simplified. The `θ` term was also reduced from
`acos(x/√(x²+z²))` plus a sign check to `atan2(z, x)`.

If the source covers only a hemisphere, the back half samples outside the disk
and is clipped to the texture edge; the mode is intended for true full-sphere
fisheye images.

### 5.4 Equirectangular

The default `SphereGeometry` UVs are used unchanged: `u = azimuth / 2π` and
`v = 1 − polar / π`. No calibration is applied.

### 5.5 Sphere orientation

The sphere is `SphereGeometry(30, 256, 128, 0, 2π, 0, π)`.

- Projected modes (`fisheye`, `dualfisheye`) map UVs directly to world axes and
  render with `THREE.BackSide`, so the camera inside sees the texture without
  mirroring.
- Equirectangular mode keeps the default sphere UVs and scales the geometry by
  `(-1, 1, 1)`, the conventional way to show an equirectangular texture from
  inside.

The camera starts at `(0, 0, 5)`, inside the radius-30 sphere, looking at the
origin. A **Roll** slider rotates the mesh about Z to compensate for cameras
mounted at an angle. The sample rig in `temp/` needs −90° to put the horizon
level.

### 5.6 Defaults

`src/lib/projection.js` ships with the following normalized circles (image
space, `y` down):

| Mode | Circle | x | y | rx | ry |
| --- | --- | --- | --- | --- | --- |
| `fisheye` | single | 0.500 | 0.500 | 0.6111 | 0.8000 |
| `dualfisheye` | 1 (front) | 0.250 | 0.500 | 0.2490 | 0.4980 |
| `dualfisheye` | 2 (back) | 0.750 | 0.500 | 0.2490 | 0.4980 |

The dual defaults describe the standard 2:1 export where each disk is inscribed
in its half of the frame, leaving a 1–2 px margin so the black lens border is not
sampled. They were verified against `test_insta360_1920x960.jpg` and
`dual-180-still.jpg` in `temp/`. The single-fisheye defaults retain the original
full-sphere disk proportions; a hemisphere-only image needs calibration or must
be combined with its opposite lens.

### 5.7 Worked example

Source: 1920×960 dual-fisheye image with the default circles
`{ x: 0.25, y: 0.5, rx: 0.249, ry: 0.498 }`:

- Front pole `(0, 0, −1)`: `θ = 0`, `ρ = 0` → `correction = 1` → `u = 0.25`,
  `v = 0.5`. The pole maps to the center of disk 1.
- Seam `(1, 0, 0)`: `θ = π/2`, `ρ = 1` → `correction = 1` →
  `u = 0.25 + 0.249 = 0.499`, `v = 0.5`. The seam maps to the rim of disk 1.
- Back pole `(0, 0, 1)`: maps to `(0.75, 0.5)`, the center of disk 2.

These cases are asserted in `tests/projection.test.mjs`.

---

## 6. Media pipeline

### 6.1 Images

`new Image()` with `crossOrigin = "anonymous"`; a `THREE.Texture` is created
after `onload`, assigned `SRGBColorSpace`, and uploaded once
(`needsUpdate = true`).

### 6.2 Video files

A `<video>` element is created with `loop`, `muted`, `autoplay`, `playsInline`,
and `crossOrigin`. It is appended to the canvas host but styled as a 1 px,
fully transparent element: iOS requires the element to be in the document for
inline playback, while the WebGL canvas remains the visible surface. A
`VideoTexture` is updated on every frame.

Readiness is a race between `loadeddata`, the `error` event, and a 20-second
timeout. Muting keeps autoplay within browser policy.

### 6.3 HLS live streams

If the browser reports native support for
`application/vnd.apple.mpegurl` (Safari/iOS), the URL is assigned directly to
the video element. Otherwise `hls.js` is instantiated, and fatal
`Hls.Events.ERROR` events are surfaced to the UI. The same readiness race
applies.

### 6.4 Loading, failure, and teardown

`init()` is wrapped in a promise chain that routes any failure to `fail()`,
which sets the error state and disposes partial resources. A `disposed` flag
makes both `fail()` and `dispose()` idempotent and prevents work from resuming
after an `await` if the component was unmounted in the meantime.

Teardown (`beforeUnmount`) performs, in order:

1. Cancel the animation frame.
2. Remove `resize`, `keydown`, `wheel`, `touchstart`, `touchmove`, and
   `touchend` listeners.
3. Dispose `OrbitControls` and destroy the `hls.js` instance.
4. Pause the video, clear `src`, call `load()`, and remove the element.
5. Dispose the texture, geometry, material, renderer, and canvas.
6. Null internal references.

Object URLs have a single owner at any time: the settings popup revokes them on
cancel/replace and transfers ownership to `App` on confirm; `App` revokes the
previous blob URL whenever the settings are replaced; the calibration component
revokes on replace and unmount.

---

## 7. Interaction model

| Input | Effect |
| --- | --- |
| Pointer drag | Orbit around the sphere (damping 0.1) |
| Mouse wheel | FOV `− deltaY × 0.05`, clamped to 45°–120° |
| Two-finger pinch | FOV proportional to `startFov × startDistance / distance` |
| Arrow keys | Rotate the camera position by 0.2 rad around X (up/down) or Y (left/right) |
| Roll slider | Rotate the panorama about Z, ±180° in 1° steps |
| Play/Pause | Toggle video or live playback |
| Reset view | Restore the initial orientation, roll, and 90° FOV |
| Back | Leave the player and clean up |

OrbitControls is configured with `enableZoom = false` and `enablePan = false`.
Zoom is expressed as a camera FOV change instead of a dolly: moving the camera
would change its distance from the sphere surface, while FOV zoom keeps the
view centered and avoids clipping through the geometry. Disabling the built-in
dolly also removes the double-zoom bug where both handlers reacted to the same
wheel event. The polar angle is clamped slightly inside `[0, π]` to avoid a
degenerate orientation at the poles.

Roll is applied as `sphereMesh.rotation.z`, not as a camera rotation, so
OrbitControls keeps its Y-up assumption. It corrects a fixed mounting angle in
the source footage; the sample rig in `temp/` needs −90°.

---

## 8. Error handling

| Failure | Detection | User-visible result |
| --- | --- | --- |
| Missing/invalid settings | Client-side validation before submit | Inline validation message |
| Image cannot be decoded | `Image.onerror` | Error card with the reason and a Back button |
| Video cannot load | `error` event or 20 s timeout | Error card |
| Unsupported media | Guard in `initMedia()` | Error card |
| HLS failure | `hls.js` fatal error event | Error card with the error detail |
| WebGL unavailable | `WebGLRenderer` constructor throws | Error card (caught by `init().catch`) |
| Leave during loading | `disposed` flag after each `await` | Pending work stops; no state updates |

Errors are written into component state, never into `innerHTML`, so remote
strings cannot inject markup.

---

## 9. Performance

- The sphere has 256 × 128 segments (≈ 33k vertices). UV rewriting is a single
  pass at initialization, not per frame.
- Video textures are updated once per frame; image textures only once.
- `setPixelRatio(min(devicePixelRatio, 2))` caps fragment cost on high-DPI
  displays.
- Exactly one `requestAnimationFrame` loop exists per player and is cancelled
  on unmount.
- The renderer, geometries, materials, and textures are explicitly disposed,
  so repeated open/close cycles do not accumulate GPU memory.
- Build output: Three.js and the remaining vendor code are split by the
  `manualChunks` rule in `vite.config.js`. The vendor chunk is still above
  Vite's 500 kB warning threshold; lazy-loading the Konva-based calibration
  view would be the next easy split (see the roadmap).

---

## 10. Testing

### 10.1 Unit tests

`npm test` runs the Node.js test runner against the pure projection module.

| Test | Assertion |
| --- | --- |
| `normalizeCircle` | Normalized center/radius use image pixels; `y` stays in image space |
| Fisheye north pole | Maps to the disk center |
| Fisheye south pole | Maps to the rim (`u = cx − rx`) |
| Fisheye equator | Sits halfway between center and rim |
| Dual poles | Front and back poles map to the center of their disk |
| Dual seam | `z = 0` maps to each disk rim; the back lens `u` axis is mirrored |
| Dual image up | World `+Y` maps to the top of both disks |
| Dual radial scaling | A 45° polar angle yields half the disk radius |

### 10.2 Test fixtures

The local `temp/` folder (not committed) holds the footage used for manual
verification:

| File | Description |
| --- | --- |
| `test_insta360_1920x960.jpg` | Standard 2:1 dual-fisheye still |
| `left-180.png`, `right-180.png` | 4K per-lens hemisphere stills from the test rig |
| `left-180.mp4`, `right-180.mp4` | 4K per-lens videos (large, not used directly) |
| `test.jpg` | Small reference image |
| `dual-180-still.jpg` | **Generated**: left + right stills combined side by side (3840×1920) |
| `dual-180-6s.mp4` | **Generated**: 6 s dual-fisheye clip from the two videos (1920×960) |
| `axis-test.jpg` | **Generated**: labelled orientation fixture (L/R/TOP/BOTTOM) |

The generated files were produced with PIL and ffmpeg from the source footage;
they are not checked into the repository. The source rig is mounted 90° sideways,
so the viewer's Roll control must be set to −90° for a level horizon.

### 10.3 Manual regression checklist

1. Menu shows both actions; with no source, **Resume viewer** is hidden.
2. Submitting the settings form with missing fields shows the inline error.
3. An image URL renders and can be rotated, zoomed, and reset.
4. A local image file renders (object URL path).
5. A local video file plays and the Play/Pause button toggles.
6. An HLS stream plays (or shows a clear error if unsupported).
7. A bad URL shows the error card; **Back** returns to the menu.
8. Calibration: load a frame, drag/resize both circles, Apply, confirm the menu
   reports the correct circle count and lens type.
9. A calibration made for a different lens type is ignored by the player.
10. Toggling the dual/single checkbox keeps the first circle and rebuilds the
    stage without stacked canvases.
11. The Roll slider levels the horizon; **Reset view** restores 0°.
12. Real fixtures (`test_insta360_1920x960.jpg`, `dual-180-still.jpg`,
    `dual-180-6s.mp4`) render without a seam through the center of the view,
    and left/right content is not mirrored.
13. Leaving the player stops rendering (no console activity) and reopening works.
14. Wheel, pinch (touch emulation), arrow keys, and Reset view all behave.
15. Window resize keeps the aspect ratio correct.
16. No console errors or warnings during any of the above.

---

## 11. Analysis findings

The original implementation rendered a sphere with custom UVs, but several
paths were incomplete or broken. The following issues were found and fixed:

| # | Finding | Impact | Fix |
| --- | --- | --- | --- |
| 1 | `beforeDestroy` (Vue 2 hook) used in a Vue 3 app | Cleanup never ran: renderer, listeners, and RAF leaked | `beforeUnmount` + explicit `dispose()` |
| 2 | Animation loop never cancelled | Rendering continued after leaving the player | Cancelled in `dispose()` |
| 3 | Raw `<video>`/`<img>` appended above the canvas | The source element covered the 3D view | Media element hidden (1 px, transparent) |
| 4 | OrbitControls dolly and custom FOV zoom both active | Double zoom on every wheel event | `enableZoom = false`, FOV-only zoom |
| 5 | Touch zoom compared `touches[0]` with `changedTouches[0]` on the same event | Zoom delta was always 0 | Two-finger distance tracking |
| 6 | Settings form validated only two of three fields | Empty `mediaType` produced no texture and crashed the loop | Full validation + media-type guard |
| 7 | Only `loadedmetadata` was awaited | Bad URLs left a permanent blank screen | `loadeddata`/`error`/20 s timeout race |
| 8 | Konva transformer multiplied radius by scale on every transform event without resetting scale | Circle grew without bound | Apply radius on `transformend`, reset scale |
| 9 | `draggable` plus a manual `dragmove` handler moved the node | Circle moved twice as fast | Removed the manual drag handler |
| 10 | A new `Konva.Stage` per upload, previous one never destroyed | Stacked canvases and memory growth | `destroyStage()` before every build |
| 11 | Calibration emitted nothing and was never connected to the player | The calibration tool was a dead end | New `apply` contract, keyed by lens type |
| 12 | No way back from the player or calibration view | The app was a one-way trip | Menu state machine + Back/Cancel |
| 13 | `hls.js` instance and object URLs never released | Leaks on repeated use | Explicit destroy/revoke with clear ownership |
| 14 | Dead code and debug output (selection rectangle, unused vars, commented UV block, `console.log`) | Noise and confusion | Removed |
| 15 | `equirectangular` was the prop default but not selectable | A supported mode was unreachable | Added the option |
| 16 | Dual-fisheye split by latitude (`±Y`) instead of longitude (`±Z`) | Standard front/back 2:1 exports showed a horizontal seam at the horizon | Split by `±Z`; verified with `temp/` footage |
| 17 | Fisheye UVs computed on pre-scaled normals while the mesh was mirrored with `scale(-1,1,1)` | Projected panoramas rendered mirrored (text backwards) | Render projected modes with `BackSide` and no scale; keep the scale only for equirectangular |
| 18 | The unused `rotationOptions` hook left no way to correct camera roll | Footage from a sideways-mounted rig showed a tilted horizon | Added a Roll slider that rotates the mesh about Z |

---

## 12. Known limitations

- State is memory-only: a reload loses settings, calibration, and roll.
- Calibration is manual; there is no automatic circle detection.
- The single-fisheye mode expects a full 360°×180° disk; separate per-lens 180°
  files must be combined into a 2:1 image or video first (see `temp/`).
- The calibration canvas is sized once on image load and does not re-layout on
  window resize.
- The dual-fisheye mapping assumes front/back lenses with the second disk
  mirrored horizontally and the same up direction; a different mounting
  convention needs the Roll control or pre-rotated input.
- The settings modal has no focus trap or Escape handler.
- No WebXR or device-orientation support.
- HLS playback depends on browser codec support; no transcoding.

## 13. Roadmap

1. Persist settings, calibration, and roll (localStorage or URL parameters).
2. Automatic lens-circle detection from a still frame.
3. Automatic horizon detection to pre-fill the Roll control.
4. Live calibration preview (split view of the source and the projected result).
5. Responsive calibration stage with drag-and-drop upload.
6. Lazy-load the calibration view to split Konva out of the main bundle.
7. WebXR and device-orientation navigation.
8. Screenshot/export of the current view.

## 14. Design decisions

| Decision | Rationale |
| --- | --- |
| Extract projection math into `lib/projection.js` | Pure functions can be unit-tested without a browser or WebGL; the formulas are the most error-prone part of the app |
| Split dual fisheye by `±Z` and mirror the back disk | Matches how front/back lenses and their sensors are mounted; verified against real footage rather than assumed |
| Render projected modes with `BackSide` | The UVs map directly to world axes; mirroring the mesh (the common equirect trick) would flip the panorama |
| Key calibration by lens type | A single-fisheye disk and a dual-fisheye disk are not interchangeable; keying prevents applying a two-disk fit to a one-disk projection |
| Roll the mesh, not the camera | OrbitControls assumes Y-up; rotating the sphere about Z corrects the source without breaking the orbit math |
| `App.vue` owns all state | Three views and two event contracts do not justify a router or a store |
| Re-mount the player on new settings (`:key`) | Simpler and safer than hot-swapping media, textures, and UVs in a live scene |
| FOV zoom instead of camera dolly | Keeps the camera centered inside the sphere and avoids clipping; also removes the double-zoom conflict |
| Hidden video element in the DOM | Required for reliable inline playback on iOS while the canvas stays visible |
| Node's built-in test runner | Zero dependencies; the tested logic is plain ESM |
| Tailwind utilities inline | No component library or design-system layer is needed for a two-screen app |
