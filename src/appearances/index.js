import * as cartoon from './cartoon.js';
import * as realistic from './realistic.js';

const APPEARANCES = { cartoon, realistic };

export const APPEARANCE_NAMES = Object.freeze(Object.keys(APPEARANCES));

export function getAppearance(name) {
  if (!APPEARANCE_NAMES.includes(name)) {
    throw new Error(
      `dumplings-loader: unknown appearance "${name}" (expected ${APPEARANCE_NAMES.join(' | ')})`,
    );
  }
  return APPEARANCES[name];
}
