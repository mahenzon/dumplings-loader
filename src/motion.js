import { DUMPLING_SCALE, RING_RADIUS } from './constants.js';
import { createSmoothNoise, randomIn } from './utils.js';

// The simulation only updates world-space coordinates, dimensions and opacity.
// WebGL consumes them as transforms and materials, Canvas as drawing parameters.
export function createMotion(initial, appearance) {
  let dumplings = [];
  const setCount = (n) => {
    if (n === dumplings.length) return false;
    dumplings = [];
    // Shrink pelmeni when the ring gets crowded (each one is ~2.2 units wide).
    const scale = Math.min(DUMPLING_SCALE, (Math.PI * 2 * RING_RADIUS) / n / 2.4);
    // How far `randomness` may push a pelmen along the ring: a share of its slot, so neighbours
    // on a crowded ring do not pile up.
    const slotDrift = Math.min(0.12, ((Math.PI * 2) / n) * 0.12);
    for (let i = 0; i < n; i++) {
      dumplings.push({
        scale,
        baseAngle: (i / n) * Math.PI * 2 + randomIn(-0.08, 0.08),
        radius: RING_RADIUS + randomIn(-0.12, 0.12),
        tumbleRate: randomIn(0.85, 1.15),
        tumblePhase: randomIn(0, Math.PI * 2),
        bobPhase: randomIn(0, Math.PI * 2),
        bobRate: randomIn(1.6, 2.3),
        wobblePhase: randomIn(0, Math.PI * 2),
        baseYaw: randomIn(-0.25, 0.25),
        slotDrift,
        // Independent smooth noise per channel, only advanced while `randomness` > 0.
        noise: {
          orbit: createSmoothNoise(randomIn(2.5, 4)),
          radius: createSmoothNoise(randomIn(2, 3.5)),
          tumble: createSmoothNoise(randomIn(1, 2)),
          tilt: createSmoothNoise(randomIn(1.5, 2.5)),
          yaw: createSmoothNoise(randomIn(3, 5)),
          bob: createSmoothNoise(randomIn(2, 3)),
        },
        tumbleDrift: 0, // accumulated extra flip angle from the tumble-speed noise
      });
    }
    return true;
  };
  setCount(initial.count);

  const particles = (count) => Array.from({ length: count }, () => ({}));
  const bubbleConfig = initial.bubbles ? appearance.bubbles : null;
  const bubbles = bubbleConfig ? particles(bubbleConfig.count) : [];
  const steamLayers = initial.steam
    ? appearance.steam.map((layer) => ({ layer, sprites: particles(layer.count) }))
    : [];
  const rippleConfig = initial.ripples ? appearance.ripples : null;
  const ripples = rippleConfig ? particles(rippleConfig.count) : [];

  const spawnBubble = (b) => {
    const angle = Math.random() * Math.PI * 2;
    const radius = bubbleConfig.radius();
    b.originX = Math.cos(angle) * radius;
    b.originZ = Math.sin(angle) * radius;
    b.size = randomIn(...bubbleConfig.size);
    b.ttl = randomIn(...bubbleConfig.ttl);
    b.life = 0;
  };

  const spawnSteam = (s, layer) => {
    const angle = Math.random() * Math.PI * 2;
    const radius = randomIn(...layer.radius);
    s.originX = Math.cos(angle) * radius;
    s.originZ = Math.sin(angle) * radius;
    s.size = randomIn(...layer.size);
    s.ttl = randomIn(...layer.ttl);
    s.drift = randomIn(-layer.drift, layer.drift);
    s.life = 0;
  };

  bubbles.forEach((b) => {
    spawnBubble(b);
    b.life = Math.random() * b.ttl;
  });
  steamLayers.forEach(({ layer, sprites }) =>
    sprites.forEach((s) => {
      spawnSteam(s, layer);
      s.life = Math.random() * s.ttl;
    }),
  );

  const spawnRipple = (r) => {
    const d = dumplings[Math.floor(Math.random() * dumplings.length)];
    r.x = d.x + randomIn(-0.4, 0.4);
    r.z = d.z + randomIn(-0.4, 0.4);
    r.ttl = randomIn(1.3, 2);
    r.life = 0;
  };

  let elapsed = 0;
  let orbit = 0;
  let tumble = 0;
  let randomness = 0;
  const update = (dt, options) => {
    // Warm up the ring without resetting the randomized particle ages.
    const particleDt = elapsed === 0 ? 0 : dt;
    elapsed += dt;
    // Integrate speed changes so moving a slider doesn't reposition the ring.
    orbit += options.orbitSpeed * dt;
    tumble += options.tumbleSpeed * dt;
    const t = elapsed;
    const bobAmp = 0.14 * options.bob;
    const mix = options.spinAxis === 'radial' ? 1 : options.spinAxis === 'mixed' ? 0.5 : 0;

    const targetRandomness = options.randomness;
    randomness += (targetRandomness - randomness) * Math.min(1, dt * 4);
    if (targetRandomness === 0 && randomness < 1e-3) randomness = 0;
    const jitter = randomness;

    dumplings.forEach((d) => {
      let angle = d.baseAngle + orbit;
      let radius = d.radius + Math.sin(t * 0.9 + d.wobblePhase) * 0.1;
      let bobScale = 1;
      let tilt = 0;
      let yaw = d.baseYaw;
      if (jitter > 0) {
        const n = d.noise;
        angle += n.orbit(dt) * d.slotDrift * jitter;
        radius += n.radius(dt) * 0.18 * jitter;
        d.tumbleDrift += options.tumbleSpeed * d.tumbleRate * n.tumble(dt) * 0.4 * jitter * dt;
        tilt = n.tilt(dt) * 0.14 * jitter;
        yaw += n.yaw(dt) * 0.35 * jitter;
        bobScale = 1 + n.bob(dt) * 0.5 * jitter;
      }

      d.lift = Math.sin(t * d.bobRate + d.bobPhase) * bobAmp * bobScale;
      d.x = Math.cos(angle) * radius;
      d.z = Math.sin(angle) * radius;
      d.angle = angle;
      d.yaw = yaw;
      const spin = tumble * d.tumbleRate + d.tumblePhase + d.tumbleDrift;
      const wobble = Math.sin(t * 1.3 + d.wobblePhase) * 0.18 + tilt;
      d.spinX = spin * mix + wobble * (1 - mix);
      d.spinZ = -spin * (1 - mix) + wobble * mix;
    });

    bubbles.forEach((b) => {
      b.life += particleDt;
      if (b.life >= b.ttl) spawnBubble(b);
      const p = b.life / b.ttl;
      const fraction = Math.min(1, p / 0.6);
      const grow = fraction * fraction * (3 - 2 * fraction);
      const pop = p > 0.8 ? (p - 0.8) / 0.2 : 0;
      b.x = b.originX + Math.sin(b.life * 4) * 0.04;
      b.z = b.originZ;
      b.scale = b.size * (0.4 + 0.6 * grow) * (1 + pop * 0.8);
      b.opacity = bubbleConfig.opacity * grow * (1 - pop);
    });

    steamLayers.forEach(({ layer, sprites }) =>
      sprites.forEach((s) => {
        s.life += particleDt;
        if (s.life >= s.ttl) spawnSteam(s, layer);
        const p = s.life / s.ttl;
        const fade = Math.sin(p * Math.PI);
        s.x = s.originX + Math.sin(s.life * 0.6) * 0.4 + s.drift * p * 2;
        s.z = s.originZ - p * 1.2;
        s.scale = s.size * (0.7 + p * 0.8);
        s.opacity = layer.opacity * fade;
      }),
    );

    ripples.forEach((r) => {
      // The first ripples need the positions computed above.
      if (r.ttl == null) {
        spawnRipple(r);
        r.life = Math.random() * r.ttl;
      } else {
        r.life += particleDt;
        if (r.life >= r.ttl) spawnRipple(r);
      }
      const p = r.life / r.ttl;
      r.scale = 0.4 + p * 1.3;
      r.opacity = rippleConfig.opacity * (1 - p) * (1 - p);
    });

    appearance.update?.(t, dt);
  };

  return {
    get dumplings() {
      return dumplings;
    },
    bubbles,
    steamLayers,
    ripples,
    setCount,
    update,
  };
}
