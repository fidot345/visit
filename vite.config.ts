import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { pages, renderPage } from './src/ui/page.ts';

const markFile = new URL('./src/ui/mark.svg', import.meta.url);
const heroCodeFile = new URL('./src/data/code/longest-break.ts', import.meta.url);

function pagesFromData(): Plugin {
  return {
    name: 'pages-from-data',
    transformIndexHtml: {
      order: 'pre',
      handler(shell, { path }) {
        const page = pages.find(({ file }) => `/${file}` === path);
        if (!page) throw new Error(`No page data for ${path}`);
        return renderPage(
          shell,
          page,
          readFileSync(markFile, 'utf8').trim(),
          readFileSync(heroCodeFile, 'utf8'),
        );
      },
    },
  };
}

export default defineConfig({
  appType: 'mpa',
  plugins: [pagesFromData()],
  build: {
    rolldownOptions: { input: pages.map(({ file }) => file) },
  },
  test: {
    // On Windows Vitest breaks when the terminal is opened in "f:" instead of "F:": it gets
    // loaded twice under two spellings of one path. This keeps both on the terminal's spelling.
    alias: [
      { find: /^vitest$/, replacement: join(process.cwd(), 'node_modules/vitest/dist/index.js') },
    ],
    include: ['src/**/*.test.ts'],
  },
});
