import { APPEARANCE_NAMES, createDumplingsLoader } from './loader.js';
import { createElementClass, liveAttributes, register } from './base-element.js';

export const DumplingsLoaderElement = createElementClass(createDumplingsLoader, APPEARANCE_NAMES);

export function defineDumplingsLoader(tagName) {
  register(DumplingsLoaderElement, 'dumplings-loader', tagName);
}

// Both framework wrappers pass booleans as strings so the element can distinguish
// an explicit "false" from a missing attribute. Leave unrelated props untouched.
const attributeNames = new Map(Array.from(liveAttributes, ([name, key]) => [key, name]));

export function toAttributes(props) {
  const attributes = {};
  for (const [key, value] of Object.entries(props)) {
    if (value == null) continue;
    attributes[attributeNames.get(key) ?? key] = typeof value === 'boolean' ? String(value) : value;
  }
  return attributes;
}
