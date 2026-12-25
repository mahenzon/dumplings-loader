export type SpinAxis = 'tangent' | 'radial' | 'mixed';
export type LabelPosition = 'top' | 'bottom' | 'none';

export interface DumplingsColors {
  dough?: string;
  water?: string;
  waterEdge?: string;
  waterHighlight?: string;
  pot?: string;
  potInside?: string;
  handle?: string;
  shadow?: string;
  outline?: string;
  label?: string;
}

// Vue also accepts literal strings for numeric props.
export interface LoaderProps<Numeric> {
  /** Number of pelmeni on the ring. */
  count?: Numeric;
  /** Ring rotation, rad/s. Negative reverses. */
  orbitSpeed?: Numeric;
  /** Per-pelmen flip speed, rad/s. */
  tumbleSpeed?: Numeric;
  spinAxis?: SpinAxis;
  /** `0` to `1`. A bare prop or `true` means `1`. */
  randomness?: Numeric | boolean;
  /** Label text; empty string hides it. */
  label?: string;
  labelPosition?: LabelPosition;
  /** Thin ink outline around meshes. */
  outline?: boolean;
  bubbles?: boolean;
  steam?: boolean;
  ripples?: boolean;
  shadows?: boolean;
  paused?: boolean;
}

export interface LoaderOptions extends LoaderProps<number> {
  /** Vertical bobbing multiplier. */
  bob?: number;
  /**
   * `0` (default) to `1`: smooth random drift of each pelmen's slot, radius, tumble speed, tilt
   * and yaw, so the ring looks less mechanical. `0` keeps the motion fully deterministic.
   */
  randomness?: number;
  /** `'auto'` honours `prefers-reduced-motion`. */
  reducedMotion?: 'auto' | boolean;
  /** `null` → `min(devicePixelRatio, 2)` (scaled down a little by the realistic look). */
  pixelRatio?: number | null;
  colors?: DumplingsColors;
}

export type ResolvedOptions<T extends LoaderOptions> = Readonly<
  Required<Omit<T, 'colors'>> & { colors: Readonly<Required<DumplingsColors>> }
>;

export interface LoaderControls {
  /** Root element mounted into the container. */
  readonly element: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  setCount(count: number): void;
  setSpeed(speed: { orbit?: number; tumble?: number }): void;
  setSpinAxis(spinAxis: SpinAxis): void;
  /** `0` (off) to `1`; eased in over a fraction of a second, so it can be toggled live. */
  setRandomness(level: number): void;
  setLabel(text: string, position?: LabelPosition): void;
  pause(): void;
  resume(): void;
  /** Stops the loop, frees resources and removes the DOM. */
  destroy(): void;
}

export interface LoaderAttributes {
  count?: number | string;
  label?: string;
  'label-position'?: LabelPosition;
  'orbit-speed'?: number | string;
  'tumble-speed'?: number | string;
  'spin-axis'?: SpinAxis;
  /** `0`..`1`; a bare attribute or `true` means `1`. */
  randomness?: number | boolean | string;
  paused?: boolean | string;
  outline?: boolean | string;
  bubbles?: boolean | string;
  steam?: boolean | string;
  ripples?: boolean | string;
  shadows?: boolean | string;
}
