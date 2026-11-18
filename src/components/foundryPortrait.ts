const MAX_EDGE = 1280;
const INK = [42, 32, 26] as const;
const PAPER = [251, 240, 221] as const;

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
  const luminance = new Uint8Array(width * height);
  for (let i = 0; i < luminance.length; i++) {
    const offset = i * 4;
    luminance[i] = 0.2126 * pixels[offset] + 0.7152 * pixels[offset + 1] + 0.0722 * pixels[offset + 2];
  }

  let grainSeed = 1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const offset = i * 4;
      if (!pixels[offset + 3]) continue;

      const light = luminance[i];
      const horizontal = x > 0 && x < width - 1 ? luminance[i + 1] - luminance[i - 1] : 0;
      const vertical = y > 0 && y < height - 1 ? luminance[i + width] - luminance[i - width] : 0;
      const edge = Math.abs(horizontal) + Math.abs(vertical);
      const ink = Math.min(0.48, Math.max(0, (edge - 18) / 125));
      const tone = (light * 0.55 + 24 * Math.round(light / 24) * 0.45) / 255;
      grainSeed = (Math.imul(grainSeed, 1664525) + 1013904223) >>> 0;
      const grain = (grainSeed >>> 24) / 51 - 2.5;

      // Keep part of the original color so the paper palette preserves skin and hair tones.
      for (let channel = 0; channel < 3; channel++) {
        const paperTone = INK[channel] + (PAPER[channel] - INK[channel]) * tone;
        const color = pixels[offset + channel] * 0.5 + paperTone * 0.5;
        pixels[offset + channel] = color * (1 - ink) + INK[channel] * ink + grain;
      }
    }
  }

  context.putImageData(portrait, 0, 0);
  return canvas;
}
