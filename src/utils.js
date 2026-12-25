export function randomIn(min, max) {
  return min + Math.random() * (max - min);
}

export const smooth = (t) => t * t * (3 - 2 * t);

// Ease between random targets in [-1, 1] with a fixed period chosen once per signal.
export function createSmoothNoise(minPeriod, maxPeriod) {
  const period = randomIn(minPeriod, maxPeriod);
  let from = randomIn(-1, 1);
  let to = randomIn(-1, 1);
  let time = Math.random() * period;
  return (dt) => {
    time += dt;
    while (time >= period) {
      time -= period;
      from = to;
      to = randomIn(-1, 1);
    }
    return from + (to - from) * smooth(time / period);
  };
}

// Offsets are distinct. Canvas sorts the stops by position when painting.
export function radial(ctx, x, y, radius, stops) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  for (const offset of Object.keys(stops)) gradient.addColorStop(Number(offset), stops[offset]);
  return gradient;
}
