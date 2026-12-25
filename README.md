# Defisheye Studio

View 360° photos, videos and live streams from fisheye and dual-fisheye cameras
in the browser. Load a file, fit the lens circles, and look around. Your media
stays on your machine: there is no upload, account or server.

**[Open the app](https://defisheye.vercel.app)** and click **Try the sample** if
you have no footage at hand.

![A dual-fisheye frame reprojected onto a sphere](docs/viewer.jpg)

## Features

- **Lens types:** dual fisheye (two disks side by side), single fisheye, and
  equirectangular 2:1.
- **Sources:** images, video files, remote URLs, and HLS live streams.
- **Calibration:** automatic lens circle detection, drag handles, and exact
  pixel values.
- **Lens field of view:** match lenses wider than 180° to line up the seam.
- **Player:** seek, mute, zoom, roll correction, fullscreen, PNG screenshot,
  touch and keyboard control.
- **Session restore:** lens settings and remote URLs survive a reload.

## Run locally

Requires Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev        # http://localhost:3000
npm test
npm run build      # static site in dist/web
```

## Usage

1. Drop an image or video on the home screen, or click **Open viewer** to enter
   a URL.
2. Choose the lens type and click **Start viewer**.
3. If objects repeat or disappear where the two lenses meet, raise **Lens** in
   the player. Many consumer 360° cameras use lenses of about 190–210°.
4. If the disks are not centered in the frame, use **Calibrate lens** on a still
   frame first.

| Action | Input |
| --- | --- |
| Look around | Drag or arrow keys |
| Zoom | Scroll, pinch, `+` / `-` |
| Play / pause | `Space` |
| Fullscreen | `F` |
| Reset view | `R` |
| Screenshot | `S` |
| All shortcuts | `?` |
| Back | `Esc` |

![Lens calibration](docs/calibration.jpg)

## Lens types

| Type | Expected frame |
| --- | --- |
| Dual fisheye | Front lens on the left, back lens on the right, both upright |
| Fisheye | One disk with the camera pointing straight up at its center |
| Equirectangular | Standard 2:1 panorama |

The projection formulas are in [docs/DESIGN.md](docs/DESIGN.md).

## Limitations

- Remote media must be served with CORS headers, because WebGL reads its pixels.
- The seam is a hard cut: the two lenses are not blended or exposure-matched.
- Lenses are treated as equidistant; other lens curves show some distortion.
- Auto-detection needs a dark frame around the lens disk.
- Local files must be opened again after a reload.
- Codec support depends on the browser.

## Contributing

Issues and pull requests are welcome. For a rendering problem, please include
the camera model and a sample frame you are happy to share publicly. Run
`npm test` and `npm run build` before opening a pull request, and add a test
when you change anything in `src/lib`.

## License

[MIT](LICENSE)
