/**
 * Estimate lens circles from a still frame.
 *
 * Pure function over ImageData-like objects: { data: Uint8ClampedArray, width, height }.
 *
 * The lens disk is the only bright region inside the black frame, so its
 * bounding box is a square whose side is the disk diameter. This is robust for
 * both padded exports and disks that touch the frame edge (where a circle fit
 * would be biased by the clipped border). Each result carries the `region`
 * index so callers can map it back to the correct lens.
 *
 * Returns [{ x, y, r, confidence, region }] in source-image pixels.
 */

const luminance = (data, index) =>
  0.2126 * data[index] + 0.7152 * data[index + 1] + 0.0722 * data[index + 2];

function detectRegion(data, width, height, x0, regionWidth, threshold) {
  let minX = Infinity;
  let maxX = -1;
  let minY = Infinity;
  let maxY = -1;
  let count = 0;

  for (let y = 0; y < height; y += 1) {
    for (let x = x0; x < x0 + regionWidth; x += 1) {
      if (luminance(data, (y * width + x) * 4) > threshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        count += 1;
      }
    }
  }

  if (count < Math.max(32, regionWidth * height * 0.005)) return null;

  const boxWidth = maxX - minX + 1;
  const boxHeight = maxY - minY + 1;
  if (boxWidth < 8 || boxHeight < 8) return null;

  const radius = Math.min(boxWidth, boxHeight) / 2;
  const maxDimension = Math.min(regionWidth, height);
  if (radius < maxDimension * 0.08 || radius > maxDimension * 0.62) return null;

  return {
    x: (minX + maxX) / 2,
    y: (minY + maxY) / 2,
    r: radius,
    confidence: Math.min(boxWidth, boxHeight) / Math.max(boxWidth, boxHeight),
  };
}

export function detectCircles(imageData, options = {}) {
  const { count = 2, threshold = 12 } = options;

  const { data, width, height } = imageData || {};
  if (!data || !width || !height) return [];

  const half = Math.floor(width / 2);
  const regions =
    count === 1
      ? [[0, width]]
      : [
          [0, half],
          [half, width - half],
        ];

  const circles = [];
  regions.forEach(([x0, regionWidth], region) => {
    const circle = detectRegion(data, width, height, x0, regionWidth, threshold);
    if (circle) circles.push({ ...circle, region });
  });

  return circles;
}
