import type { BufferGeometry, OrthographicCamera, Scene, WebGLRenderer } from 'three';

import type { LoaderAttributes, LoaderOptions, LoaderControls, ResolvedOptions } from './shared.js';
export type { DumplingsColors, SpinAxis, LabelPosition } from './shared.js';

export type Appearance = 'cartoon' | 'realistic';

export interface DumplingsLoaderOptions extends LoaderOptions {
  /** `cartoon` (default) or `realistic`. Read once on mount. */
  appearance?: Appearance;
}

export type ResolvedDumplingsLoaderOptions = ResolvedOptions<DumplingsLoaderOptions>;

export interface DumplingsLoaderHandle extends LoaderControls {
  readonly options: ResolvedDumplingsLoaderOptions;
  readonly appearance: Appearance;
  readonly scene: Scene;
  readonly camera: OrthographicCamera;
  readonly renderer: WebGLRenderer;
}

export interface DumplingGeometryOptions {
  ringRadius?: number;
  tube?: number;
  height?: number;
  arc?: number;
  crimp?: number;
  crimpWaves?: number;
  uSegments?: number;
  vSegments?: number;
  /** Segments around the pinched ends. Defaults to 24. */
  knobSegments?: number;
}

export const DEFAULT_OPTIONS: ResolvedDumplingsLoaderOptions;
export const APPEARANCE_NAMES: readonly Appearance[];

/** Mounts the loader into `container` and starts animating. */
export function createDumplingsLoader(
  container: HTMLElement,
  options?: DumplingsLoaderOptions,
): DumplingsLoaderHandle;

/** Procedural pelmen mesh, if you only want the geometry. */
export function createDumplingGeometry(options?: DumplingGeometryOptions): BufferGeometry;

/**
 * `<dumplings-loader>` custom element. Attributes: `appearance`, `count`, `label`, `label-position`,
 * `orbit-speed`, `tumble-speed`, `spin-axis`, `randomness`, `paused`, `outline`, `bubbles`, `steam`,
 * `ripples`, `shadows`.
 */
export class DumplingsLoaderElement extends HTMLElement {
  static get observedAttributes(): string[];
  /** Imperative handle of the mounted loader (null before connect / after disconnect). */
  readonly loader: DumplingsLoaderHandle | null;
}

/** Registers the custom element (no-op if already registered or outside a browser). */
export function defineDumplingsLoader(tagName?: string): void;

/** Attributes accepted by `<dumplings-loader>` in JSX-like templates. */
export interface DumplingsLoaderAttributes extends LoaderAttributes {
  appearance?: Appearance;
}
