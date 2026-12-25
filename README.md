# dumplings-loader

[![CI](https://github.com/mahenzon/dumplings-loader/actions/workflows/ci.yaml/badge.svg)](https://github.com/mahenzon/dumplings-loader/actions/workflows/ci.yaml)
[![npm](https://img.shields.io/npm/v/dumplings-loader)](https://www.npmjs.com/package/dumplings-loader)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Pelmeni tumble in a boiling pot, seen straight from above. Choose the [Canvas 2D Lite entry](#canvas-2d-lite)
for a small cartoon loader or the default [Three.js](https://threejs.org) entry for 3D rendering.

<p align="center">
  <a href="https://mahenzon.github.io/dumplings-loader/">
    <img src="https://raw.githubusercontent.com/mahenzon/dumplings-loader/master/docs/demo.webp" alt="dumplings-loader: cartoon and realistic looks side by side" width="760">
  </a>
  <br>
  <a href="https://mahenzon.github.io/dumplings-loader/"><b>▶ Compare Lite, Cartoon and Realistic</b></a>
  · <a href="https://mahenzon.github.io/dumplings-loader/?lite">Lite only (Canvas 2D)</a>
</p>

- **`cartoon`** (default): soft cel shading, painted water, contact shadows, bubbles, ripples, steam.
- **`realistic`**: PBR stainless steel with a rolled rim and a phenolic handle, environment
  reflections, translucent milky broth with a shimmering surface, pelmeni that sink into the water
  and get veiled by it, real cast shadows (pot on the table, wall on the water), dense steam haze
  and a slight soft focus. Modelled on a phone video of the real thing.

Both looks share the same physics and options. Ships as a framework-agnostic **Web Component**
(`<dumplings-loader>`), a plain **JS API** and a **React wrapper**. Works in static HTML, React,
Vue, Angular, Svelte, Next.js / Nuxt (SSR-safe). Fully procedural: nothing to download at runtime.
Lite uses the same motion and controls with a simpler drawing of the dough, pot and lighting.

## Quick start

### Canvas 2D Lite

```bash
npm install dumplings-loader
```

Import only the Lite entry to keep Three.js and WebGL out of your app. It registers a separate
Web Component so you can also use both renderers on the same page.

```js
import 'dumplings-loader/lite';
```

```html
<dumplings-loader-lite count="5" label="Cooking" style="width: 180px"></dumplings-loader-lite>
```

For the [plain JS API](#plain-js-api), use the same import path and give the container a size.

```js
import { createDumplingsLoader } from 'dumplings-loader/lite';

const loader = createDumplingsLoader(document.getElementById('spinner'), {
  label: 'Cooking',
  colors: { water: '#dcefe3' },
});
loader.setSpeed({ orbit: 0.5, tumble: 2 });
// When loading finishes, call loader.destroy().
```

Lite supports the [options](#options) and CSS colours below, including count, spin axis, randomness,
shadows, steam, bubbles and ripples. It honours reduced motion and pauses off-screen or in a hidden
tab. Its only appearance is `cartoon`. The handle exposes `canvas` and the live controls. For
`realistic`, 3D geometry, `scene`, `camera` or `renderer`, use the default entry.

Lite ships as an ES module with its own TypeScript declarations. Neither `three` nor `@types/three`
is needed for Lite. The React and Vue wrappers and the standalone bundles use the full renderer.
The Lite entry and shared code together are about 7 KiB gzipped before bundling by your app.

### Static page, no build step

```html
<dumplings-loader appearance="realistic" count="7" label="Loading"></dumplings-loader>
<script src="https://unpkg.com/dumplings-loader"></script>
```

That file bundles Three.js (~150 KB gzipped) and registers the tag. Pin a version in production:
`https://unpkg.com/dumplings-loader@1.1.0`. Same file on jsDelivr:
`https://cdn.jsdelivr.net/npm/dumplings-loader`, and, unversioned, from GitHub Pages:
`https://mahenzon.github.io/dumplings-loader/dist/dumplings-loader.standalone.iife.js`.

Already loading Three.js on the page? Use the ES module build with an import map so both share
one copy: see [examples/static-esm.html](examples/static-esm.html).

### With a bundler (Vite, webpack, Next.js, Nuxt, Angular CLI, SvelteKit, ...)

```bash
npm install dumplings-loader three
```

```js
import 'dumplings-loader'; // registers <dumplings-loader>
```

`three` (>= 0.160) is an optional peer so Lite can be installed on its own. Install it explicitly
for the default, React and Vue entries.

## Frameworks

The custom element is the product; framework wrappers are optional sugar. Why only React gets one:

- **React <= 18** has weak custom-element support: every prop becomes a string attribute, no
  property setting, no custom events (React 19 fixed most of it). This element only takes
  string / number / boolean attributes and emits no events, so the raw tag works even in React 18;
  the wrapper adds camelCase typed props, a `ref` to the element and the `'use client'` boundary
  for the Next.js App Router.
- **Vue 3** resolves attributes and properties on custom elements natively; it only needs
  `isCustomElement` so the template compiler stops warning. The `dumplings-loader/vue` wrapper
  exists for typing: it ships a typed component and teaches vue-tsc about the raw tag.
- **Angular** documents `CUSTOM_ELEMENTS_SCHEMA` + `[attr.x]` bindings as the way to use custom
  elements. A wrapper would be a compiled component depending on `@angular/core`, heavier than the
  element itself.
- **Svelte** needs zero configuration.

### React

```jsx
import { DumplingsLoader } from 'dumplings-loader/react';

export function Spinner({ busy }) {
  return (
    <DumplingsLoader appearance="realistic" count={7} label="Loading" paused={!busy} style={{ width: 200 }} />
  );
}
```

Props are the attributes in camelCase (`labelPosition`, `orbitSpeed`, `tumbleSpeed`, `spinAxis`,
`randomness`, `paused`, `outline`, `bubbles`, `steam`, `ripples`, `shadows`) plus `className`,
`style`, `id`, `data-*` / `aria-*`. `ref` gives you the element; `ref.current.loader` is the
[imperative handle](#plain-js-api). React 17+, marked `'use client'` for the Next.js App Router.

The raw tag works too (`import 'dumplings-loader'`, then `<dumplings-loader count={7} />`); the
`dumplings-loader/react` types teach TSX about it.

### Vue 3

```vue
<script setup>
import { DumplingsLoader } from 'dumplings-loader/vue';
</script>

<template>
  <DumplingsLoader appearance="realistic" :count="7" label="Loading" style="width: 200px" />
</template>
```

Props are the attributes in camelCase (`labelPosition`, `orbitSpeed`, `tumbleSpeed`, `spinAxis`,
`randomness`, `paused`, `outline`, `bubbles`, `steam`, `ripples`, `shadows`); `class`, `style`
and `id` fall through. A template ref gives the component; `ref.value.$el.loader` is the
[imperative handle](#plain-js-api). Works with SSR (Nuxt).

The raw tag works too. Importing `dumplings-loader/vue` anywhere in a TypeScript project also
types `<dumplings-loader>` for vue-tsc / Volar (attributes are kebab-case there:
`label-position`, `:orbit-speed`). With the raw tag, tell the template compiler it is a custom
element, otherwise Vue warns about an unknown component:

```js
// vite.config.js
vue({ template: { compilerOptions: { isCustomElement: (tag) => tag === 'dumplings-loader' } } });
```

Nuxt: same option under `vue.compilerOptions` in `nuxt.config`.

### Angular

```ts
// main.ts (or any file that runs in the browser)
import 'dumplings-loader';
```

```ts
@Component({
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `<dumplings-loader
    appearance="realistic"
    [attr.count]="count"
    label="Loading"
  ></dumplings-loader>`,
})
export class SpinnerComponent {
  count = 7;
}
```

### Svelte / SvelteKit

```svelte
<script>
  import { onMount } from 'svelte';
  onMount(() => import('dumplings-loader')); // dynamic import keeps SvelteKit SSR happy
</script>

<dumplings-loader appearance="realistic" count="7" label="Loading" style="width: 200px"></dumplings-loader>
```

### Server-side rendering (Next.js, Nuxt, SvelteKit, Astro)

Importing the package on the server is safe: it touches no browser globals at import time and
registers the element only when `customElements` exists. The tag renders empty on the server and
upgrades in the browser. Astro: put the tag in the `.astro` file and add
`<script>import 'dumplings-loader';</script>`.

## Options

Attributes of `<dumplings-loader>` (the JS API takes the same options in camelCase):

| Attribute                                   | Default   | Description                                                                                   |
| ------------------------------------------- | --------- | --------------------------------------------------------------------------------------------- |
| `appearance`                                | `cartoon` | `cartoon` or `realistic`. Changing it rebuilds the scene (same physics, different materials). |
| `count`                                     | `7`       | Number of pelmeni on the ring. Live-updatable.                                                |
| `label`                                     | `Loading` | Text over/under the pot. Empty string hides it.                                               |
| `label-position`                            | `top`     | `top`, `bottom` or `none`.                                                                    |
| `orbit-speed`                               | `0.35`    | Ring rotation, rad/s. Negative reverses direction.                                            |
| `tumble-speed`                              | `1.7`     | Per-pelmen flip speed, rad/s.                                                                 |
| `spin-axis`                                 | `tangent` | `tangent` (flip toward the centre, like the video), `radial` (roll along the ring), `mixed`.  |
| `randomness`                                | `0`       | `0`–`1`: smooth random drift (slot, radius, flip speed, tilt). Bare = `1`. Live-updatable.    |
| `paused`                                    | –         | Present (and not `"false"`) → animation paused.                                               |
| `outline`                                   | `false`   | Thin ink outline around meshes (read once on mount).                                          |
| `bubbles` / `steam` / `ripples` / `shadows` | `true`    | Set to `"false"` to disable a layer (read once on mount).                                     |

The 3D element falls back to `cartoon` for an unknown `appearance` attribute. The JS API throws
for an unsupported appearance. Both renderers round `count` to a whole number with a minimum
of one and clamp `randomness` to the range 0–1.

Size it with CSS. The host defaults to `display: inline-block; width: 320px; aspect-ratio: 1`.

Colours are CSS custom properties, read once on mount: `--dumplings-dough`, `--dumplings-water`,
`--dumplings-water-edge`, `--dumplings-water-highlight`, `--dumplings-pot`, `--dumplings-pot-inside`,
`--dumplings-handle`, `--dumplings-shadow`, `--dumplings-outline`, `--dumplings-label`. Each look
has its own default palette (blue-ish cartoon water vs. grey milky broth); a custom property
overrides the default of whichever look is active. In `realistic` mode `--dumplings-water-edge`
is the foam near the wall and `--dumplings-water` also tints submerged pelmeni.

```css
dumplings-loader {
  width: 240px;
  --dumplings-water: #f3dde2;
  --dumplings-water-edge: #d8b9c2;
  --dumplings-pot: #e6dbe9;
  --dumplings-pot-inside: #a58fae;
}
dumplings-loader::part(label) {
  font-family: 'Comic Neue', cursive;
}
```

Shadow parts: `::part(stage)` (canvas wrapper), `::part(label)`. The element exposes the
imperative handle as `element.loader`.

## Plain JS API

```js
import { createDumplingsLoader } from 'dumplings-loader';

const loader = createDumplingsLoader(document.querySelector('#spinner'), {
  appearance: 'realistic', // or 'cartoon' (default)
  count: 7,
  orbitSpeed: 0.35,
  tumbleSpeed: 1.7,
  spinAxis: 'tangent',
  randomness: 0, // 0..1, a little organic drift; off by default
  label: 'Loading',
  labelPosition: 'top',
  colors: { water: '#dbe8ee', dough: '#f2e3c3' },
});

loader.setCount(9);
loader.setSpeed({ orbit: 0.5, tumble: 2 });
loader.setRandomness(0.5);
loader.setLabel('Cooking');
loader.pause();
loader.resume();
loader.destroy(); // frees WebGL resources, removes DOM
```

The handle also exposes `scene`, `camera`, `renderer`, `canvas` and the active `appearance` name.
`appearance` is read once: to switch looks, `destroy()` and create a new loader (the Web Component
does this for you when the attribute changes). `APPEARANCE_NAMES` lists the available looks,
`createDumplingGeometry(options)` returns just the pelmen mesh.

## TypeScript

Declarations ship with the package for `dumplings-loader`, `dumplings-loader/lite`, `dumplings-loader/react` and
`dumplings-loader/vue` (the last one also types the raw tag in `.vue` templates). To type
the raw `<dumplings-loader>` tag outside React (Preact, Solid, React <= 18 with the global `JSX`
namespace) add a reference in any `.d.ts` of your project:

```ts
/// <reference types="dumplings-loader/jsx" />
```

## Package layout

| Import                                                                | What                                                                       |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `dumplings-loader`                                                    | ES module, `three` external (peer). Registers the element.                 |
| `dumplings-loader/lite`                                               | Canvas 2D, no peers. Registers `<dumplings-loader-lite>`.                  |
| `dumplings-loader/react`                                              | React component wrapper (`react` optional peer).                           |
| `dumplings-loader/vue`                                                | Vue 3 component wrapper + template typing (`vue` optional peer).           |
| `dumplings-loader/standalone`                                         | ES module with Three.js bundled.                                           |
| `https://unpkg.com/dumplings-loader` (IIFE, `window.DumplingsLoader`) | Script tag with Three.js bundled; also `dumplings-loader/standalone-iife`. |
| `dumplings-loader/jsx`                                                | Types only: global JSX typing for the tag.                                 |

## Behaviour

- Renders on a transparent canvas, so it sits on any background.
- Pauses automatically when off-screen or when the tab is hidden.
- Honours `prefers-reduced-motion` (renders one static frame). Override with `reducedMotion: false`.
- Count and spin-axis changes update the still frame while paused or in reduced-motion mode.
- Motion is deterministic by default (only the initial phases are random). `randomness` adds a
  smooth, low-frequency random drift per pelmen; it never jumps and is eased in when changed live.
- Pixel ratio capped at 2 (the realistic look renders at 0.7x of that for a soft-focus feel).
  Override with the `pixelRatio` option.
- WebGL uses a simpler mesh when the shorter canvas side is at most 192 device pixels.
- All models and textures are procedural. Realistic loaders generate their noise maps and
  environment map on mount.

## Development

```bash
npm install
npm run dev           # demo at http://localhost:5173/ or /?lite to start with Canvas 2D only
npm run build         # dist/ (3D, Lite, React, Vue and standalone builds)
npm test              # after building, check Lite imports, gzip size and animation
npm run build:site    # after building, copy dist/ into the demo site. Set BASE_PATH=/<repo>/ for project pages
npm run preview:site  # serve site/ locally
npm run lint          # ESLint + Stylelint + html-validate + tsc/vue-tsc (types) + Prettier check
npm run format        # Prettier write
npm run capture       # then open /scripts/capture.html on the dev server → regenerates docs/demo.webp
```

TypeScript is pinned to 5.x in devDependencies until vue-tsc supports the TypeScript 7 native
compiler; it only checks the shipped declarations. `examples/standalone.html` tests the IIFE build after `npm run build`; `examples/static-cdn.html`
and `examples/static-esm.html` are the copy-paste templates for static pages.

## Releasing

Push to `master` redeploys the demo site; pushing a `v*` tag (`npm version minor && git push --follow-tags`)
publishes to npm with provenance and creates a GitHub release. One-time setup and the full
checklist: [RELEASING.md](RELEASING.md).

## License

[MIT](LICENSE)
