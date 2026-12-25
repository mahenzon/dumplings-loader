import { createDumplingsLoader as createLite } from './src/lite.js';

const byId = (id) => document.getElementById(id);
const look = byId('appearance');
const count = byId('count');
const orbit = byId('orbit');
const tumble = byId('tumble');
const axis = byId('axis');
const randomness = byId('randomness');
const playback = byId('playback');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const loaders = [];
let paused = motion.matches;

// Supersample on standard and Retina displays. Use native resolution above 2×.
const density = window.devicePixelRatio || 1;
const pixelRatio = Math.max(2, density <= 2 ? density * 2 : density);

async function mount(stage) {
  const lite = stage.id === 'lite';
  stage.textContent = 'Loading…';
  try {
    const create = lite ? createLite : (await import('./src/loader.js')).createDumplingsLoader;
    stage.textContent = '';
    loaders.push(
      create(stage, {
        appearance: lite ? 'cartoon' : stage.id,
        label: '',
        pixelRatio,
        count: count.valueAsNumber,
        orbitSpeed: orbit.valueAsNumber,
        tumbleSpeed: tumble.valueAsNumber,
        spinAxis: axis.value,
        randomness: randomness.valueAsNumber,
        paused,
        reducedMotion: false,
      }),
    );
  } catch {
    stage.textContent = lite ? 'Canvas unavailable' : 'WebGL unavailable';
  }
}

function showLook() {
  for (const stage of document.querySelectorAll('.stage')) {
    const visible = look.value === 'all' || look.value === stage.id;
    stage.parentElement.hidden = !visible;
    // The loader automatically stops when hidden and resizes when shown again.
    if (visible && !stage.hasChildNodes()) mount(stage);
  }
}

function setPaused(value) {
  paused = value;
  playback.textContent = paused ? 'Play' : 'Pause';
  playback.classList.toggle('play', paused);
  for (const loader of loaders) {
    if (paused) loader.pause();
    else loader.resume();
  }
}

function bindRange(input, update) {
  const output = document.querySelector(`output[for="${input.id}"]`);
  output.value = input.value;
  input.oninput = () => {
    output.value = input.value;
    for (const loader of loaders) update(loader, input.valueAsNumber);
  };
}

if (new URLSearchParams(location.search).has('lite')) look.value = 'lite';
look.oninput = showLook;
bindRange(count, (loader, value) => loader.setCount(value));
bindRange(orbit, (loader, value) => loader.setSpeed({ orbit: value }));
bindRange(tumble, (loader, value) => loader.setSpeed({ tumble: value }));
bindRange(randomness, (loader, value) => loader.setRandomness(value));
axis.oninput = () => loaders.forEach((loader) => loader.setSpinAxis(axis.value));
playback.onclick = () => setPaused(!paused);
motion.onchange = () => setPaused(motion.matches);
setPaused(paused);
showLook();
