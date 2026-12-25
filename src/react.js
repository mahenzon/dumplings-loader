import { createElement, forwardRef, useEffect } from 'react';
import { defineDumplingsLoader, toAttributes } from './element.js';

/**
 * React wrapper around <dumplings-loader>. Works with React 17+, SSR-safe (the element is
 * registered in an effect). `ref` gives you the element; `ref.current.loader` is the imperative handle.
 *
 *   <DumplingsLoader appearance="realistic" count={5} label="Loading" style={{ width: 200 }} />
 */
export const DumplingsLoader = forwardRef(({ className, ...props }, ref) => {
  useEffect(defineDumplingsLoader, []);
  const attributes = toAttributes(props);
  attributes.ref = ref;
  if (className != null) attributes.class = className;
  return createElement('dumplings-loader', attributes);
});
DumplingsLoader.displayName = 'DumplingsLoader';
