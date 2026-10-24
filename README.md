# Defisheye 360 Viewer

A browser-based viewer that reprojects fisheye and dual-fisheye footage onto a
WebGL sphere in real time. Point it at an image, a video file, or an HLS live
stream, optionally calibrate the lens, and look around with the mouse, touch,
or keyboard. Everything runs client-side — no upload and no server-side
processing.

## Features

- **Three lens modes**: equirectangular (360°), full-sphere fisheye, and
  dual-fisheye (two hemisphere disks).
- **Media sources**: images, local or remote video files, and HLS live streams
  (native playback where supported, `hls.js` otherwise).
- **Interactive navigation**: drag to look, wheel or pinch to zoom
  (FOV 45°–120°), arrow keys to rotate, a roll slider for cameras mounted at an
  angle, and one-click view reset.
- **Lens calibration tool**: fit one or two circles on a still frame, see the
  normalized parameters live, and apply them to the viewer.
- **Source picker**: paste a URL or choose a local file.
- **Robust lifecycle**: loading state, actionable error messages, and full
  WebGL/listener cleanup when leaving the viewer.

## Tech stack

| Layer | Library |
| --- | --- |
| UI | Vue 3 (Options API) + Tailwind CSS 3 |
| Build | Vite 5 |
| Rendering | Three.js (`WebGLRenderer`, `SphereGeometry`, `VideoTexture`) |
| Controls | `OrbitControls` + custom FOV zoom |
| Live streams | `hls.js` with native HLS fallback |
| Calibration | Konva (stage, circle, transformer) |
| Tests | Node.js built-in test runner |

## Getting started

Requirements: Node.js 18 or newer (Node 20+ recommended) and npm.

```bash
npm install
npm run dev        # http://localhost:3000
```

Production build:

```bash
npm run build      # output in dist/web
npm run preview    # serve the production build locally
```

## Usage

1. Open the app and click **Viewer settings**.
2. Choose a **lens type**, a **media type**, and provide a **media URL** or pick
   a file from your computer.
3. Click **Start**. The viewer opens in full screen.
4. Use the mouse, touch, or arrow keys to look around, and scroll or pinch to
   zoom.
5. If the source was shot with the camera mounted sideways, drag the **Roll**
   slider until the horizon is level.
6. **← Back** returns to the menu. **Resume viewer** opens the last source
   again.

Optional: click **Lens calibration** first to fit the lens circles on a still
frame. Calibration is stored in memory and applied only when the selected lens
type matches.

### Remote sources and CORS

Images and videos are uploaded to the GPU as textures. Remote URLs must
therefore be served with permissive CORS headers (for example
`Access-Control-Allow-Origin: *`). Same-origin assets and local files work
without extra configuration. HLS streams must also be CORS-enabled.

## Lens types

| Value | Expected source | Notes |
| --- | --- | --- |
| `equirectangular` | 2:1 equirectangular image/video | Uses the default sphere UVs. |
| `fisheye` | One disk containing the full sphere (360°×180°) | +Y pole at the disk center, −Y pole on the rim. |
| `dualfisheye` | Two hemisphere disks side by side | Left disk = front hemisphere, right disk = back hemisphere. The right disk is sampled mirrored to match the rotated rear lens. |

The projection formulas and the exact sampling conventions are documented in
[docs/DESIGN.md](docs/DESIGN.md).

## Lens calibration

1. Click **Lens calibration**.
2. Choose an image (a still frame from the camera works best).
3. Keep **Dual fisheye (two circles)** checked for 2:1 dual-fisheye footage,
   or clear it for a single full-sphere fisheye image.
4. Drag each circle over the lens disk and resize it with the corner anchors.
   The panel below shows the center and radius in image pixels as well as the
   normalized values.
5. Click **Apply**.

The calibration is stored as normalized circles
(`{ x, y, rx, ry }`, image space, `y` grows down). It is applied only when the
lens type selected in **Viewer settings** matches the mode used during
calibration; otherwise the built-in defaults are used.

## Project structure

```
.
├── index.html
├── package.json
├── vite.config.js
├── tailwind.config.js
├── postcss.config.js
├── ecosystem.config.cjs          # PM2 service definition
├── src
│   ├── main.js
│   ├── App.vue                   # menu / player / calibration state machine
│   ├── style.scss
│   ├── components
│   │   ├── MediaPlayer.vue       # Three.js scene, media pipeline, controls
│   │   ├── LensSettings.vue      # Konva-based circle calibration
│   │   └── ViewerSettingsPopup.vue
│   └── lib
│       └── projection.js         # pure UV projection math
├── tests
│   └── projection.test.mjs
└── docs
    └── DESIGN.md                 # design analysis and technical reference
```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server on port 3000 |
| `npm run build` | Production build into `dist/web` |
| `npm run preview` | Preview the production build |
| `npm test` | Run the unit tests with `node --test` |

## PM2 (optional)

`ecosystem.config.cjs` runs the Vite dev server as a PM2 process named
`defisheye-3000`.

```bash
pm2 start ecosystem.config.cjs && pm2 save   # first time
pm2 start all                                # after the first time
pm2 stop all / pm2 restart all
pm2 start defisheye-3000 / pm2 stop defisheye-3000
pm2 logs / pm2 status / pm2 monit
pm2 resurrect                                # restore the saved process list
```

The PM2 environment sets `BROWSER=none` so `server.open` in `vite.config.js`
does not spawn a browser tab on every restart.

## Testing

```bash
npm test
```

The unit tests cover the projection math (pole/seam mapping, normalized circle
conversion, and radial scaling). Media fixtures are not committed: keep local
test footage in `temp/` (git-ignored) and load it through the file picker. A
manual regression checklist and a description of the fixtures used during
development live in [docs/DESIGN.md](docs/DESIGN.md#10-testing).

## Known limitations

- Settings, calibration, and roll are kept in memory; reloading the page resets
  them.
- Lens circles are fitted manually — there is no automatic detection.
- The single-fisheye mode expects a full 360°×180° disk; per-lens 180° files
  must be combined into a 2:1 source first.
- The calibration canvas does not re-layout on window resize.
- No WebXR or device-orientation support.

## Documentation

See [docs/DESIGN.md](docs/DESIGN.md) for the architecture, projection math,
data flow, error handling, test plan, and design decisions.

## License

No license file is included yet.
