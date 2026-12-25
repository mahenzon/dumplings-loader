import { BufferGeometry, Float32BufferAttribute, SphereGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Procedural cartoon pelmen (Russian dumpling).
 *
 * Built as a bent, tapered tube: the centre line is a circular arc (the "ear"),
 * the cross-section is a rounded profile that is fat on the inner side (the fold)
 * and pinched into a wavy lip on the outer side (the crimped seam). A small knob
 * bridges the two ends where the corners are pressed together.
 *
 * Local frame: lies flat in XZ, belly points to +X, up is +Y. Roughly 2 x 0.8 x 2.2 units.
 */
export function createDumplingGeometry({
  ringRadius = 0.52,
  tube = 0.56,
  height = 0.62,
  arc = Math.PI * 1.9,
  crimp = 0.13,
  crimpWaves = 10,
  uSegments = 80,
  vSegments = 36,
  knobSegments = 24,
} = {}) {
  const vertices = (uSegments + 1) * vSegments;
  const positions = new Float32BufferAttribute(vertices * 3, 3);
  const uvs = new Float32BufferAttribute(vertices * 2, 2);
  const indices = [];
  let vertex = 0;
  const half = arc / 2;
  // Every section uses the same profile, only the taper and crimp vary along the arc.
  const profile = Array.from({ length: vSegments }, (_, j) => {
    const v = j / vSegments;
    const c = Math.cos(v * Math.PI * 2);
    const s = Math.sin(v * Math.PI * 2);
    const outer = ((1 + c) / 2) ** 3;
    const lip = ((1 + c) / 2) ** 8;
    return { v, c, s, outer, lip, pinch: 1 - 0.78 * outer };
  });

  for (let i = 0; i <= uSegments; i++) {
    const t = i / uSegments;
    const theta = -half + t * arc;

    // Fat belly at theta = 0, pinched corners near the ends, rounded caps at the tips.
    const belly = Math.pow(Math.sin(Math.PI * t), 0.6);
    const cap = Math.sqrt(Math.min(1, Math.min(t, 1 - t) / 0.05));
    const taper = (0.22 + 0.78 * belly) * cap;

    const rx = Math.cos(theta);
    const rz = Math.sin(theta);
    const cx = ringRadius * rx;
    const cz = ringRadius * rz;

    const wave = 0.6 + 0.4 * Math.sin(theta * crimpWaves);
    const lipTilt = Math.sin(theta * crimpWaves + 1.2);

    for (const { v, c, s, outer, lip, pinch } of profile) {
      const radial = tube * taper * c * (1 + 0.25 * outer) + crimp * lip * wave * cap;
      const vertical = height * taper * s * pinch + crimp * 0.6 * lip * lipTilt * taper;

      positions.setXYZ(vertex, cx + radial * rx, vertical, cz + radial * rz);
      uvs.setXY(vertex, t, v);
      vertex++;
    }
  }

  for (let i = 0; i < uSegments; i++) {
    for (let j = 0; j < vSegments; j++) {
      const a = i * vSegments + j;
      const b = i * vSegments + ((j + 1) % vSegments);
      indices.push(a, b, a + vSegments, b, b + vSegments, a + vSegments);
    }
  }

  const body = new BufferGeometry();
  body.setAttribute('position', positions);
  body.setAttribute('uv', uvs);
  body.setIndex(indices);
  body.computeVertexNormals();

  // Knob where the two corners are pressed together.
  const knob = new SphereGeometry(tube * 0.36, knobSegments, (knobSegments * 2) / 3);
  knob.scale(1, 0.75, 1.3);
  knob.translate(-ringRadius, 0, 0);

  // Centre on the origin so tumbling looks balanced.
  const merged = mergeGeometries([body, knob]).center();
  merged.computeBoundingSphere();
  return merged;
}
