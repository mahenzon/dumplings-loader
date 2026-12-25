import * as THREE from 'three';
import { HANDLE_ANGLE, POT_RADIUS } from '../constants.js';
import { createDumplingGeometry } from '../dumpling-geometry.js';
import { createBubbleTexture, createSoftTexture } from '../textures.js';
import { createGradientMap, createWaterTexture } from '../toon.js';
import { createEffects } from '../cartoon.js';

export { name, colors } from '../cartoon.js';

export const pixelRatioScale = 1;

/**
 * Cel-shaded look: flat toon dough, painted water disc, sprite contact shadows.
 * See ./realistic.js for the contract every appearance implements.
 */
export function create({ scene, renderer, colors: c, track, withOutline }) {
  renderer.toneMapping = THREE.NoToneMapping;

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

  const steel = (color, extra = {}) =>
    track(new THREE.MeshStandardMaterial({ color, metalness: 0.35, roughness: 0.55, ...extra }));

  // Slanted wall: from above it reads as a shaded band between the rim and the water.
  const wallGeometry = track(
    new THREE.CylinderGeometry(POT_RADIUS + 0.05, POT_RADIUS - 0.5, 2.4, 96, 1, true),
  );
  const wallInner = new THREE.Mesh(
    wallGeometry,
    steel(c.potInside, { side: THREE.BackSide, roughness: 0.7 }),
  );
  wallInner.position.y = -0.6;
  pot.add(wallInner);
  const wallOuter = new THREE.Mesh(wallGeometry, steel(c.pot, { side: THREE.FrontSide }));
  wallOuter.position.y = -0.6;
  pot.add(withOutline(wallOuter));

  const rimGeometry = track(new THREE.TorusGeometry(POT_RADIUS + 0.05, 0.24, 24, 128));
  const rimMesh = new THREE.Mesh(rimGeometry, steel(c.pot, { roughness: 0.4 }));
  rimMesh.rotation.x = Math.PI / 2;
  rimMesh.position.y = 0.6;
  pot.add(withOutline(rimMesh));

  // Handle towards the bottom-right of the screen, like in the reference.
  const handleDir = new THREE.Vector3(Math.cos(HANDLE_ANGLE), 0, Math.sin(HANDLE_ANGLE));
  const handleGeometry = track(new THREE.CapsuleGeometry(0.36, 2.8, 8, 24));
  const handle = new THREE.Mesh(handleGeometry, steel(c.handle, { metalness: 0.1, roughness: 0.75 }));
  handle.rotation.order = 'YXZ';
  handle.rotation.y = -HANDLE_ANGLE;
  handle.rotation.z = Math.PI / 2;
  handle.scale.set(1, 1, 0.6);
  handle.position
    .copy(handleDir)
    .multiplyScalar(POT_RADIUS + 1.7)
    .setY(0.5);
  pot.add(withOutline(handle));

  const socketGeometry = track(new THREE.CylinderGeometry(0.42, 0.42, 0.6, 24));
  const socket = new THREE.Mesh(socketGeometry, steel(c.pot));
  socket.rotation.order = 'YXZ';
  socket.rotation.y = -HANDLE_ANGLE;
  socket.rotation.z = Math.PI / 2;
  socket.scale.set(1, 1, 0.8);
  socket.position
    .copy(handleDir)
    .multiplyScalar(POT_RADIUS + 0.4)
    .setY(0.5);
  pot.add(withOutline(socket));

  // ---------- Water ----------
  const waterTexture = track(createWaterTexture(c.water, c.waterEdge, c.waterHighlight));
  const waterGeometry = track(new THREE.CircleGeometry(POT_RADIUS - 0.02, 128));
  const water = new THREE.Mesh(waterGeometry, track(new THREE.MeshBasicMaterial({ map: waterTexture })));
  water.rotation.x = -Math.PI / 2;
  pot.add(water);

  // ---------- Dumplings ----------
  const gradientMap = track(createGradientMap());
  const dumplingGeometry = track(createDumplingGeometry());
  const dumplingMaterial = track(new THREE.MeshToonMaterial({ color: c.dough, gradientMap }));

  const shadowTexture = track(createSoftTexture(c.shadow, { falloff: 1.6 }));
  const shadowMaterial = track(
    new THREE.SpriteMaterial({ map: shadowTexture, transparent: true, depthWrite: false, opacity: 0.28 }),
  );

  const effects = createEffects(c);
  effects.bubbles.texture = track(createBubbleTexture());
  effects.steam[0].texture = track(createSoftTexture('#ffffff', { falloff: 1.3 }));

  return {
    ...effects,
    restHeight: 0.08,
    dumplingGeometry,
    dumplingMaterial,
    shadow: {
      create() {
        const sprite = new THREE.Sprite(shadowMaterial);
        sprite.position.y = 0.02;
        return sprite;
      },
      update(d, lift) {
        // Shadow drifts away from the key light and shrinks/fades as the pelmen lifts.
        const liftFactor = 1 + lift * 1.5;
        d.shadow.position.set(d.anchor.position.x + 0.22, 0.02, d.anchor.position.z + 0.18);
        d.shadow.scale.setScalar(d.scale * 3.1 * liftFactor);
        d.shadow.material.opacity = 0.28 / liftFactor;
      },
    },
  };
}
