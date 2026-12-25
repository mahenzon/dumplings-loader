import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { MeshBasicMaterial, Scene } from 'three';
import { build } from 'vite';
import { DEFAULT_OPTIONS, createDumplingsLoader } from 'dumplings-loader/lite';
import { createEffects } from '../src/cartoon.js';
import { createInstances } from '../src/instances.js';
import { createMotion } from '../src/motion.js';
import { createPlayback } from '../src/playback.js';
import {
  createBrothMap,
  createDoughBumpMap,
  createNoiseField,
  createNoiseNormalMap,
} from '../src/procedural.js';

test('Lite imports without a DOM and bundles without peers', async (t) => {
  const entry = fileURLToPath(import.meta.resolve('dumplings-loader/lite'));
  const [bundle] = await build({
    configFile: false,
    logLevel: 'silent',
    build: { write: false, lib: { entry, name: 'Lite', formats: ['iife'] } },
  });
  const [chunk] = bundle.output;
  assert.equal(bundle.output.length, 1);
  assert.deepEqual(chunk.imports, []);
  assert.deepEqual(chunk.dynamicImports, []);
  for (const id of Object.keys(chunk.modules)) {
    assert.doesNotMatch(id, /\/node_modules\//);
  }
  t.diagnostic(`Lite bundled as a single IIFE: ${gzipSync(chunk.code).length} bytes gzipped`);
  assert.equal(DEFAULT_OPTIONS.appearance, 'cartoon');
  assert.throws(() => createDumplingsLoader(null, { appearance: 'realistic' }), /only the cartoon/);
});

test('both renderers share the ring, flip axes, and count scaling', () => {
  const motion = createMotion(DEFAULT_OPTIONS, createEffects(DEFAULT_OPTIONS.colors));
  motion.update(1.5, DEFAULT_OPTIONS);
  const [first] = motion.dumplings;
  const { angle, spinZ, scale } = first;
  assert.equal(motion.dumplings.length, 7);
  assert.equal(motion.setCount(7), false);
  assert.equal(motion.dumplings[0], first, 'repeating the count must preserve the initial phases');
  for (const ripple of motion.ripples) {
    assert.ok(motion.dumplings.some((d) => Math.hypot(d.x - ripple.x, d.z - ripple.z) < 0.6));
  }
  motion.update(0.1, DEFAULT_OPTIONS);
  assert.ok(Math.abs(first.angle - angle - 0.035) < 1e-8);
  assert.ok(first.spinZ < spinZ);
  const stopped = { ...DEFAULT_OPTIONS, orbitSpeed: 0, tumbleSpeed: 0 };
  const before = [first.angle, first.spinZ];
  motion.update(0.1, stopped);
  assert.deepEqual([first.angle, first.spinZ], before);
  motion.update(0, { ...DEFAULT_OPTIONS, spinAxis: 'radial' });
  assert.ok(Math.abs(first.spinZ) <= 0.18);
  assert.equal(motion.setCount(14), true);
  assert.equal(motion.dumplings.length, 14);
  assert.ok(motion.dumplings[0].scale < scale);
  assert.equal(motion.dumplings[0], first, 'resizing the ring should retain existing phases');
});

test('the 3D entry accepts only declared appearance names', async () => {
  const full = await import('dumplings-loader');
  assert.deepEqual(full.APPEARANCE_NAMES, ['cartoon', 'realistic']);
  for (const appearance of ['lite', 'constructor', 'toString']) {
    assert.throws(() => full.createDumplingsLoader(null, { appearance }), /unknown appearance/);
  }
});

test('lower knob detail leaves the default geometry and body shape intact', async () => {
  const { createDumplingGeometry } = await import('dumplings-loader');
  const full = createDumplingGeometry();
  const small = createDumplingGeometry({ knobSegments: 12 });
  assert.equal(full.index.count / 3, 6480);
  assert.ok(small.index.count < full.index.count);
  assert.deepEqual(small.boundingBox, full.boundingBox);
});

test('knob indices stay in range when the body fills a 16-bit index buffer', async () => {
  const { createDumplingGeometry } = await import('dumplings-loader');
  const large = createDumplingGeometry({ uSegments: 255, vSegments: 256 });
  const knob = large.index.array.subarray(255 * 256 * 6);
  assert.ok(knob instanceof Uint32Array && knob.length > 0);
  assert.ok(knob.every((i) => i >= 65536 && i < large.attributes.position.count));
});

test('WebGL shares mesh detail with the outline and reuses buffers across count changes', () => {
  const scene = new Scene();
  const options = DEFAULT_OPTIONS;
  const effects = createEffects(options.colors);
  const { update, resize } = createInstances(
    {
      scene,
      options,
      renderer: { shadowMap: { enabled: false } },
      outline: new MeshBasicMaterial(),
      track: (r) => r,
    },
    { ...effects, restHeight: 0 },
  );
  update(1.5, options);
  const [dough, outline] = scene.children.filter((mesh) => mesh.isInstancedMesh);
  resize(193);
  const full = dough.geometry;
  resize(192);
  assert.ok(dough.geometry.index.count < full.index.count);
  assert.equal(outline.geometry, dough.geometry);
  resize(320);
  assert.equal(dough.geometry, full);
  const layers = scene.children.filter((mesh) => mesh.geometry.isInstancedBufferGeometry);
  assert.equal(layers.length, 4);
  for (const { geometry } of layers) {
    assert.equal(geometry.attributes.particle.array.length, geometry.instanceCount * 4);
  }
  const shadow = layers.find((mesh) => mesh.position.y === effects.shadow.y).geometry;
  const bubbles = layers.find((mesh) => mesh.position.y === effects.bubbles.y).geometry.attributes.particle;
  const version = bubbles.version;
  for (const count of [3, 20, 2, 8, 9]) {
    update(0, { ...options, count });
    assert.equal(shadow.instanceCount, count);
    assert.equal(dough.count, count);
    assert.equal(outline.instanceMatrix, dough.instanceMatrix);
    assert.ok(shadow.attributes.particle.getW(count - 1) > 0);
    assert.equal(bubbles.version, version);
  }
  const matrices = dough.instanceMatrix;
  const particles = shadow.attributes.particle;
  update(0, { ...options, count: 10 });
  assert.equal(dough.instanceMatrix, matrices);
  assert.equal(shadow.attributes.particle, particles);
  assert.deepEqual(matrices.updateRanges, [{ start: 0, count: 10 * 16 }]);
  assert.deepEqual(particles.updateRanges, [{ start: 0, count: 10 * 4 }]);
  update(0, { ...options, count: matrices.count });
  assert.deepEqual(matrices.updateRanges, []);
  assert.deepEqual(particles.updateRanges, []);
});

test('disabling effects skips their particles', () => {
  const options = { ...DEFAULT_OPTIONS, bubbles: false, steam: false, ripples: false, shadows: false };
  const motion = createMotion(options, createEffects(options.colors));
  motion.update(1.5, options);
  assert.deepEqual(motion.bubbles, []);
  assert.deepEqual(motion.steamLayers, []);
  assert.deepEqual(motion.ripples, []);
  assert.deepEqual(motion.shadows, []);
});

test('contact shadows follow individual heights and live count changes', () => {
  const motion = createMotion(DEFAULT_OPTIONS, createEffects(DEFAULT_OPTIONS.colors));
  motion.dumplings[0].bobPhase = Math.PI / 2;
  motion.dumplings[1].bobPhase = -Math.PI / 2;
  motion.update(0, DEFAULT_OPTIONS);
  const [high, low] = motion.shadows;
  assert.ok(high.opacity < low.opacity && high.scale > low.scale);

  motion.update(0, { ...DEFAULT_OPTIONS, count: 2 });
  assert.equal(motion.shadows.length, 2);
  assert.ok(motion.shadows.every((s) => Number.isFinite(s.x) && s.scale > 0));
});

test('seeded noise interpolates across both edges of the repeating tile', () => {
  const options = { baseCells: 2, octaves: 1, seed: 7 };
  const [a, b, c, d] = createNoiseField(2, options);
  const tile = createNoiseField(4, options);
  assert.equal(tile[3], Math.fround((b + a) / 2));
  assert.equal(tile[12], Math.fround((c + a) / 2));
  assert.equal(tile[15], Math.fround((a + b + c + d) / 4));
});

test('realistic maps pack opacity and height into the channels sampled by the materials', () => {
  const size = 64;
  const { data } = createBrothMap('#ff0000', '#0000ff', size).image;
  const centre = 4 * (size * (size / 2) + size / 2);
  const rim = 4 * (size / 2);
  assert.ok(data[centre] > 240 && data[centre + 2] < 15);
  assert.ok(data[rim + 2] > 240 && data[rim] < 120);
  assert.ok(data[centre + 3] > 0 && data[centre + 3] < data[rim + 3]);
  const bump = createDoughBumpMap(size).image.data;
  assert.equal(bump.length, size * size);
  assert.ok(bump.some((v) => v !== bump[0]));
  const flat = createNoiseNormalMap(size, { strength: 0 }).image.data;
  assert.deepEqual([...flat.slice(0, 4)], [128, 128, 255, 255]);
});

function frameQueue() {
  const pending = new Map();
  let id = 0;
  return {
    pending,
    requestAnimationFrame(callback) {
      pending.set(id, callback);
      return id++;
    },
    cancelAnimationFrame(key) {
      pending.delete(key);
    },
    tick(time) {
      for (const [key, callback] of [...pending]) {
        if (pending.delete(key)) callback(time);
      }
    },
  };
}

test('pause paints pending controls once, static controls repaint without a loop', () => {
  const queue = frameQueue();
  const draws = [];
  const playback = createPlayback((dt) => draws.push(dt), queue);
  playback.start();
  playback.invalidate();
  playback.invalidate();
  assert.deepEqual(draws, []);
  playback.stop();
  assert.deepEqual(draws, [0]);
  playback.invalidate();
  assert.deepEqual(draws, [0, 0]);
  playback.start();
  playback.invalidate();
  playback.stop({ discard: true });
  assert.deepEqual(draws, [0, 0]);
  assert.equal(queue.pending.size, 0);
});

test('stopping or restarting during a render never leaves an extra frame', () => {
  const queue = frameQueue();
  let draws = 0;
  const playback = createPlayback(() => {
    playback.stop();
    if (++draws === 1) playback.start();
  }, queue);
  playback.start();
  playback.start();
  assert.equal(queue.pending.size, 1);
  queue.tick(0);
  assert.equal(queue.pending.size, 1);
  queue.tick(16);
  assert.equal(queue.pending.size, 0);
  assert.equal(draws, 2);
});
