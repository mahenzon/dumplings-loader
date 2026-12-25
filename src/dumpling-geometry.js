import { BufferAttribute, BufferGeometry, Float32BufferAttribute, SphereGeometry } from 'three';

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
  // Reserve space for the knob in the final buffers so the body never needs copying.
  const knob = new SphereGeometry(tube * 0.36, knobSegments, (knobSegments * 2) / 3);
  knob.scale(1, 0.75, 1.3).translate(-ringRadius, 0, 0);
  const bodyVertices = (uSegments + 1) * vSegments;
  const vertices = bodyVertices + knob.attributes.position.count;
  const positions = new Float32BufferAttribute(vertices * 3, 3);
  const uvs = new Float32BufferAttribute(vertices * 2, 2);

  // Every section uses the same profile, only the taper and crimp vary along the arc.
  const profile = Array.from({ length: vSegments }, (_, j) => {
    const v = j / vSegments;
    const c = Math.cos(v * Math.PI * 2);
    const s = Math.sin(v * Math.PI * 2);
    const outer = ((1 + c) / 2) ** 3;
    const lip = ((1 + c) / 2) ** 8;
    return { v, c, s, outer, lip, pinch: 1 - 0.78 * outer };
  });

  let vertex = 0;
  for (let i = 0; i <= uSegments; i++) {
    const t = i / uSegments;
    const theta = -arc / 2 + t * arc;

    // Fat belly at theta = 0, pinched corners near the ends, rounded caps at the tips.
    const belly = Math.pow(Math.sin(Math.PI * t), 0.6);
    const cap = Math.sqrt(Math.min(1, Math.min(t, 1 - t) / 0.05));
    const taper = (0.22 + 0.78 * belly) * cap;

    const rx = Math.cos(theta);
    const rz = Math.sin(theta);

    const wave = 0.6 + 0.4 * Math.sin(theta * crimpWaves);
    const lipTilt = Math.sin(theta * crimpWaves + 1.2);

    for (const { v, c, s, outer, lip, pinch } of profile) {
      const radius = ringRadius + tube * taper * c * (1 + 0.25 * outer) + crimp * lip * wave * cap;
      const vertical = height * taper * s * pinch + crimp * 0.6 * lip * lipTilt * taper;

      positions.setXYZ(vertex, radius * rx, vertical, radius * rz);
      uvs.setXY(vertex, t, v);
      vertex++;
    }
  }

  const Index = vertices > 65535 ? Uint32Array : Uint16Array;
  const quads = uSegments * vSegments;
  const indices = new Index(quads * 6 + knob.index.count);
  for (let a = 0; a < quads; a++) {
    const b = (a + 1) % vSegments === 0 ? a + 1 - vSegments : a + 1;
    const i = a * 6;
    indices[i] = a;
    indices[i + 1] = indices[i + 3] = b;
    indices[i + 2] = indices[i + 5] = a + vSegments;
    indices[i + 4] = b + vSegments;
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', positions);
  geometry.setAttribute('uv', uvs);
  // Compute body normals only. The sphere already has smooth normals across its UV seam.
  geometry.setIndex(new BufferAttribute(indices.subarray(0, quads * 6), 1));
  geometry.computeVertexNormals();
  for (const [name, attribute] of Object.entries(knob.attributes)) {
    geometry.attributes[name].set(attribute.array, bodyVertices * attribute.itemSize);
  }
  let offset = quads * 6;
  for (const index of knob.index.array) indices[offset++] = bodyVertices + index;
  geometry.setIndex(new BufferAttribute(indices, 1));

  // Centre on the origin so tumbling looks balanced.
  geometry.center();
  geometry.computeBoundingSphere();
  return geometry;
}
