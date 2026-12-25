import { defineComponent, h } from 'vue';
import { defineDumplingsLoader, toAttributes } from './element.js';

/**
 * Vue 3 wrapper around <dumplings-loader>: camelCase props, works in templates without
 * `isCustomElement`, SSR-safe (Nuxt). Get the element with a template ref; `el.loader` is the
 * imperative handle. The raw tag works too; importing this module types it for vue-tsc.
 *
 *   <DumplingsLoader appearance="realistic" :count="5" label="Loading" style="width: 200px" />
 */
export const DumplingsLoader = defineComponent({
  name: 'DumplingsLoader',
  props: {
    appearance: String,
    count: [Number, String],
    label: String,
    labelPosition: String,
    orbitSpeed: [Number, String],
    tumbleSpeed: [Number, String],
    spinAxis: String,
    // `default: undefined` disables Vue's Boolean casting, so an absent prop keeps the element default.
    randomness: { type: [Number, Boolean, String], default: undefined },
    paused: Boolean,
    outline: Boolean,
    bubbles: { type: Boolean, default: true },
    steam: { type: Boolean, default: true },
    ripples: { type: Boolean, default: true },
    shadows: { type: Boolean, default: true },
  },
  setup(props) {
    defineDumplingsLoader();
    return () => h('dumplings-loader', toAttributes(props));
  },
});
