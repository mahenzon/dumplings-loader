import { createElementClass, register } from './base-element.js';
import { createCanvasRenderer } from './canvas.js';
import * as cartoon from './cartoon.js';
import { mountLoader } from './runtime.js';

export { DEFAULT_OPTIONS } from './runtime.js';

export function createDumplingsLoader(container, userOptions = {}) {
  if (userOptions.appearance != null && userOptions.appearance !== cartoon.name) {
    throw new Error('dumplings-loader/lite: only the cartoon appearance is available');
  }
  return mountLoader(container, userOptions, cartoon, createCanvasRenderer);
}

export const DumplingsLoaderElement = createElementClass(createDumplingsLoader);

export function defineDumplingsLoader(tagName) {
  register(DumplingsLoaderElement, 'dumplings-loader-lite', tagName);
}

defineDumplingsLoader();
