import { defineConfig } from 'vite';

export default defineConfig({
  // Playables are served from an arbitrary path, so asset URLs must be relative.
  base: './',
  build: { target: 'es2020' },
  server: { port: 5173, strictPort: true },
});
