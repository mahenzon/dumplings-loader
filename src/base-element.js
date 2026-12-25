import { DEFAULT_OPTIONS } from './runtime.js';
import HOST_STYLE from './element.css?inline';

const kebab = (key) => key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
const colorVars = Object.keys(DEFAULT_OPTIONS.colors).map((key) => [key, `--dumplings-${kebab(key)}`]);
const setters = {
  count: (loader, value) => loader.setCount(value),
  label: (loader, value) => loader.setLabel(value),
  labelPosition: (loader, value) => loader.setLabel(loader.options.label, value),
  orbitSpeed: (loader, value) => loader.setSpeed({ orbit: value }),
  tumbleSpeed: (loader, value) => loader.setSpeed({ tumble: value }),
  spinAxis: (loader, value) => loader.setSpinAxis(value),
  randomness: (loader, value) => loader.setRandomness(value),
  paused: (loader, value) => (value ? loader.pause() : loader.resume()),
};
export const liveAttributes = new Map(Object.keys(setters).map((key) => [kebab(key), key]));
const mountFlags = ['outline', 'bubbles', 'steam', 'ripples', 'shadows'];

// Parse initial attributes and subsequent edits identically, including removal.
function parse(key, value) {
  const fallback = DEFAULT_OPTIONS[key];
  if (value == null) return fallback;
  if (typeof fallback === 'boolean') return !['false', '0', 'off'].includes(value);
  if (typeof fallback === 'number') {
    if (key === 'randomness' && ['', 'true', 'on'].includes(value.trim())) return 1;
    const n = parseFloat(value);
    return Number.isFinite(n) ? n : fallback;
  }
  return key === 'label' ? value : value || fallback;
}

// `extends HTMLElement` is evaluated at import time, which would throw during SSR (Next.js, Nuxt).
const Base = typeof HTMLElement === 'undefined' ? class {} : HTMLElement;

export function createElementClass(createLoader, appearances = []) {
  const resolveAppearance = (value) => (appearances.includes(value) ? value : DEFAULT_OPTIONS.appearance);

  return class DumplingsLoaderElement extends Base {
    static get observedAttributes() {
      return [...(appearances.length ? ['appearance'] : []), ...liveAttributes.keys()];
    }

    #loader = null;

    constructor() {
      super();
      const shadow = this.attachShadow({ mode: 'open' });
      const style = document.createElement('style');
      style.textContent = HOST_STYLE;
      shadow.append(style);
    }

    get loader() {
      return this.#loader;
    }

    connectedCallback() {
      if (!this.#loader) this.#mountLoader();
    }

    disconnectedCallback() {
      this.#loader?.destroy();
      this.#loader = null;
    }

    attributeChangedCallback(name, old, value) {
      const loader = this.#loader;
      if (!loader || old === value) return;
      if (name === 'appearance') {
        if (resolveAppearance(value) !== loader.appearance) this.#mountLoader();
        return;
      }
      const key = liveAttributes.get(name);
      setters[key](loader, parse(key, value));
    }

    #mountLoader() {
      this.#loader?.destroy();
      this.#loader = null;
      const computed = getComputedStyle(this);
      const colors = {};
      for (const [key, cssVar] of colorVars) {
        const value = computed.getPropertyValue(cssVar).trim();
        if (value) colors[key] = value;
      }
      const options = { colors, appearance: resolveAppearance(this.getAttribute('appearance')) };
      for (const [name, key] of liveAttributes) options[key] = parse(key, this.getAttribute(name));
      for (const key of mountFlags) options[key] = parse(key, this.getAttribute(key));
      this.#loader = createLoader(this.shadowRoot, options);
    }
  };
}

export function register(ElementClass, defaultName, tagName = defaultName) {
  if (typeof customElements === 'undefined' || customElements.get(tagName)) return;
  // The registry requires a distinct constructor for each additional tag.
  customElements.define(tagName, tagName === defaultName ? ElementClass : class extends ElementClass {});
}
