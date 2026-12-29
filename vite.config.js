import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { buildGuidePages, buildSitemap } from './src/teach/guide/static-pages.js';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

/** Writes the crawlable guide pages and the sitemap next to the app. */
const staticGuide = {
  name: 'static-guide',
  apply: 'build',
  generateBundle() {
    const pages = buildGuidePages();
    for (const { path, html } of pages) this.emitFile({ type: 'asset', fileName: path, source: html });
    this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: buildSitemap(pages) });
  },
};

export default defineConfig({
  base: './',
  plugins: [viteSingleFile(), staticGuide],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  esbuild: {
    jsx: 'automatic',
    jsxImportSource: 'preact',
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
