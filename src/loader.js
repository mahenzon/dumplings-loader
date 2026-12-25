import * as THREE from 'three';
import { APPEARANCE_NAMES, getAppearance } from './appearances/index.js';
import { FRAME_RADIUS } from './constants.js';
import { createMotion } from './motion.js';
import { DEFAULT_OPTIONS, mountLoader } from './runtime.js';
import { createOutlineMaterial } from './toon.js';

export { APPEARANCE_NAMES, DEFAULT_OPTIONS };

export function createDumplingsLoader(container, userOptions = {}) {
  const appearance = getAppearance(userOptions.appearance ?? DEFAULT_OPTIONS.appearance);
  return mountLoader(container, userOptions, appearance, createWebGLRenderer);
}

function createWebGLRenderer(options, appearanceModule) {
  const { colors } = options;
  // ---------- Renderer / camera ----------
  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(
    options.pixelRatio ?? Math.min(window.devicePixelRatio || 1, 2) * (appearanceModule.pixelRatioScale ?? 1),
  );
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();

  // Straight top-down orthographic view. Screen right = +X, screen up = -Z.
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  camera.position.set(0, 30, 0);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);

  const fitCamera = (aspect) => {
    const halfW = aspect >= 1 ? FRAME_RADIUS * aspect : FRAME_RADIUS;
    const halfH = aspect >= 1 ? FRAME_RADIUS : FRAME_RADIUS / aspect;
    camera.left = -halfW;
    camera.right = halfW;
    camera.top = halfH;
    camera.bottom = -halfH;
    camera.updateProjectionMatrix();
  };

  const disposables = [];
  const track = (resource) => {
    disposables.push(resource);
    return resource;
  };

  const outlineMaterial = track(createOutlineMaterial(colors.outline, 0.035));
  const withOutline = (mesh) => {
    if (!options.outline) return mesh;
    const hull = new THREE.Mesh(mesh.geometry, outlineMaterial);
    hull.renderOrder = -1;
    mesh.add(hull);
    return mesh;
  };

  // ---------- Appearance: lights, pot, water, materials, particle tuning ----------
  const appearance = appearanceModule.create({ scene, renderer, colors, options, track, withOutline });

  // ---------- Dumplings ----------
  const dumplingsGroup = new THREE.Group();
  scene.add(dumplingsGroup);
  const motion = createMotion(options, appearance);
  const buildDumplings = () => {
    dumplingsGroup.clear();
    for (const d of motion.dumplings) {
      const anchor = new THREE.Group();
      const tumbler = new THREE.Group();
      const mesh = new THREE.Mesh(appearance.dumplingGeometry, appearance.dumplingMaterial);
      mesh.scale.setScalar(d.scale);
      withOutline(mesh);
      tumbler.add(mesh);
      anchor.add(tumbler);
      dumplingsGroup.add(anchor);
      Object.assign(d, { anchor, tumbler, mesh });
      if (options.shadows && appearance.shadow) {
        d.shadow = appearance.shadow.create(d);
        if (d.shadow) dumplingsGroup.add(d.shadow);
      }
    }
  };
  buildDumplings();

  const makeSprites = ({ texture, opacity, y }, particles) => {
    const material = track(
      new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        opacity,
        toneMapped: false,
      }),
    );
    for (const p of particles) {
      p.mesh = new THREE.Sprite(track(material.clone()));
      p.mesh.position.y = y;
      scene.add(p.mesh);
    }
  };
  if (motion.bubbles.length) makeSprites(appearance.bubbles, motion.bubbles);
  for (const { layer, sprites } of motion.steamLayers) makeSprites(layer, sprites);

  if (motion.ripples.length) {
    const { color, inner } = appearance.ripples;
    const geometry = track(new THREE.RingGeometry(inner, 1, 48));
    for (const r of motion.ripples) {
      const material = track(
        new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, toneMapped: false }),
      );
      r.mesh = new THREE.Mesh(geometry, material);
      r.mesh.rotation.x = -Math.PI / 2;
      r.mesh.position.y = 0.015;
      scene.add(r.mesh);
    }
  }
  const particles = [
    ...motion.bubbles,
    ...motion.steamLayers.flatMap(({ sprites }) => sprites),
    ...motion.ripples,
  ];

  return {
    handle: { canvas: renderer.domElement, scene, camera, renderer },
    setCount(count) {
      if (!motion.setCount(count)) return false;
      buildDumplings();
      return true;
    },
    update(dt, current) {
      motion.update(dt, current);
      for (const d of motion.dumplings) {
        d.anchor.position.set(d.x, d.lift + appearance.restHeight, d.z);
        d.anchor.rotation.set(0, -d.angle, 0);
        d.tumbler.rotation.set(d.spinX, 0, d.spinZ);
        d.mesh.rotation.y = d.yaw;
        if (d.shadow) appearance.shadow.update(d, d.lift);
      }
      for (const p of particles) {
        p.mesh.position.x = p.x;
        p.mesh.position.z = p.z;
        p.mesh.scale.setScalar(p.scale);
        p.mesh.material.opacity = p.opacity;
      }
    },
    render() {
      renderer.render(scene, camera);
    },
    resize(width, height) {
      renderer.setSize(width, height, false);
      fitCamera(width / height);
    },
    destroy() {
      disposables.forEach((d) => d.dispose?.());
      renderer.dispose();
    },
  };
}
