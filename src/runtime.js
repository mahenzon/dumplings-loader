import { cartoon } from './cartoon.js';
import { createPlayback } from './playback.js';
import STYLE from './loader.css?inline';

export const DEFAULT_OPTIONS = Object.freeze({
  appearance: cartoon.name, // 'cartoon' | 'realistic' (read once on mount)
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
  colors: cartoon.colors,
});

function countOf(value) {
  const count = Math.round(value);
  return Number.isSafeInteger(count) ? Math.max(1, count) : DEFAULT_OPTIONS.count;
}

const randomnessOf = (value) => Math.min(1, Math.max(0, Number(value) || 0));

function append(parent, tag, className) {
  const child = document.createElement(tag);
  if (className) child.className = className;
  return parent.appendChild(child);
}

// Both renderers use the same DOM, controls, sizing and playback policy.
export function mountLoader(container, userOptions, appearanceModule, createRenderer) {
  if (!container) throw new Error('dumplings-loader: container element is required');
  const { name, pixelRatioScale = 1 } = appearanceModule;
  const colors = { ...appearanceModule.colors, ...userOptions.colors };
  let options = {
    ...DEFAULT_OPTIONS,
    ...userOptions,
    colors,
    appearance: name,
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
  root.dataset.appearance = name;
  append(root, 'style').textContent = STYLE;
  const stage = append(root, 'div', 'dl-stage');
  stage.setAttribute('part', 'stage');
  const label = append(root, 'div', 'dl-label');
  label.setAttribute('part', 'label');
  label.setAttribute('role', 'status');
  label.setAttribute('aria-live', 'polite');
  label.style.color = colors.label;
  const labelText = append(label, 'span');
  const dots = append(label, 'span', 'dl-dots');
  dots.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 3; i++) append(dots, 'span').textContent = '.';

  const applyLabel = () => {
    const { label: text, labelPosition } = options;
    labelText.textContent = text ?? '';
    label.style.display = text && labelPosition !== 'none' ? '' : 'none';
    label.classList.toggle('dl-label-top', labelPosition === 'top');
  };
  applyLabel();
  const view = createRenderer(options, appearanceModule);
  stage.appendChild(view.handle.canvas);
  container.appendChild(root);

  // ---------- Animation ----------
  const media =
    options.reducedMotion === 'auto' ? window.matchMedia?.('(prefers-reduced-motion: reduce)') : null;

  let visible = true;
  let destroyed = false;

  const playback = createPlayback((dt) => {
    view.update(dt, options);
    view.render();
  });

  const syncPlayback = () => {
    if (destroyed) return;
    const reduced = options.reducedMotion === true || media?.matches === true;
    const running = !(options.paused || !visible || document.hidden || reduced);
    dots.classList.toggle('dl-static', reduced);
    dots.classList.toggle('dl-paused', !running);
    if (running) playback.start();
    else playback.stop();
  };

  // Advance before the first paint, even if the loader starts paused or reduced.
  view.update(1.5, options);
  let lastWidth, lastHeight, lastRatio;
  const resize = () => {
    if (destroyed) return;
    const width = stage.clientWidth || 1;
    const height = stage.clientHeight || width;
    const ratio = options.pixelRatio ?? Math.min(window.devicePixelRatio || 1, 2) * pixelRatioScale;
    if (width === lastWidth && height === lastHeight && ratio === lastRatio) return;
    lastWidth = width;
    lastHeight = height;
    lastRatio = ratio;
    view.resize(width, height, ratio);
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
  media?.addEventListener?.('change', syncPlayback);
  syncPlayback();

  function setOptions(changes, apply) {
    if (destroyed) return;
    for (const key in changes) {
      if (options[key] === changes[key]) continue;
      options = { ...options, ...changes };
      apply?.();
      return;
    }
  }

  return {
    element: root,
    ...view.handle,
    get options() {
      return options;
    },
    get appearance() {
      return name;
    },
    setCount: (value) => setOptions({ count: countOf(value) }, playback.invalidate),
    setSpinAxis: (spinAxis) => setOptions({ spinAxis }, playback.invalidate),
    setRandomness: (level) => setOptions({ randomness: randomnessOf(level) }),
    setSpeed({ orbit, tumble } = {}) {
      setOptions({
        orbitSpeed: Number.isFinite(orbit) ? orbit : options.orbitSpeed,
        tumbleSpeed: Number.isFinite(tumble) ? tumble : options.tumbleSpeed,
      });
    },
    setLabel(text, position) {
      setOptions({ label: text, labelPosition: position ?? options.labelPosition }, applyLabel);
    },
    pause: () => setOptions({ paused: true }, syncPlayback),
    resume: () => setOptions({ paused: false }, syncPlayback),
    destroy() {
      if (destroyed) return;
      destroyed = true;
      playback.stop({ discard: true });
      resizeObserver.disconnect();
      intersectionObserver?.disconnect();
      document.removeEventListener('visibilitychange', syncPlayback);
      media?.removeEventListener?.('change', syncPlayback);
      view.destroy?.();
      root.remove();
    },
  };
}
