import { cp } from 'node:fs/promises';
import { join } from 'node:path';
import { defineConfig } from 'vite';

// Demo site build (GitHub Pages). BASE_PATH is "/<repo-name>/" on project pages, "/" on user pages.
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [
    {
      name: 'include-library-bundles',
      // The standalone example and the documented Pages URLs use the published files verbatim.
      writeBundle({ dir }) {
        return cp('dist', join(dir, 'dist'), { recursive: true });
      },
    },
  ],
  build: {
    outDir: 'site',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: 'index.html',
        standalone: 'examples/standalone.html',
      },
    },
  },
});
