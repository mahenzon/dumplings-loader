import { FRAME_RADIUS, HANDLE_ANGLE, POT_RADIUS } from './constants.js';
import { createMotion } from './motion.js';

const TAU = Math.PI * 2;

function circle(radius) {
  const path = new Path2D();
  path.arc(0, 0, radius, 0, TAU);
  return path;
}

// A tapered, bent roll of dough with a thin scalloped seam. Only the seam is
// flat. Each rounded section retains its thickness when seen edge-on.
let pelmen;
function createPelmen() {
  const lip = new Path2D();
  const body = [];
  for (let i = 0; i <= 80; i++) {
    const t = i / 80;
    const theta = (t - 0.5) * Math.PI * 1.72;
    const x = Math.cos(theta);
    const z = Math.sin(theta);
    const taper = 0.22 + 0.78 * Math.sin(Math.PI * t) ** 0.6;
    const edge = 0.58 + taper * (0.75 + 0.07 * Math.sin(theta * 10));
    lip.lineTo(edge * x - 0.23, edge * z);
    if (i % 4 === 0) body.push({ x: 0.58 * x - 0.23, z: 0.58 * z, radius: 0.54 * taper });
  }
  lip.arc(-0.23, 0, 0.58, Math.PI * 0.86, -Math.PI * 0.86, true);
  lip.closePath();
  body.push({ x: -0.81, z: 0, radius: 0.19 }); // pinched ends
  return { lip, body };
}

export function createCanvasRenderer(options, cartoon) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('dumplings-loader/lite: Canvas 2D is unavailable');
  const { colors: c, outline } = options;
  const motion = createMotion(options, cartoon.createEffects(c, 0.24));
  const { lip, body } = (pelmen ??= createPelmen());

  // Canvas gradients use the current transform at paint time. Reuse them at
  // every size, including for the individual shadows, bubbles and steam.
  const radial = (x, y, radius, stops) => {
    const paint = ctx.createRadialGradient(x, y, 0, x, y, radius);
    for (const [offset, color] of stops) paint.addColorStop(offset, color);
    return paint;
  };
  const potRadius = POT_RADIUS + 0.29;
  const rim = circle(potRadius);
  const water = circle(POT_RADIUS - 0.2);
  const unit = circle(1);
  const pot = radial(0, 0, potRadius, [
    [0, c.water],
    [0.58, c.water],
    [0.895, c.waterEdge],
    [0.898, c.potInside],
    [0.94, c.pot],
    [0.96, c.pot],
    [1, c.potInside],
  ]);
  const shine = radial(-1.3, -1.45, 3.9, [
    [0, c.waterHighlight],
    [1, '#fff0'],
  ]);
  const collar = ctx.createLinearGradient(0, -0.36, 0, 0.36);
  collar.addColorStop(0, c.potInside);
  collar.addColorStop(0.35, c.pot);
  collar.addColorStop(1, c.potInside);
  const fade = (color, edge) =>
    radial(0, 0, 1, [
      [0, color],
      [1, edge],
    ]);
  const shadow = options.shadows && fade(c.shadow, 'transparent');
  const steam = options.steam && fade('#fff', '#fff0');
  const light = radial(-0.34, -0.4, 1.45, [
    [0, '#fffce5cc'],
    [0.62, '#fff3c999'],
    [0.65, '#ffefbf55'],
    [1, '#ffcf802d'],
  ]);

  function drawPot() {
    ctx.save();
    ctx.rotate(HANDLE_ANGLE);
    ctx.lineCap = 'round';
    ctx.lineWidth = 0.44;
    ctx.strokeStyle = c.handle;
    ctx.beginPath();
    ctx.moveTo(POT_RADIUS, 0);
    ctx.lineTo(POT_RADIUS + 3.1, 0);
    ctx.stroke();
    ctx.fillStyle = collar;
    ctx.fillRect(POT_RADIUS, -0.36, 0.7, 0.72);
    ctx.restore();
    ctx.fillStyle = pot;
    ctx.fill(rim);
    if (outline) ctx.stroke(rim);
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = shine;
    ctx.fill(water);
    ctx.globalAlpha = 1;
  }

  function drawDumpling(d) {
    ctx.save();
    ctx.transform(d.scale, 0, 0, d.scale, d.x, d.z);
    // Orthographic projection of local X/Z after yaw, then Z and X
    // rotations. Keep lighting fixed to the screen as the ring turns.
    const sin = Math.sin(d.yaw);
    const cos = Math.cos(d.yaw);
    const tilt = Math.sin(d.spinX) * Math.sin(d.spinZ);
    const xx = Math.cos(d.spinZ) * cos;
    const xz = Math.cos(d.spinZ) * sin;
    const zx = tilt * cos - Math.cos(d.spinX) * sin;
    const zz = tilt * sin + Math.cos(d.spinX) * cos;

    ctx.save();
    ctx.rotate(d.angle);
    ctx.save();
    ctx.transform(xx, zx, xz, zz, 0, 0);
    if (outline) ctx.stroke(lip);
    ctx.fill(lip);
    ctx.restore();

    ctx.beginPath();
    for (const { x, z, radius } of body) {
      const px = xx * x + xz * z;
      const py = zx * x + zz * z;
      ctx.moveTo(px + radius, py);
      ctx.arc(px, py, radius, 0, TAU);
    }
    ctx.restore();
    if (outline) ctx.stroke();
    ctx.fill();
    ctx.fillStyle = light;
    ctx.fill();
    ctx.restore();
  }

  let scale, cx, cy;
  function spots(particles, paint, radius = 0.5, alpha = 1) {
    if (!particles.length) return;
    ctx.save();
    const rings = particles === motion.ripples;
    if (rings) {
      ctx.lineWidth = 0.1;
      ctx.strokeStyle = paint;
    } else ctx.fillStyle = paint;
    for (const p of particles) {
      const r = p.scale * radius * scale;
      ctx.setTransform(r, 0, 0, r, cx + p.x * scale, cy + p.z * scale);
      ctx.globalAlpha = p.opacity * alpha;
      if (rings) ctx.stroke(unit);
      else ctx.fill(unit);
    }
    ctx.restore();
  }

  return {
    handle: { canvas },
    update: motion.update,
    resize(width, height) {
      const ratio = options.pixelRatio ?? Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      cx = canvas.width / 2;
      cy = canvas.height / 2;
      scale = Math.min(cx, cy) / FRAME_RADIUS;
    },
    render() {
      ctx.resetTransform();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale, 0, 0, scale, cx, cy);
      ctx.lineWidth = 0.065;
      ctx.strokeStyle = c.outline;
      drawPot();

      spots(motion.ripples, c.waterHighlight, 1);
      spots(motion.shadows, shadow);
      spots(motion.bubbles, '#fff', 0.43, 0.8);
      ctx.fillStyle = c.dough;
      for (const d of motion.dumplings) drawDumpling(d);
      for (const { sprites } of motion.steamLayers) spots(sprites, steam);
    },
  };
}
