import { DUMPLING_SCALE, RING_RADIUS } from './constants.js';
import { createSmoothNoise, randomIn } from './utils.js';

const TAU = Math.PI * 2;

function createDrift() {
  return {
    orbit: createSmoothNoise(randomIn(2.5, 4)),
    radius: createSmoothNoise(randomIn(2, 3.5)),
    tumble: createSmoothNoise(randomIn(1, 2)),
    tilt: createSmoothNoise(randomIn(1.5, 2.5)),
    yaw: createSmoothNoise(randomIn(3, 5)),
    bob: createSmoothNoise(randomIn(2, 3)),
  };
}

function spawn(p, layer) {
  const angle = Math.random() * TAU;
  const radius = layer.radius();
  p.originX = Math.cos(angle) * radius;
  p.originZ = Math.sin(angle) * radius;
  p.size = randomIn(...layer.size);
  p.ttl = randomIn(...layer.ttl);
  if (layer.drift != null) p.drift = randomIn(-layer.drift, layer.drift);
  p.life = 0;
  return p;
}

function particles(layer) {
  return Array.from({ length: layer.count }, () => {
    const p = spawn({}, layer);
    p.life = Math.random() * p.ttl;
    return p;
  });
}

// The simulation only updates world-space coordinates, dimensions and opacity.
// WebGL consumes them as transforms and materials, Canvas as drawing parameters.
export function createMotion(initial, appearance) {
  const dumplings = [];
  const shadows = [];
  const withShadows = initial.shadows && appearance.shadow;
  const bubbles = initial.bubbles ? particles(appearance.bubbles) : [];
  const steamLayers = initial.steam
    ? appearance.steam.map((layer) => ({ layer, sprites: particles(layer) }))
    : [];
  const ripples = initial.ripples ? Array.from({ length: appearance.ripples.count }, () => ({})) : [];

  function setCount(n) {
    if (n === dumplings.length) return false;
    // Keep the phases and drift of surviving dumplings when redistributing the ring.
    dumplings.length = n;
    if (withShadows) shadows.length = n;
    // Keep the dough and random drift inside each slot on crowded rings.
    const slot = TAU / n;
    const scale = Math.min(DUMPLING_SCALE, (slot * RING_RADIUS) / 2.4);
    const slotDrift = Math.min(1, slot) * 0.12;
    for (let i = 0; i < n; i++) {
      const d = (dumplings[i] ??= {
        offset: randomIn(-0.08, 0.08),
        radius: RING_RADIUS + randomIn(-0.12, 0.12),
        tumbleRate: randomIn(0.85, 1.15),
        tumblePhase: randomIn(0, TAU),
        bobPhase: randomIn(0, TAU),
        bobRate: randomIn(1.6, 2.3),
        wobblePhase: randomIn(0, TAU),
        baseYaw: randomIn(-0.25, 0.25),
        tumbleDrift: 0,
      });
      d.scale = scale;
      d.slotDrift = slotDrift;
      d.baseAngle = i * slot + d.offset;
      if (withShadows) shadows[i] ??= {};
    }
    return true;
  }
  setCount(initial.count);

  let elapsed = 0;
  let orbit = 0;
  let tumble = 0;
  let jitter = 0;
  function update(dt, options) {
    // Apply just the final count when several edits arrive before the next paint.
    setCount(options.count);
    // Warm up the ring without resetting the randomized particle ages.
    const particleDt = elapsed === 0 ? 0 : dt;
    elapsed += dt;
    // Integrate speed changes so moving a slider doesn't reposition the ring.
    orbit += options.orbitSpeed * dt;
    tumble += options.tumbleSpeed * dt;
    const bobAmp = 0.14 * options.bob;
    const mix = options.spinAxis === 'radial' ? 1 : options.spinAxis === 'mixed' ? 0.5 : 0;
    jitter += (options.randomness - jitter) * Math.min(1, dt * 4);
    if (options.randomness === 0 && jitter < 1e-3) jitter = 0;

    for (let i = 0; i < dumplings.length; i++) {
      const d = dumplings[i];
      let angle = d.baseAngle + orbit;
      let radius = d.radius + Math.sin(elapsed * 0.9 + d.wobblePhase) * 0.1;
      let bobScale = 1;
      let tilt = 0;
      let yaw = d.baseYaw;
      if (jitter > 0) {
        const n = (d.noise ??= createDrift());
        angle += n.orbit(dt) * d.slotDrift * jitter;
        radius += n.radius(dt) * 0.18 * jitter;
        d.tumbleDrift += options.tumbleSpeed * d.tumbleRate * n.tumble(dt) * 0.4 * jitter * dt;
        tilt = n.tilt(dt) * 0.14 * jitter;
        yaw += n.yaw(dt) * 0.35 * jitter;
        bobScale += n.bob(dt) * 0.5 * jitter;
      }

      d.lift = Math.sin(elapsed * d.bobRate + d.bobPhase) * bobAmp * bobScale;
      d.x = Math.cos(angle) * radius;
      d.z = Math.sin(angle) * radius;
      d.angle = angle;
      d.yaw = yaw;
      const spin = tumble * d.tumbleRate + d.tumblePhase + d.tumbleDrift;
      const wobble = Math.sin(elapsed * 1.3 + d.wobblePhase) * 0.18 + tilt;
      d.spinX = spin * mix + wobble * (1 - mix);
      d.spinZ = -spin * (1 - mix) + wobble * mix;

      const shadow = shadows[i];
      if (shadow) {
        const lift = Math.max(0.2, 1 + d.lift * 1.5);
        shadow.x = d.x + 0.22;
        shadow.z = d.z + 0.18;
        shadow.scale = d.scale * 3.1 * lift;
        shadow.opacity = Math.min(1, appearance.shadow.opacity / lift);
      }
    }

    for (const b of bubbles) {
      b.life += particleDt;
      if (b.life >= b.ttl) spawn(b, appearance.bubbles);
      const p = b.life / b.ttl;
      const fraction = Math.min(1, p / 0.6);
      const grow = fraction * fraction * (3 - 2 * fraction);
      const pop = p > 0.8 ? (p - 0.8) / 0.2 : 0;
      b.x = b.originX + Math.sin(b.life * 4) * 0.04;
      b.z = b.originZ;
      b.scale = b.size * (0.4 + 0.6 * grow) * (1 + pop * 0.8);
      b.opacity = appearance.bubbles.opacity * grow * (1 - pop);
    }

    for (const { layer, sprites } of steamLayers) {
      for (const s of sprites) {
        s.life += particleDt;
        if (s.life >= s.ttl) spawn(s, layer);
        const p = s.life / s.ttl;
        s.x = s.originX + Math.sin(s.life * 0.6) * 0.4 + s.drift * p * 2;
        s.z = s.originZ - p * 1.2;
        s.scale = s.size * (0.7 + p * 0.8);
        s.opacity = layer.opacity * Math.sin(p * Math.PI);
      }
    }

    for (const r of ripples) {
      // The first ripples need the positions computed above.
      if (r.ttl == null || r.life + particleDt >= r.ttl) {
        const d = dumplings[Math.floor(Math.random() * dumplings.length)];
        r.x = d.x + randomIn(-0.4, 0.4);
        r.z = d.z + randomIn(-0.4, 0.4);
        r.ttl = randomIn(1.3, 2);
        r.life = r.life == null ? Math.random() * r.ttl : 0;
      } else {
        r.life += particleDt;
      }
      const p = r.life / r.ttl;
      r.scale = 0.4 + p * 1.3;
      r.opacity = appearance.ripples.opacity * (1 - p) * (1 - p);
    }

    appearance.update?.(elapsed, dt);
  }

  return { dumplings, shadows, bubbles, steamLayers, ripples, setCount, update };
}
