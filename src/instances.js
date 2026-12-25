import * as THREE from 'three';
import { createMotion } from './motion.js';

// Reuse small buffers across count edits without uploading a large unused tail every frame.
const needsBuffer = (capacity, count) => count > capacity || capacity > Math.max(16, 2 * count);

function instanceBuffer(count, size) {
  const buffer = new THREE.InstancedBufferAttribute(new Float32Array(count * size), size);
  return buffer.setUsage(THREE.DynamicDrawUsage);
}

// Particles lie flat on the water. One vec4 carries X, Z, scale and opacity.
function particleShader(shader) {
  const varying = 'varying float vOpacity;\n';
  shader.vertexShader = `${varying}attribute vec4 particle;\n${shader.vertexShader.replace(
    '#include <begin_vertex>',
    'vec3 transformed = position * particle.z + vec3(particle.x, 0.0, particle.y); vOpacity = particle.w;',
  )}`;
  shader.fragmentShader =
    varying + shader.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.a *= vOpacity;');
}

function updateLayer(geometry, particles, dt) {
  const count = particles.length;
  // Only contact shadows can change size during a paused edit.
  if (!dt && geometry.instanceCount === count) return;
  if (geometry.instanceCount !== count) {
    const capacity = geometry.attributes.particle?.count ?? 0;
    if (needsBuffer(capacity, count)) {
      if (capacity) geometry.dispose();
      geometry.setAttribute('particle', instanceBuffer(count, 4));
    }
    geometry.instanceCount = count;
  }
  const { particle } = geometry.attributes;
  for (let i = 0; i < count; i++) {
    const { x, z, scale, opacity } = particles[i];
    particle.setXYZW(i, x, z, scale, opacity);
  }
  particle.needsUpdate = true;
}

export function createInstances({ options, scene, renderer, track, outline }, appearance) {
  const motion = createMotion(options, appearance);
  const layers = [];
  function addLayer(particles, config) {
    if (!particles.length) return;
    const { texture: map = null, color = 0xffffff, inner, y = 0.015 } = config;
    const shape = inner ? new THREE.RingGeometry(inner, 1, 48) : new THREE.PlaneGeometry();
    const geometry = track(new THREE.InstancedBufferGeometry().copy(shape.rotateX(-Math.PI / 2)));
    const material = track(
      new THREE.MeshBasicMaterial({ map, color, transparent: true, depthWrite: false, toneMapped: false }),
    );
    material.onBeforeCompile = particleShader;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.position.y = y;
    scene.add(mesh);
    layers.push({ geometry, particles });
  }
  addLayer(motion.bubbles, appearance.bubbles);
  for (const { layer, sprites } of motion.steamLayers) addLayer(sprites, layer);
  addLayer(motion.ripples, appearance.ripples);
  addLayer(motion.shadows, appearance.shadow);

  const ring = [];
  function addRing(material) {
    const mesh = track(new THREE.InstancedMesh(appearance.dumplingGeometry, material, 0));
    mesh.frustumCulled = false;
    ring.push(mesh);
    scene.add(mesh);
    return mesh;
  }
  const dumplings = addRing(appearance.dumplingMaterial);
  dumplings.castShadow = dumplings.receiveShadow = renderer.shadowMap.enabled;
  if (outline) addRing(outline).renderOrder = -1;

  function resizeRing(count) {
    // Keep meshes and materials across count edits. Release old GPU buffers before replacing them.
    const capacity = dumplings.instanceMatrix.count;
    const reallocate = needsBuffer(capacity, count);
    const matrices = reallocate ? instanceBuffer(count, 16) : dumplings.instanceMatrix;
    for (const mesh of ring) {
      if (reallocate && capacity) mesh.dispose();
      mesh.instanceMatrix = matrices;
      mesh.count = count;
    }
  }

  const pose = new THREE.Matrix4();
  const yaw = new THREE.Matrix4();
  const rotation = new THREE.Euler();
  const size = new THREE.Vector3();
  return (dt, current) => {
    motion.update(dt, current);
    if (dumplings.count !== current.count) resizeRing(current.count);
    for (let i = 0; i < motion.dumplings.length; i++) {
      const d = motion.dumplings[i];
      pose.makeRotationFromEuler(rotation.set(d.spinX, -d.angle, d.spinZ, 'YXZ'));
      pose.multiply(yaw.makeRotationY(d.yaw)).scale(size.setScalar(d.scale));
      dumplings.setMatrixAt(i, pose.setPosition(d.x, d.lift + appearance.restHeight, d.z));
    }
    dumplings.instanceMatrix.needsUpdate = true;
    for (const { geometry, particles } of layers) updateLayer(geometry, particles, dt);
  };
}
