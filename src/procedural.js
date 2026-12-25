import {
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RedFormat,
  RepeatWrapping,
  SRGBColorSpace,
} from 'three';
import { smooth } from './utils.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Tileable fractal value noise, `size` x `size`, values in [0, 1].
 * Each octave interpolates a wrapped lattice, so the result repeats seamlessly.
 */
export function createNoiseField(size, { octaves = 4, baseCells = 4, persistence = 0.5, seed = 1 } = {}) {
  const random = mulberry32(seed);
  const out = new Float32Array(size * size);
  const maxCells = baseCells * 2 ** (octaves - 1);
  const rows = new Float64Array(maxCells * size);
  const lattice = new Float32Array(maxCells + 1);
  let amplitude = 1;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    const cells = baseCells * 2 ** o;
    // Interpolate each lattice row once and reuse it for every pixel row in the cell.
    for (let row = 0; row < cells; row++) {
      for (let i = 0; i < cells; i++) lattice[i] = random();
      lattice[cells] = lattice[0];
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * cells;
        const i = Math.floor(fx);
        rows[row * size + x] = lattice[i] + (lattice[i + 1] - lattice[i]) * smooth(fx - i);
      }
    }
    for (let y = 0; y < size; y++) {
      const fy = (y / size) * cells;
      const row = Math.floor(fy);
      const ty = smooth(fy - row);
      const top = row * size;
      const bottom = ((row + 1) % cells) * size;
      for (let x = 0; x < size; x++) {
        const v = rows[top + x];
        out[y * size + x] += (v + (rows[bottom + x] - v) * ty) * amplitude;
      }
    }
    total += amplitude;
    amplitude *= persistence;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

function texture(pixels, size, { format, colorSpace, repeat }) {
  // Upload the clamped bytes directly, without copying them through a canvas.
  const map = new DataTexture(new Uint8Array(pixels.buffer), size, size, format);
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  if (colorSpace) map.colorSpace = colorSpace;
  if (repeat) map.wrapS = map.wrapT = RepeatWrapping;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

/** Tangent-space normals from wrapped differences, so the water can scroll. */
export function createNoiseNormalMap(size = 256, { strength = 2, ...noise } = {}) {
  const height = createNoiseField(size, noise);
  const data = new Uint8ClampedArray(size * size * 4);
  const slope = strength * size * 0.02;
  for (let y = 0; y < size; y++) {
    const row = y * size;
    const prev = ((y + size - 1) % size) * size;
    const next = ((y + 1) % size) * size;
    for (let x = 0; x < size; x++) {
      const dx = (height[row + ((x + 1) % size)] - height[row + ((x + size - 1) % size)]) * slope;
      const dy = (height[next + x] - height[prev + x]) * slope;
      const scale = 127.5 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (row + x) * 4;
      data[i] = 127.5 - dx * scale;
      data[i + 1] = 127.5 - dy * scale;
      data[i + 2] = 127.5 + scale;
      data[i + 3] = 255;
    }
  }
  return texture(data, size, { repeat: true });
}

// The original greyscale maps were sampled as sRGB. Alpha and red-only data
// are linear, so apply the same conversion once per possible byte value.
const grey = new Color();
const linear = Uint8ClampedArray.from(
  { length: 256 },
  (_, i) => grey.setScalar(i / 255).convertSRGBToLinear().r * 255,
);

/** Mottled broth and its opacity share a single texture and noise sample. */
export function createBrothMap(centre, edge, size = 256) {
  const mottle = createNoiseField(size, { octaves: 5, baseCells: 3, persistence: 0.55, seed: 7 });
  const base = new Color(centre).convertLinearToSRGB().toArray();
  const rim = new Color(edge).convertLinearToSRGB().toArray();
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    const dy = (2 * y + 1) / size - 1;
    for (let x = 0; x < size; x++) {
      const dx = (2 * x + 1) / size - 1;
      const r = Math.min(1, Math.sqrt(dx * dx + dy * dy));
      const blend = Math.max(0, r * 2 - 1);
      const foam = Math.max(0, r - 0.8) * 1.75;
      const i = y * size + x;
      const noise = mottle[i] - 0.5;
      for (let k = 0; k < 3; k++) {
        const color = base[k] + (rim[k] - base[k]) * blend + noise * 0.07;
        data[i * 4 + k] = 255 * (color + (1 - color) * foam);
      }
      // Opacity rises slowly at first, then more steeply in the outer 30%.
      const fade = r < 0.7 ? 0.3 * (r / 0.7) : 0.3 + 0.7 * ((r - 0.7) / 0.3);
      const alpha = 0.66 + (0.92 - 0.66) * fade;
      data[i * 4 + 3] = linear[Math.round(255 * (alpha + noise * 0.1))];
    }
  }
  return texture(data, size, { colorSpace: SRGBColorSpace });
}

export function createDoughBumpMap(size = 256) {
  const grain = createNoiseField(size, { baseCells: 12, persistence: 0.6, seed: 3 });
  const data = new Uint8Array(grain.length);
  for (let i = 0; i < grain.length; i++) data[i] = linear[Math.round(128 + (grain[i] - 0.5) * 255 * 0.9)];
  return texture(data, size, { format: RedFormat, repeat: true });
}
