import { defineConfig, type Plugin } from 'vite';
import { version } from './package.json';

/** Playgama wants its Bridge as the very first script and no YouTube code. */
const playgamaPage: Plugin = {
  name: 'playgama-page',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) => {
      const page = html
        .replace(/\s*<!-- The Playables SDK[^]*?<\/script>/, '')
        .replace('<head>', '<head>\n    <script src="https://bridge.playgama.com/v2/stable/playgama-bridge.js"></script>')
        .replace('/src/main.ts', '/src/playgama.ts');
      if (/youtube/i.test(page) || !page.includes('/src/playgama.ts')) throw new Error('index.html has changed: check the Playgama page');
      return page;
    },
  },
};

export default defineConfig(({ mode }) => {
  const playgama = mode === 'playgama';
  return {
    // Both platforms serve the game from an arbitrary path, so asset URLs must be relative.
    base: './',
    define: { __GAME_VERSION__: JSON.stringify(version) },
    publicDir: playgama ? 'playgama' : false,
    plugins: playgama ? [playgamaPage] : [],
    build: { target: playgama ? 'es2022' : 'es2020', outDir: playgama ? 'dist-playgama' : 'dist' },
    server: { port: 5173, strictPort: true },
  };
});
