import { POT_RADIUS, RING_RADIUS } from './constants.js';
import { randomIn } from './utils.js';

const colors = Object.freeze({
  dough: '#f2e3c3',
  water: '#dbe8ee',
  waterEdge: '#b6c8d3',
  waterHighlight: '#ffffff',
  pot: '#c9ced4',
  potInside: '#8d949c',
  handle: '#2b2e33',
  shadow: '#3d4a55',
  outline: '#8a7454',
  label: 'currentColor',
});

export const cartoon = { name: 'cartoon', colors };

// Particle settings shared by the 2D and WebGL cartoon renderers.
export function createEffects(c, shadowOpacity = 0.28) {
  return {
    shadow: { y: 0.02, opacity: shadowOpacity },
    bubbles: {
      count: 30,
      opacity: 0.8,
      size: [0.1, 0.32],
      ttl: [0.7, 1.6],
      y: 0.3,
      radius: () =>
        Math.random() < 0.65 ? RING_RADIUS + randomIn(-1.3, 1.3) : randomIn(0, POT_RADIUS - 0.5),
    },
    steam: [
      {
        count: 10,
        opacity: 0.5,
        size: [1.6, 3],
        ttl: [3.5, 6],
        y: 1.5,
        drift: 0.4,
        radius: () => randomIn(0.3, POT_RADIUS - 0.4),
      },
    ],
    ripples: { color: c.waterHighlight, opacity: 0.3, count: 6, inner: 0.9 },
  };
}
