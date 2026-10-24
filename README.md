# Defisheye Studio

A local-first, browser-based studio for 360° footage shot with fisheye and
dual-fisheye lenses. Load an image, a video, or an HLS live stream, calibrate
the lens, and reproject it onto an interactive WebGL sphere. Nothing is uploaded
— all decoding, calibration, and rendering happen on your machine.

## Features

- **Three lens modes**: equirectangular (360°), full-sphere fisheye, and
  dual-fisheye (front + back disks).
- **Media sources**: images, local or remote video, and HLS live streams
  (native playback where supported, `hls.js` otherwise).
- **Drag & drop** anywhere on the home screen, or browse for a file.
- **Lens calibration** with automatic circle detection, draggable handles, and
  exact numeric inputs.
- **Player controls**: play/pause, seek timeline, mute, FOV zoom, roll
  correction, fullscreen, and a PNG screenshot button.
- **Keyboard shortcuts** with an in-app reference (`?`).
- **Persistence**: lens choice, remote source, calibration, and roll are
  restored after a reload.
- **Immersive chrome**: controls fade out while the media plays and return on
  pointer or keyboard activity.
- **Local-first**: no uploads, no accounts, no server-side processing.

## Tech stack

| Layer | Library / approach |
| --- | --- |
| UI | Vue 3 (Options API), Tailwind CSS 3, Inter + JetBrains Mono |
| Build | Vite 5 |
| Rendering | Three.js (`WebGLRenderer`, `SphereGeometry`, `VideoTexture`) |
| Controls | `OrbitControls` + custom FOV zoom |
| Live streams | `hls.js` with native HLS fallback |
| Calibration | Konva + a pure-JS circle detector |
| Persistence | `localStorage` |
| Tests | Node.js built-in test runner |

## Getting started

Requirements: Node.js 18+ (Node 20 recommended) and npm.

```bash
npm install
npm run dev        # http://localhost:3000
```

Production build:

```bash
npm run build      # output in dist/web
npm run preview
```

## Usage

1. Drop an image/video on the home screen, or click **Open viewer**.
2. In the settings drawer choose a **lens type**, a **media type**, and a URL
   or local file. Click **Start viewer**.
3. Drag to look, scroll or pinch to zoom, and use the bottom dock for playback,
   roll, fullscreen, and screenshots. The chrome hides while playing; move the
   pointer to bring it back.
4. **← Back** returns to the library. The session is restored on reload when
   the source is a remote URL.

### Keyboard shortcuts

| Action | Keys |
| --- | --- |
| Look around | Drag / arrow keys |
| Zoom | Scroll / pinch |
| Play / pause | `Space` |
| Fullscreen | `F` |
| Reset view | `R` |
| Screenshot | `S` |
| Shortcut reference | `?` / `H` |
| Back to library | `Esc` |

### Remote sources and CORS

Images and videos are uploaded to the GPU as textures, so remote URLs must be
served with permissive CORS headers. Local files and same-origin assets work
without extra configuration. HLS streams must also be CORS-enabled.

## Lens types

| Value | Expected source | Notes |
| --- | --- | --- |
| `equirectangular` | 2:1 equirectangular image/video | Uses the default sphere UVs. |
| `fisheye` | One disk containing the full sphere (360°×180°) | +Y pole at the disk center, −Y pole on the rim. |
| `dualfisheye` | Two hemisphere disks side by side | Left disk = front hemisphere, right disk = back hemisphere. The right disk is sampled mirrored to match the rotated rear lens. |

The projection formulas and sampling conventions are documented in
[docs/DESIGN.md](docs/DESIGN.md).

## Lens calibration

1. Click **Calibrate lens** on the home screen.
2. Choose a still frame (or drop one on the canvas).
3. **Auto-detect** finds the lens disk from the dark frame; use the corner
   handles or the X/Y/R fields to fine-tune it.
4. Keep **Dual lens** for 2:1 footage or switch to **Single lens** for a
   full-sphere fisheye image.
5. Click **Apply calibration**.

Calibration is stored per lens type and reused by the player. A calibration
made for one lens type is ignored by another.

## Project structure

```
.
├── index.html
├── package.json
├── vite.config.js
├── tailwind.config.js
├── postcss.config.js
├── vercel.json                 # Vite build + dist/web output
├── ecosystem.config.cjs        # optional PM2 service
├── src
│   ├── main.js
│   ├── App.vue                 # library, settings, player, calibration state
│   ├── style.scss              # design tokens and shared primitives
│   ├── components
│   │   ├── AppIcon.vue         # inline SVG icon set
│   │   ├── MediaPlayer.vue     # Three.js scene, media, player chrome
│   │   ├── LensSettings.vue    # Konva calibration workspace
│   │   └── ViewerSettingsPopup.vue
│   └── lib
│       ├── projection.js       # pure UV projection math
│       ├── detectCircles.js    # pure circle detection
│       └── storage.js          # localStorage preferences
├── tests
│   ├── projection.test.mjs
│   └── detectCircles.test.mjs
└── docs
    └── DESIGN.md
```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server on port 3000 |
| `npm run build` | Production build into `dist/web` |
| `npm run preview` | Preview the production build |
| `npm test` | Run the unit tests with `node --test` |

## Testing

```bash
npm test
```

13 unit tests cover the projection math (poles, seam, radial scaling, circle
normalization) and the circle detector (single/dual disks, clipped borders,
empty frames). Keep local media fixtures in `temp/` (git-ignored) and load them
through the picker; see the fixture table in
[docs/DESIGN.md](docs/DESIGN.md#10-testing).

## Deploy

The repository ships with `vercel.json` (Vite, `dist/web`) and package scripts:

```bash
npm run deploy          # production
npm run deploy:preview  # preview deployment
```

The scripts use the Vercel CLI from `devDependencies`, so it does not need to be
installed globally and works offline once `npm install` has run. Production:
<https://defisheye.vercel.app>

## PM2 (optional)

```bash
pm2 start ecosystem.config.cjs && pm2 save
pm2 start all
pm2 stop all / pm2 restart all
pm2 logs / pm2 status / pm2 monit
```

## Known limitations

- Local file blobs cannot be restored after a reload; remote URLs and
  calibration are restored.
- Auto-detection assumes a dark lens border; adjust the circles manually when
  the frame has bright content at the edges.
- The calibration canvas is sized on image load and does not re-layout on
  window resize.
- The single-fisheye mode expects a full 360°×180° disk; per-lens 180° files
  must be combined into a 2:1 source first.
- No WebXR or device-orientation support.

## License

No license file is included yet.
