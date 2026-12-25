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

function instances(geometry, material, count) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // The animation moves inside the frame. A bounding sphere from the first pose would go stale.
  mesh.frustumCulled = false;
  return mesh;
}

// All particles in a layer are parallel to the water. Use the built-in material's
// RGBA vertex colours as an instanced attribute so each can fade independently.
function createLayer(count, { texture = null, color = 0xffffff, inner, y = 0.015 }) {
  const geometry = inner ? new THREE.RingGeometry(inner, 1, 48) : new THREE.PlaneGeometry();
  geometry.rotateX(-Math.PI / 2);
  const rgba = new THREE.InstancedBufferAttribute(new Float32Array(count * 4).fill(1), 4);
  geometry.setAttribute('color', rgba.setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    color,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = instances(geometry, material, count);
  mesh.position.y = y;
  return mesh;
}

function updateLayer(mesh, particles) {
  const { instanceMatrix, geometry } = mesh;
  const matrix = instanceMatrix.array;
  const { color } = geometry.attributes;
  // InstancedMesh starts with identity matrices. Only X/Z scale and translation change.
  for (let i = 0, offset = 0; i < particles.length; i++, offset += 16) {
    const { x, z, scale, opacity } = particles[i];
    matrix[offset] = matrix[offset + 10] = scale;
    matrix[offset + 12] = x;
    matrix[offset + 14] = z;
    color.setW(i, opacity);
  }
  instanceMatrix.needsUpdate = color.needsUpdate = true;
}

function disposeLayer(mesh) {
  mesh.geometry.dispose();
  mesh.material.dispose();
  mesh.dispose();
}

function createWebGLRenderer(options, appearanceModule) {
  const { colors } = options;
  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(
    options.pixelRatio ?? Math.min(window.devicePixelRatio || 1, 2) * (appearanceModule.pixelRatioScale ?? 1),
  );
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  camera.position.set(0, 30, 0);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);

  const disposables = [];
  const track = (resource) => {
    disposables.push(resource);
    return resource;
  };

  const outline = options.outline && track(createOutlineMaterial(colors.outline, 0.035));
  const withOutline = (mesh) => {
    if (!outline) return mesh;
    const hull = new THREE.Mesh(mesh.geometry, outline);
    hull.renderOrder = -1;
    mesh.add(hull);
    return mesh;
  };
  const appearance = appearanceModule.create({ scene, renderer, colors, options, track, withOutline });
  const motion = createMotion(options, appearance);

  const layers = [];
  function addLayer(particles, config) {
    if (!particles.length) return;
    const mesh = createLayer(particles.length, config);
    scene.add(mesh);
    layers.push({ mesh, particles });
  }
  addLayer(motion.bubbles, appearance.bubbles);
  for (const { layer, sprites } of motion.steamLayers) addLayer(sprites, layer);
  addLayer(motion.ripples, appearance.ripples);

  const ring = new THREE.Group();
  scene.add(ring);
  let dumplings, hull, shadows;
  function clearRing() {
    if (shadows) disposeLayer(shadows);
    hull?.dispose();
    dumplings?.dispose();
    ring.clear();
  }
  function resizeRing(count) {
    // Reuse small buffers across edits, but avoid uploading a large unused tail every frame.
    const capacity = dumplings?.instanceMatrix.count ?? 0;
    if (count <= capacity && capacity <= Math.max(16, 2 * count)) {
      for (const mesh of ring.children) mesh.count = count;
      return;
    }
    clearRing();
    dumplings = instances(appearance.dumplingGeometry, appearance.dumplingMaterial, count);
    dumplings.castShadow = dumplings.receiveShadow = renderer.shadowMap.enabled;
    ring.add(dumplings);
    if (outline) {
      hull = instances(dumplings.geometry, outline, 0);
      hull.instanceMatrix = dumplings.instanceMatrix;
      hull.count = count;
      hull.renderOrder = -1;
      ring.add(hull);
    }
    if (motion.shadows.length) {
      shadows = createLayer(count, appearance.shadow);
      ring.add(shadows);
    }
  }

  const pose = new THREE.Matrix4();
  const yaw = new THREE.Matrix4();
  const rotation = new THREE.Euler();
  const size = new THREE.Vector3();
  return {
    handle: { canvas: renderer.domElement, scene, camera, renderer },
    update(dt, current) {
      motion.update(dt, current);
      if (dumplings?.count !== current.count) resizeRing(current.count);
      for (let i = 0; i < motion.dumplings.length; i++) {
        const d = motion.dumplings[i];
        pose.makeRotationFromEuler(rotation.set(d.spinX, -d.angle, d.spinZ, 'YXZ'));
        pose.multiply(yaw.makeRotationY(d.yaw)).scale(size.setScalar(d.scale));
        dumplings.setMatrixAt(i, pose.setPosition(d.x, d.lift + appearance.restHeight, d.z));
      }
      dumplings.instanceMatrix.needsUpdate = true;
      if (shadows) updateLayer(shadows, motion.shadows);
      for (const { mesh, particles } of layers) updateLayer(mesh, particles);
    },
    render() {
      renderer.render(scene, camera);
    },
    resize(width, height) {
      renderer.setSize(width, height, false);
      const scale = FRAME_RADIUS / Math.min(width, height);
      camera.right = width * scale;
      camera.left = -camera.right;
      camera.top = height * scale;
      camera.bottom = -camera.top;
      camera.updateProjectionMatrix();
    },
    destroy() {
      clearRing();
      for (const { mesh } of layers) disposeLayer(mesh);
      for (const resource of disposables) resource.dispose();
      renderer.dispose();
    },
  };
}
