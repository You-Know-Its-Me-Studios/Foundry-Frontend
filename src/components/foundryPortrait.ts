const MAX_EDGE = 768;
const INK = [35, 28, 23] as const;
const SHADOW = [59, 43, 35] as const;
const PAPER = [248, 241, 225] as const;
const BRUSH_WEIGHTS = [1, 4, 7, 9, 7, 4, 1];
const COLOR_WEIGHTS = Float32Array.from({ length: 3 * 255 + 1 }, (_, difference) =>
  Math.exp(-((difference / 95) ** 2))
);

/** Smooth within a color region while retaining the boundaries that will become ink lines. */
function smoothColors(
  source: Uint8ClampedArray,
  target: Uint8ClampedArray,
  width: number,
  height: number,
  step: number,
  horizontal: boolean
) {
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const offset = (y * width + x) * 4;
      const alpha = source[offset + 3];
      target[offset + 3] = alpha;
      if (alpha === 0) continue;

      const red = source[offset];
      const green = source[offset + 1];
      const blue = source[offset + 2];
      let weightSum = 0;
      let redSum = 0;
      let greenSum = 0;
      let blueSum = 0;
      for (let tap = 0; tap < BRUSH_WEIGHTS.length; tap++) {
        const distance = (tap - 3) * step;
        const sampleX = horizontal ? Math.max(0, Math.min(width - 1, x + distance)) : x;
        const sampleY = horizontal ? y : Math.max(0, Math.min(height - 1, y + distance));
        const sample = (sampleY * width + sampleX) * 4;
        const difference =
          Math.abs(red - source[sample]) +
          Math.abs(green - source[sample + 1]) +
          Math.abs(blue - source[sample + 2]);
        const weight = BRUSH_WEIGHTS[tap] * COLOR_WEIGHTS[difference] * source[sample + 3];
        weightSum += weight;
        redSum += source[sample] * weight;
        greenSum += source[sample + 1] * weight;
        blueSum += source[sample + 2] * weight;
      }
      target[offset] = redSum / weightSum;
      target[offset + 1] = greenSum / weightSum;
      target[offset + 2] = blueSum / weightSum;
    }
  }
}

function colorDifference(pixels: Uint8ClampedArray, first: number, second: number) {
  if (!pixels[first + 3] || !pixels[second + 3]) return 0;
  return (
    (Math.abs(pixels[first] - pixels[second]) +
      Math.abs(pixels[first + 1] - pixels[second + 1]) +
      Math.abs(pixels[first + 2] - pixels[second + 2])) /
    3
  );
}

export function renderFoundryPortrait(image: HTMLImageElement) {
  const scale = Math.min(1, MAX_EDGE / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("The photo could not be rendered.");
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, width, height);

  const portrait = context.getImageData(0, 0, width, height);
  const pixels = portrait.data;
  const brush = new Uint8ClampedArray(pixels.length);
  const detail = new Uint8ClampedArray(pixels.length);
  // A fine pass clears photo texture before a wider pass groups the painted shapes.
  smoothColors(pixels, brush, width, height, 1, true);
  smoothColors(brush, detail, width, height, 1, false);
  const brushStep = Math.max(2, Math.round(Math.min(width, height) / 180));
  smoothColors(detail, brush, width, height, brushStep, true);
  smoothColors(brush, detail, width, height, brushStep, false);

  const lineWidth = Math.max(1, Math.round(Math.min(width, height) / 280));
  let grainSeed = 1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const offset = i * 4;
      if (!pixels[offset + 3]) continue;

      const left = (y * width + Math.max(0, x - lineWidth)) * 4;
      const right = (y * width + Math.min(width - 1, x + lineWidth)) * 4;
      const top = (Math.max(0, y - lineWidth) * width + x) * 4;
      const bottom = (Math.min(height - 1, y + lineWidth) * width + x) * 4;
      const edge = Math.hypot(
        colorDifference(detail, left, right),
        colorDifference(detail, top, bottom)
      );
      const edgeStrength = Math.min(1, Math.max(0, (edge - 14) / 25));
      const ink = edgeStrength * edgeStrength * (3 - 2 * edgeStrength) * 0.96;

      const light =
        0.2126 * detail[offset] + 0.7152 * detail[offset + 1] + 0.0722 * detail[offset + 2];
      const band = Math.min(6, Math.max(0, ((light - 14) / 227) * 6));
      const bandIndex = Math.floor(band);
      const transition = Math.max(0, Math.min(1, (band - bandIndex - 0.4) * 5));
      const tone = (bandIndex + transition) / 6;
      grainSeed = (Math.imul(grainSeed, 1664525) + 1013904223) >>> 0;
      const grain = (grainSeed >>> 24) / 64 - 2;

      // Build the fills from flat bands while retaining differences in skin, hair, and clothing colors.
      for (let channel = 0; channel < 3; channel++) {
        const paperTone = SHADOW[channel] + (PAPER[channel] - SHADOW[channel]) * tone;
        const chroma = 18 * Math.round((detail[offset + channel] - light) / 18);
        const color = paperTone + chroma;
        pixels[offset + channel] = color * (1 - ink) + INK[channel] * ink + grain;
      }
    }
  }

  context.putImageData(portrait, 0, 0);
  return canvas;
}
