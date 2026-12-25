import { APPEARANCE_NAMES, createDumplingsLoader } from './loader.js';
import { createElementClass, register } from './base-element.js';

export const DumplingsLoaderElement = createElementClass(createDumplingsLoader, APPEARANCE_NAMES);

export function defineDumplingsLoader(tagName) {
  register(DumplingsLoaderElement, 'dumplings-loader', tagName);
}
