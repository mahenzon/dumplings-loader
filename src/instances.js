import * as THREE from 'three';
import { createDumplingGeometry } from './dumpling-geometry.js';
import { createMotion } from './motion.js';

const detail = {
  small: { uSegments: 40, vSegments: 16, knobSegments: 8 },
  full: { knobSegments: 12 },
};

// Grow geometrically on count edits and release oversized buffers after a large drop.
function resizeBuffer(buffer, count, itemSize, ...owners) {
  const capacity = buffer?.count ?? 0;
  if (count <= capacity && capacity <= Math.max(16, 2 * count)) return buffer;
  if (capacity) {
    // Three.js releases the old attribute through its mesh or geometry.
    for (const owner of owners) owner.dispose();
  }
  const next = count > capacity ? Math.max(count, 2 * capacity) : count;
  const data = new Float32Array(next * itemSize);
  return new THREE.InstancedBufferAttribute(data, itemSize).setUsage(THREE.DynamicDrawUsage);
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

function upload(buffer, count) {
  // Only the latest prefix matters, even when a hidden mesh skipped a render.
  if (buffer.updateRanges.length) buffer.clearUpdateRanges();
  if (count < buffer.count) buffer.addUpdateRange(0, count * buffer.itemSize);
  buffer.needsUpdate = true;
}

function updateLayer(geometry, particles, dt) {
  const count = particles.length;
  if (geometry.instanceCount !== count) {
    const buffer = resizeBuffer(geometry.attributes.particle, count, 4, geometry);
    geometry.setAttribute('particle', buffer);
    geometry.instanceCount = count;
  } else if (!dt) return;

  const { particle } = geometry.attributes;
  for (let i = 0; i < count; i++) {
    const { x, z, scale, opacity } = particles[i];
    particle.setXYZW(i, x, z, scale, opacity);
  }
  upload(particle, count);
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

  const materials = [appearance.dumplingMaterial];
  if (outline) materials.push(outline);
  const ring = materials.map((material) => {
    const mesh = track(new THREE.InstancedMesh(undefined, material, 0));
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  });
  const [dumplings, hull] = ring;
  dumplings.castShadow = dumplings.receiveShadow = renderer.shadowMap.enabled;
  if (hull) hull.renderOrder = -1;

  const pose = new THREE.Matrix4();
  const yaw = new THREE.Matrix4();
  const rotation = new THREE.Euler();
  const size = new THREE.Vector3();
  function update(dt, current) {
    motion.update(dt, current);
    const { count } = current;
    if (dumplings.count !== count) {
      const matrices = resizeBuffer(dumplings.instanceMatrix, count, 16, ...ring);
      for (const mesh of ring) {
        mesh.instanceMatrix = matrices;
        mesh.count = count;
      }
    }
    for (let i = 0; i < count; i++) {
      const d = motion.dumplings[i];
      pose.makeRotationFromEuler(rotation.set(d.spinX, -d.angle, d.spinZ, 'YXZ'));
      pose.multiply(yaw.makeRotationY(d.yaw)).scale(size.setScalar(d.scale));
      dumplings.setMatrixAt(i, pose.setPosition(d.x, d.lift + appearance.restHeight, d.z));
    }
    upload(dumplings.instanceMatrix, count);
    for (const { geometry, particles } of layers) updateLayer(geometry, particles, dt);
  }

  // At 192 device pixels each dumpling spans at most ~40 pixels. Build only
  // the detail levels used by this loader and share them with the outline.
  const geometries = {};
  function resize(side) {
    const level = side <= 192 ? 'small' : 'full';
    geometries[level] ??= track(createDumplingGeometry({ ...appearance.dough, ...detail[level] }));
    for (const mesh of ring) mesh.geometry = geometries[level];
    appearance.resize?.(side);
  }

  return { update, resize };
}
