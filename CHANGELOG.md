# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions follow [SemVer](https://semver.org/).

## [Unreleased]

## [1.1.0] - 2026-12-25

### Added

- `dumplings-loader/lite` exports a Canvas 2D cartoon loader, the `<dumplings-loader-lite>`
  Web Component and TypeScript declarations.
- The demo shows Lite, Cartoon and Realistic side by side at high resolution. Use the shared
  controls to compare them or open `?lite` to start without downloading Three.js.

### Changed

- `three` is now an optional peer. Install it explicitly when using the default, React or Vue entry.
- WebGL batches the dumplings and each effect layer into instanced meshes. The loader
  handle stays the same, but the objects inside `loader.scene` have changed.
- The loader draws fewer triangles. Realistic mode packs broth colour and opacity into one
  texture and scales shadow resolution with the canvas.
- `createDumplingGeometry()` accepts `knobSegments` to adjust the detail at the pinched ends.
  Its defaults are unchanged.

### Fixed

- Count and spin-axis edits now appear on paused and reduced-motion loaders. Changing the
  count preserves the motion of the remaining dumplings.
- Pausing or destroying a loader inside a render callback stops the animation loop.
- An unknown `appearance` attribute now falls back to `cartoon` and keeps the element visible.
- Each cartoon shadow now fades with its own dumpling. Destroying a realistic loader
  releases its shadow map.

## [1.0.0] - 2026-09-25

First public release.

### Added

- `<dumplings-loader>` Web Component and `createDumplingsLoader()` JS API: pelmeni tumbling in a
  boiling pot, top-down orthographic Three.js scene with bubbles, ripples, steam and shadows.
- Two looks sharing the same physics and options, selected with `appearance`: `cartoon`
  (cel-shaded) and `realistic` (PBR steel, translucent milky broth, submerged pelmeni, real cast
  shadows, steam haze, soft focus).
- Options / attributes: `count`, `label`, `label-position`, `orbit-speed`, `tumble-speed`,
  `spin-axis`, `randomness`, `paused`, `outline`, `bubbles`, `steam`, `ripples`, `shadows`,
  `reducedMotion`, `pixelRatio`, `colors`; CSS custom properties `--dumplings-*` and
  `::part(stage)` / `::part(label)`.
- Live-updatable `count`, speeds, spin axis and label; `appearance` rebuilds the scene.
- Framework entries: `dumplings-loader/react` (typed wrapper, `'use client'`) and
  `dumplings-loader/vue` (typed wrapper, types the raw tag for vue-tsc); SSR-safe import.
- TypeScript declarations, `dumplings-loader/jsx` for global JSX typing of the raw tag.
- Standalone builds with Three.js bundled (`dumplings-loader/standalone`, IIFE for `<script>`
  via unpkg / jsDelivr / GitHub Pages).
- Automatic pause when off-screen or the tab is hidden; `prefers-reduced-motion` support.
- GitHub Pages demo, CI, release workflow with npm provenance.

[Unreleased]: https://github.com/mahenzon/dumplings-loader/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/mahenzon/dumplings-loader/releases/tag/v1.1.0
[1.0.0]: https://github.com/mahenzon/dumplings-loader/releases/tag/v1.0.0
