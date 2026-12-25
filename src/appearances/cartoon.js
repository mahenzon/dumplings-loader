import * as THREE from 'three';
import { HANDLE_ANGLE, POT_RADIUS } from '../constants.js';
import { createDumplingGeometry } from '../dumpling-geometry.js';
import { createBubbleTexture, createSoftTexture } from '../textures.js';
import { createGradientMap, createWaterTexture } from '../toon.js';
import { createEffects } from '../cartoon.js';

export { name, colors } from '../cartoon.js';

/**
 * Cel-shaded look: flat toon dough, painted water disc, sprite contact shadows.
 * See ./realistic.js for the contract every appearance implements.
 */
export function create({ scene, options, colors: c, track, outline }) {
  // ---------- Lights (key from the top-left of the screen) ----------
  scene.add(new THREE.HemisphereLight(0xffffff, 0xbfb4a4, 0.9));
  scene.add(new THREE.AmbientLight(0xffffff, 0.25));
  const key = new THREE.DirectionalLight(0xfff5e6, 2.4);
  key.position.set(-6, 10, -5);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xdbe9ff, 0.6);
  fill.position.set(6, 6, 5);
  scene.add(fill);

  // ---------- Pot ----------
  const pot = new THREE.Group();
  scene.add(pot);

  function part(geometry, color, extra) {
    const material = new THREE.MeshStandardMaterial({ color, metalness: 0.35, roughness: 0.55, ...extra });
    const mesh = new THREE.Mesh(track(geometry), track(material));
    if (outline) {
      const hull = new THREE.Mesh(geometry, outline);
      hull.renderOrder = -1;
      mesh.add(hull);
    }
    pot.add(mesh);
    return mesh;
  }

  // Only the inside of the slanted wall faces the overhead camera.
  const wall = part(
    new THREE.CylinderGeometry(POT_RADIUS + 0.05, POT_RADIUS - 0.5, 2.4, 96, 1, true),
    c.potInside,
    {
      side: THREE.BackSide,
      roughness: 0.7,
    },
  );
  wall.position.y = -0.6;
  const rim = part(new THREE.TorusGeometry(POT_RADIUS + 0.05, 0.24, 16, 128), c.pot, { roughness: 0.4 });
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.6;

  function handle(mesh, offset, depth) {
    mesh.rotation.set(0, -HANDLE_ANGLE, Math.PI / 2, 'YXZ');
    mesh.scale.z = depth;
    mesh.position.y = 0.5;
    mesh.translateY(-POT_RADIUS - offset);
  }
  handle(
    part(new THREE.CapsuleGeometry(0.36, 2.8, 8, 24), c.handle, { metalness: 0.1, roughness: 0.75 }),
    1.7,
    0.6,
  );
  handle(part(new THREE.CylinderGeometry(0.42, 0.42, 0.6, 24), c.pot), 0.4, 0.8);

  // ---------- Water ----------
  const waterTexture = track(createWaterTexture(c.water, c.waterEdge, c.waterHighlight));
  const waterGeometry = track(new THREE.CircleGeometry(POT_RADIUS - 0.02, 128));
  const water = new THREE.Mesh(waterGeometry, track(new THREE.MeshBasicMaterial({ map: waterTexture })));
  water.rotation.x = -Math.PI / 2;
  pot.add(water);

  // ---------- Dumplings ----------
  const gradientMap = track(createGradientMap());
  // Six samples per crimp are enough for the small on-screen silhouette.
  const dumplingGeometry = track(createDumplingGeometry({ uSegments: 60, vSegments: 24, knobSegments: 12 }));
  const dumplingMaterial = track(new THREE.MeshToonMaterial({ color: c.dough, gradientMap }));

  const effects = createEffects(c);
  if (options.shadows) effects.shadow.texture = track(createSoftTexture(c.shadow, 1.6));
  if (options.bubbles) effects.bubbles.texture = track(createBubbleTexture());
  if (options.steam) effects.steam[0].texture = track(createSoftTexture('#ffffff', 1.3));

  return { ...effects, restHeight: 0.08, dumplingGeometry, dumplingMaterial };
}
