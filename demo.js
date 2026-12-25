import { createDumplingsLoader as createLite } from './src/lite.js';

const byId = (id) => document.getElementById(id);
const look = byId('appearance');
const count = byId('count');
const orbit = byId('orbit');
const tumble = byId('tumble');
const axis = byId('axis');
const randomness = byId('randomness');
const paused = byId('paused');

// Supersample on standard and Retina displays. Use native resolution above 2×.
const density = window.devicePixelRatio || 1;
const pixelRatio = Math.max(2, density <= 2 ? density * 2 : density);
const samples = [
  {
    count: 5,
    tumbleSpeed: 2.4,
    colors: { water: '#f3dde2', waterEdge: '#d8b9c2', pot: '#e6dbe9', potInside: '#a58fae' },
  },
  {
    count: 3,
    spinAxis: 'radial',
    colors: { water: '#dcefe3', waterEdge: '#b5d3c0', pot: '#e9e0c4', potInside: '#b3a26f' },
  },
  { count: 5, appearance: 'realistic' },
];

let loader;
let swatches = [];
let lastFactory;
async function showLook() {
  const name = look.value;
  const lite = name === 'lite';
  const create = lite ? createLite : (await import('./src/index.js')).createDumplingsLoader;
  if (name !== look.value) return;
  loader?.destroy();
  loader = create(byId('main'), {
    appearance: lite ? 'cartoon' : name,
    pixelRatio,
    count: count.valueAsNumber,
    orbitSpeed: orbit.valueAsNumber,
    tumbleSpeed: tumble.valueAsNumber,
    spinAxis: axis.value,
    randomness: randomness.valueAsNumber,
    paused: paused.checked,
  });
  if (lastFactory === create) return;
  lastFactory = create;
  for (const sample of swatches) sample.destroy();
  swatches = Array.from(document.querySelectorAll('.tiny'), (el, i) =>
    create(el, {
      ...samples[i],
      appearance: lite ? 'cartoon' : samples[i].appearance,
      pixelRatio,
      label: '',
    }),
  );
}

if (new URLSearchParams(location.search).has('lite')) look.value = 'lite';
look.oninput = showLook;
count.oninput = () => {
  byId('countOut').value = count.value;
  loader?.setCount(count.valueAsNumber);
};
orbit.oninput = () => loader?.setSpeed({ orbit: orbit.valueAsNumber });
tumble.oninput = () => loader?.setSpeed({ tumble: tumble.valueAsNumber });
axis.oninput = () => loader?.setSpinAxis(axis.value);
randomness.oninput = () => {
  byId('randomnessOut').value = randomness.value;
  loader?.setRandomness(randomness.valueAsNumber);
};
paused.oninput = () => (paused.checked ? loader?.pause() : loader?.resume());
showLook();
