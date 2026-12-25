import { CanvasTexture, Color, SRGBColorSpace } from 'three';
import { radial } from './utils.js';

function canvasTexture(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  draw((x, y, radius, stops) => {
    ctx.fillStyle = radial(ctx, x * size, y * size, radius * size, stops);
    ctx.fillRect(0, 0, size, size);
  });
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

// Use the same colour parser as the meshes, including named and rgb() colours.
function withAlpha(color) {
  const hex = new Color(color).getHexString();
  return (alpha) =>
    `#${hex}${Math.round(alpha * 255)
      .toString(16)
      .padStart(2, '0')}`;
}

/** Soft radial falloff for shadows and steam. */
export function createSoftTexture(color, falloff) {
  const tint = withAlpha(color);
  const stops = {};
  for (let i = 0; i <= 8; i++) stops[i / 8] = tint((1 - i / 8) ** falloff);
  return canvasTexture(128, (paint) => paint(0.5, 0.5, 0.5, stops));
}

/** The realistic bubble has a thinner wall and a specular highlight. */
export function createBubbleTexture(ring = false) {
  return canvasTexture(64, (paint) => {
    const stops = ring
      ? { 0: '#ffffff14', 0.72: '#ffffff2e', 0.86: '#ffffffe6', 1: '#fff0' }
      : { 0: '#ffffff8c', 0.7: '#ffffffb3', 0.9: '#fffffff2', 1: '#fff0' };
    paint(0.5, 0.5, 0.45, stops);
    if (ring) paint(0.36, 0.34, 0.14, { 0: '#fffffff2', 1: '#fff0' });
  });
}

export function createWaterTexture(centre, edge, highlight) {
  const tint = withAlpha(highlight);
  return canvasTexture(512, (paint) => {
    paint(0.5, 0.5, 0.5, { 0.65: centre, 1: edge });
    paint(0.36, 0.34, 0.42, { 0: tint(0.32), 1: tint(0) });
  });
}
