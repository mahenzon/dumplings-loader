// Compile-only smoke test for the shipped declarations (npm run lint:types). Never executed.
import { useRef } from 'react';
import {
  APPEARANCE_NAMES,
  createDumplingsLoader,
  DEFAULT_OPTIONS,
  DumplingsLoaderElement,
} from 'dumplings-loader';
import { DumplingsLoader } from 'dumplings-loader/react';
import { createDumplingsLoader as createLite } from 'dumplings-loader/lite';

const lite = createLite(document.body, {
  count: 4,
  spinAxis: 'mixed',
  reducedMotion: 'auto',
  colors: { dough: '#ffe' },
});
const cartoon: 'cartoon' = lite.appearance;
lite.setLabel(cartoon);
lite.setSpeed({ orbit: -0.5 });
document.createElement('dumplings-loader-lite').loader?.setCount(5);
// @ts-expect-error Lite has no WebGL renderer.
lite.renderer;
// @ts-expect-error The realistic appearance requires the full entry.
createLite(document.body, { appearance: 'realistic' });

const loader = createDumplingsLoader(document.body, {
  appearance: 'realistic',
  count: 5,
  randomness: 0.5,
  colors: { water: '#ccc' },
});
loader.setSpeed({ orbit: 0.5 });
loader.setRandomness(1);
loader.setLabel('Cooking', 'bottom');
const name: 'cartoon' | 'realistic' = loader.appearance;
const defaults: number = DEFAULT_OPTIONS.count;
const looks: readonly string[] = APPEARANCE_NAMES;

export function Spinner() {
  const ref = useRef<DumplingsLoaderElement>(null);
  return (
    <>
      <DumplingsLoader
        ref={ref}
        appearance="cartoon"
        count={7}
        randomness
        paused
        style={{ width: 200 }}
        data-testid="x"
      />
      <dumplings-loader appearance="realistic" count={3} label-position="none" randomness={0.3} />
      <button onClick={() => ref.current?.loader?.pause()}>{name + defaults + looks.length}</button>
    </>
  );
}
