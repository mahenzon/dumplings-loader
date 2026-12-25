import * as THREE from 'three';
import { HANDLE_ANGLE, POT_RADIUS } from '../constants.js';
import { createBubbleTexture, createSoftTexture, createWaterTexture } from '../textures.js';
import { createGradientMap } from '../toon.js';
import { cartoon, createEffects } from '../cartoon.js';

export default { ...cartoon, create };

function create({ scene, options, colors: c, track, outline, part, surface }) {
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
  function pot(geometry, color, roughness = 0.55, extra) {
    const mesh = part(
      geometry,
      new THREE.MeshStandardMaterial({ color, metalness: 0.35, roughness, ...extra }),
    );
    if (outline) {
      const hull = new THREE.Mesh(geometry, outline);
      hull.renderOrder = -1;
      mesh.add(hull);
    }
    return mesh;
  }

  // Only the inside of the slanted wall faces the overhead camera.
  const wall = new THREE.CylinderGeometry(POT_RADIUS + 0.05, POT_RADIUS - 0.5, 2.4, 96, 1, true);
  pot(wall, c.potInside, 0.7, { side: THREE.BackSide }).position.y = -0.6;
  const rim = pot(new THREE.TorusGeometry(POT_RADIUS + 0.05, 0.24, 16, 128), c.pot, 0.4);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.6;

  function handle(mesh, offset, depth) {
    mesh.rotation.set(0, -HANDLE_ANGLE, Math.PI / 2, 'YXZ');
    mesh.scale.z = depth;
    mesh.position.y = 0.5;
    mesh.translateY(-POT_RADIUS - offset);
  }
  handle(pot(new THREE.CapsuleGeometry(0.36, 2.8, 8, 24), c.handle, 0.75, { metalness: 0.1 }), 1.7, 0.6);
  handle(pot(new THREE.CylinderGeometry(0.42, 0.42, 0.6, 24), c.pot), 0.4, 0.8);

  // ---------- Water ----------
  const map = track(createWaterTexture(c.water, c.waterEdge, c.waterHighlight));
  surface(new THREE.CircleGeometry(POT_RADIUS - 0.02, 128), new THREE.MeshBasicMaterial({ map }));

  const effects = createEffects(c);
  if (options.shadows) effects.shadow.texture = track(createSoftTexture(c.shadow, 1.6));
  if (options.bubbles) effects.bubbles.texture = track(createBubbleTexture());
  if (options.steam) effects.steam[0].texture = track(createSoftTexture('#ffffff', 1.3));

  const gradientMap = track(createGradientMap());
  return {
    ...effects,
    restHeight: 0.08,
    dough: { uSegments: 60, vSegments: 24 },
    dumplingMaterial: track(new THREE.MeshToonMaterial({ color: c.dough, gradientMap })),
  };
}
