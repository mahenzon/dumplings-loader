import * as THREE from 'three';
import { APPEARANCE_NAMES, getAppearance } from './appearances/index.js';
import { FRAME_RADIUS } from './constants.js';
import { createInstances } from './instances.js';
import { DEFAULT_OPTIONS, mountLoader } from './runtime.js';
import { createOutlineMaterial } from './toon.js';

export { APPEARANCE_NAMES, DEFAULT_OPTIONS };

export function createDumplingsLoader(container, userOptions = {}) {
  const appearance = getAppearance(userOptions.appearance ?? DEFAULT_OPTIONS.appearance);
  return mountLoader(container, userOptions, appearance, createWebGLRenderer);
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

  const outline = options.outline && track(createOutlineMaterial(colors.outline, 0.035));
  const context = { scene, renderer, colors, options, track, outline };
  const appearance = appearanceModule.create(context);
  return {
    handle: { canvas: renderer.domElement, scene, camera, renderer },
    update: createInstances(context, appearance),
    render() {
      renderer.render(scene, camera);
    },
    resize(width, height, ratio) {
      renderer.setDrawingBufferSize(width, height, ratio);
      appearance.resize?.();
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
