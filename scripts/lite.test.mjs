import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from 'vite';
import { DEFAULT_OPTIONS, createDumplingsLoader } from 'dumplings-loader/lite';
import { createEffects } from '../src/cartoon.js';
import { createMotion } from '../src/motion.js';
import { createPlayback } from '../src/playback.js';
import { createNoiseField } from '../src/procedural.js';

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
