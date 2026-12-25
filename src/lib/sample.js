import { DEFAULT_DUAL, dualFisheyeDirection } from "./projection.js";

const WIDTH = 2048;
const HEIGHT = 1024;
const RIM_BLEED = 0.01;

function context2d() {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  return canvas.getContext("2d", { willReadFrequently: true });
}

/** Equirectangular test scene: 15° grid plus a label in every direction. */
function drawPanorama() {
  const context = context2d();
  const gradient = context.createLinearGradient(0, 0, 0, HEIGHT);
  gradient.addColorStop(0, "#0b3a6b");
  gradient.addColorStop(0.5, "#7cc4e8");
  gradient.addColorStop(0.5, "#4d6b3c");
  gradient.addColorStop(1, "#1d2a18");
  context.fillStyle = gradient;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  context.strokeStyle = "rgba(255, 255, 255, 0.45)";
  context.lineWidth = 2;
  const step = WIDTH / 24;
  context.beginPath();
  for (let x = 0; x <= WIDTH; x += step) {
    context.moveTo(x, 0);
    context.lineTo(x, HEIGHT);
  }
  for (let y = 0; y <= HEIGHT; y += step) {
    context.moveTo(0, y);
    context.lineTo(WIDTH, y);
  }
  context.stroke();

  context.fillStyle = "#ffffff";
  context.font = "700 88px sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  [
    ["BACK", 0],
    ["LEFT", 0.25],
    ["FRONT", 0.5],
    ["RIGHT", 0.75],
    ["BACK", 1],
  ].forEach(([label, u]) => context.fillText(label, u * WIDTH, HEIGHT / 2));
  return context.getImageData(0, 0, WIDTH, HEIGHT).data;
}

/** Bilinear lookup; wraps horizontally, clamps vertically. */
function samplePanorama(data, x, y, output, target) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  for (let channel = 0; channel < 3; channel += 1) {
    let value = 0;
    for (let j = 0; j < 2; j += 1) {
      for (let i = 0; i < 2; i += 1) {
        const column = (x0 + i + WIDTH) % WIDTH;
        const row = Math.min(HEIGHT - 1, Math.max(0, y0 + j));
        const weight = (i ? x - x0 : 1 - x + x0) * (j ? y - y0 : 1 - y + y0);
        value += data[(row * WIDTH + column) * 4 + channel] * weight;
      }
    }
    output[target + channel] = value;
  }
}

/** Render the built-in dual-fisheye sample and return it as a PNG blob. */
export function createSampleImage() {
  const panorama = drawPanorama();
  const context = context2d();
  const output = context.createImageData(WIDTH, HEIGHT);

  for (let py = 0; py < HEIGHT; py += 1) {
    for (let px = 0; px < WIDTH; px += 1) {
      const front = px < WIDTH / 2;
      const circle = front ? DEFAULT_DUAL.circle1 : DEFAULT_DUAL.circle2;
      const dx = ((px + 0.5) / WIDTH - circle.x) / circle.rx;
      const dy = (circle.y - (py + 0.5) / HEIGHT) / circle.ry;
      const rho = Math.hypot(dx, dy);
      const target = (py * WIDTH + px) * 4;
      output.data[target + 3] = 255;
      // Bleed past the rim so texture filtering never mixes in the black frame.
      if (rho > 1 + RIM_BLEED) continue;

      const shrink = Math.max(1, rho + 1e-9);
      const [x, y, z] = dualFisheyeDirection(dx / shrink, dy / shrink, front);
      const u = 0.5 + Math.atan2(x, -z) / (2 * Math.PI);
      const v = Math.acos(Math.min(1, Math.max(-1, y))) / Math.PI;
      samplePanorama(panorama, u * WIDTH - 0.5, v * HEIGHT - 0.5, output.data, target);
    }
  }
  context.putImageData(output, 0, 0);
  return new Promise((resolve) => {
    context.canvas.toBlob(resolve, "image/png");
  });
}
