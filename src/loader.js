import * as THREE from 'three';
import cartoon from './appearances/cartoon.js';
import realistic from './appearances/realistic.js';
import { FRAME_RADIUS } from './constants.js';
import { createInstances } from './instances.js';
import { DEFAULT_OPTIONS, mountLoader } from './runtime.js';
import { createOutlineMaterial } from './toon.js';

const appearances = { cartoon, realistic };
export const APPEARANCE_NAMES = Object.freeze(Object.keys(appearances));
export { DEFAULT_OPTIONS };

export function createDumplingsLoader(container, userOptions = {}) {
  const name = userOptions.appearance ?? DEFAULT_OPTIONS.appearance;
  if (!APPEARANCE_NAMES.includes(name)) {
    throw new Error(
      `dumplings-loader: unknown appearance "${name}" (expected ${APPEARANCE_NAMES.join(' | ')})`,
    );
  }
  return mountLoader(container, userOptions, appearances[name], createWebGLRenderer);
}

function createWebGLRenderer(options, appearanceModule) {
  const { colors } = options;
  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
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

  function part(geometry, material, parent = scene) {
    const mesh = new THREE.Mesh(track(geometry), track(material));
    mesh.castShadow = mesh.receiveShadow = renderer.shadowMap.enabled;
    parent.add(mesh);
    return mesh;
  }
  function surface(geometry, material, y = 0) {
    const mesh = part(geometry, material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = y;
    mesh.castShadow = false;
  }
  const outline = options.outline && track(createOutlineMaterial(colors.outline, 0.035));
  const context = { scene, renderer, colors, options, track, outline, part, surface };
  const appearance = appearanceModule.create(context);
  const instances = createInstances(context, appearance);
  const canvas = renderer.domElement;
  return {
    handle: { canvas, scene, camera, renderer },
    update: instances.update,
    render() {
      renderer.render(scene, camera);
    },
    resize(width, height, ratio) {
      renderer.setDrawingBufferSize(width, height, ratio);
      instances.resize(Math.min(canvas.width, canvas.height));
      const scale = FRAME_RADIUS / Math.min(width, height);
      camera.right = width * scale;
      camera.left = -camera.right;
      camera.top = height * scale;
      camera.bottom = -camera.top;
      camera.updateProjectionMatrix();
    },
    destroy() {
      for (const resource of disposables) resource.dispose();
      renderer.dispose();
    },
  };
}
