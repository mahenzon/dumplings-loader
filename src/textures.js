import { CanvasTexture, Color, SRGBColorSpace } from 'three';

export function canvasTexture(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

// Use the same colour parser as the meshes, including named and rgb() colours.
export function withAlpha(color) {
  const hex = new Color(color).getHexString();
  return (alpha) =>
    `#${hex}${Math.round(alpha * 255)
      .toString(16)
      .padStart(2, '0')}`;
}

/** Soft radial falloff for shadows and steam. */
export function createSoftTexture(color, falloff) {
  const tint = withAlpha(color);
  return canvasTexture(128, (ctx, s) => {
    const c = s / 2;
    const gradient = ctx.createRadialGradient(c, c, 0, c, c, c);
    for (let i = 0; i <= 8; i++) gradient.addColorStop(i / 8, tint((1 - i / 8) ** falloff));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, s, s);
  });
}

/** The realistic bubble has a thinner wall and a specular highlight. */
export function createBubbleTexture(ring = false) {
  return canvasTexture(64, (ctx, s) => {
    const c = s / 2;
    const body = ctx.createRadialGradient(c, c, 0, c, c, c * 0.9);
    body.addColorStop(0, ring ? '#ffffff14' : '#ffffff8c');
    body.addColorStop(ring ? 0.72 : 0.7, ring ? '#ffffff2e' : '#ffffffb3');
    body.addColorStop(ring ? 0.86 : 0.9, ring ? '#ffffffe6' : '#fffffff2');
    body.addColorStop(1, '#fff0');
    ctx.fillStyle = body;
    ctx.fillRect(0, 0, s, s);
    if (!ring) return;
    const dot = ctx.createRadialGradient(s * 0.36, s * 0.34, 0, s * 0.36, s * 0.34, s * 0.14);
    dot.addColorStop(0, '#fffffff2');
    dot.addColorStop(1, '#fff0');
    ctx.fillStyle = dot;
    ctx.fillRect(0, 0, s, s);
  });
}
