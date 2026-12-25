import type { LoaderOptions, LoaderControls, ResolvedOptions } from './shared.js';
export type { DumplingsColors, SpinAxis, LabelPosition } from './shared.js';

export type { LoaderAttributes as DumplingsLoaderAttributes } from './shared.js';
export type Appearance = 'cartoon';

export interface DumplingsLoaderOptions extends LoaderOptions {
  appearance?: Appearance;
}

export type ResolvedDumplingsLoaderOptions = ResolvedOptions<DumplingsLoaderOptions>;

export interface DumplingsLoaderHandle extends LoaderControls {
  readonly options: ResolvedDumplingsLoaderOptions;
  readonly appearance: Appearance;
}

export const DEFAULT_OPTIONS: ResolvedDumplingsLoaderOptions;

/** Mounts the loader into `container` and starts animating. */
export function createDumplingsLoader(
  container: HTMLElement,
  options?: DumplingsLoaderOptions,
): DumplingsLoaderHandle;

/** The Canvas 2D custom element, registered as <dumplings-loader-lite>. */
export class DumplingsLoaderElement extends HTMLElement {
  static get observedAttributes(): string[];
  /** Imperative handle of the mounted loader (null before connect / after disconnect). */
  readonly loader: DumplingsLoaderHandle | null;
}

/** Registers the custom element (no-op if already registered or outside a browser). */
export function defineDumplingsLoader(tagName?: string): void;

declare global {
  interface HTMLElementTagNameMap {
    'dumplings-loader-lite': DumplingsLoaderElement;
  }
}
