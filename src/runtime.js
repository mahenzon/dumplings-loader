import { colors as cartoonColors } from './cartoon.js';
import { createPlayback } from './playback.js';
import STYLE from './loader.css?inline';

export const DEFAULT_OPTIONS = Object.freeze({
  appearance: 'cartoon', // 'cartoon' | 'realistic' (read once on mount)
  count: 7,
  orbitSpeed: 0.35, // rad/s, whole ring drifts around the pot
  tumbleSpeed: 1.7, // rad/s, each pelmen flips over its tangent axis
  spinAxis: 'tangent', // 'tangent' | 'radial' | 'mixed'
  bob: 1, // vertical bobbing multiplier (visible through the contact shadow)
  // 0..1: smooth random drift of each pelmen's slot, radius, tumble speed, tilt and yaw so the ring
  // looks less mechanical. With zero drift the initial phases are still randomized.
  randomness: 0,
  label: 'Loading',
  labelPosition: 'top', // 'top' | 'bottom' | 'none'
  outline: false, // soft ink outline around meshes (off by default: subtler look)
  bubbles: true,
  steam: true,
  ripples: true,
  shadows: true,
  paused: false,
  reducedMotion: 'auto', // 'auto' | true | false
  pixelRatio: null, // null → min(devicePixelRatio, 2), scaled down a little by the realistic appearance
  // Palette of the default (cartoon) appearance. Each appearance ships its own defaults;
  // anything you pass in `colors` overrides them.
  colors: cartoonColors,
});

function countOf(value) {
  const count = Math.round(value);
  return Number.isSafeInteger(count) ? Math.max(1, count) : DEFAULT_OPTIONS.count;
}

const randomnessOf = (value) => Math.min(1, Math.max(0, Number(value) || 0));

// Both renderers use the same DOM, controls, sizing and playback policy.
export function mountLoader(container, userOptions, appearanceModule, createRenderer) {
  if (!container) throw new Error('dumplings-loader: container element is required');
  const colors = { ...appearanceModule.colors, ...userOptions.colors };
  let options = {
    ...DEFAULT_OPTIONS,
    ...userOptions,
    colors,
    appearance: appearanceModule.name,
    count: countOf(userOptions.count),
    randomness: randomnessOf(userOptions.randomness),
    reducedMotion: userOptions.reducedMotion ?? DEFAULT_OPTIONS.reducedMotion,
  };
  for (const key of ['orbitSpeed', 'tumbleSpeed', 'bob']) {
    if (!Number.isFinite(options[key])) options[key] = DEFAULT_OPTIONS[key];
  }
  if (!Number.isFinite(options.pixelRatio) || options.pixelRatio <= 0) options.pixelRatio = null;

  // ---------- DOM ----------
  const root = document.createElement('div');
  root.className = 'dl-root';
  root.dataset.appearance = appearanceModule.name;
  const style = document.createElement('style');
  style.textContent = STYLE;
  root.appendChild(style);

  const stage = document.createElement('div');
  stage.className = 'dl-stage';
  stage.setAttribute('part', 'stage');
  root.appendChild(stage);

  const label = document.createElement('div');
  label.className = 'dl-label';
  label.setAttribute('part', 'label');
  label.setAttribute('role', 'status');
  label.setAttribute('aria-live', 'polite');
  const labelText = document.createElement('span');
  const dots = document.createElement('span');
  dots.className = 'dl-dots';
  dots.setAttribute('aria-hidden', 'true');
  dots.innerHTML = '<span>.</span><span>.</span><span>.</span>';
  label.append(labelText, dots);
  root.appendChild(label);

  const applyLabel = () => {
    const text = options.label ?? '';
    const position = options.labelPosition;
    labelText.textContent = text;
    label.style.color = colors.label;
    label.style.display = text && position !== 'none' ? '' : 'none';
    label.classList.toggle('dl-label-top', position === 'top');
  };
  applyLabel();
  const view = createRenderer(options, appearanceModule);
  stage.appendChild(view.handle.canvas);
  container.appendChild(root);

  // ---------- Animation ----------
  const reducedMotionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const reducedMotion = () =>
    options.reducedMotion === 'auto' ? Boolean(reducedMotionQuery?.matches) : Boolean(options.reducedMotion);

  let visible = true;
  let destroyed = false;

  const playback = createPlayback((dt) => {
    view.update(dt, options);
    view.render();
  });

  const syncPlayback = () => {
    if (destroyed) return;
    const reduced = reducedMotion();
    const running = !(options.paused || !visible || document.hidden || reduced);
    dots.classList.toggle('dl-static', reduced);
    dots.classList.toggle('dl-paused', !running);
    if (running) playback.start();
    else playback.stop();
  };

  // Advance before the first paint, even if the loader starts paused or reduced.
  view.update(1.5, options);
  let lastWidth, lastHeight;
  const resize = () => {
    if (destroyed) return;
    const width = stage.clientWidth || 1;
    const height = stage.clientHeight || width;
    if (width === lastWidth && height === lastHeight) return;
    lastWidth = width;
    lastHeight = height;
    view.resize(width, height);
    view.render();
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(stage);
  resize();

  const intersectionObserver =
    typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver((entries) => {
          visible = entries[entries.length - 1].isIntersecting;
          syncPlayback();
        })
      : null;
  intersectionObserver?.observe(stage);
  document.addEventListener('visibilitychange', syncPlayback);
  reducedMotionQuery?.addEventListener?.('change', syncPlayback);
  syncPlayback();

  return {
    element: root,
    ...view.handle,
    get options() {
      return options;
    },
    get appearance() {
      return appearanceModule.name;
    },
    setCount(value) {
      const count = countOf(value);
      if (destroyed || !view.setCount(count)) return;
      options = { ...options, count };
      playback.invalidate();
    },
    setSpeed({ orbit, tumble } = {}) {
      options = {
        ...options,
        ...(Number.isFinite(orbit) ? { orbitSpeed: orbit } : {}),
        ...(Number.isFinite(tumble) ? { tumbleSpeed: tumble } : {}),
      };
    },
    setSpinAxis(spinAxis) {
      if (destroyed || options.spinAxis === spinAxis) return;
      options = { ...options, spinAxis };
      playback.invalidate();
    },
    setRandomness(level) {
      options = { ...options, randomness: randomnessOf(level) };
    },
    setLabel(text, position) {
      options = { ...options, label: text, labelPosition: position ?? options.labelPosition };
      applyLabel();
    },
    pause() {
      options = { ...options, paused: true };
      syncPlayback();
    },
    resume() {
      options = { ...options, paused: false };
      syncPlayback();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      playback.stop({ discard: true });
      resizeObserver.disconnect();
      intersectionObserver?.disconnect();
      document.removeEventListener('visibilitychange', syncPlayback);
      reducedMotionQuery?.removeEventListener?.('change', syncPlayback);
      view.destroy?.();
      root.remove();
    },
  };
}
