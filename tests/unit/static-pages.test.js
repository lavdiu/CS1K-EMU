// @ts-check
import { describe, expect, it } from 'vitest';
import { LOAD_PAGES } from '../../src/teach/guide/loads/index.js';
import { LEGAL_SHORT } from '../../src/teach/legal.js';
import { SITE_URL, buildGuidePages, buildSitemap } from '../../src/teach/guide/static-pages.js';
import { SYMPTOMS } from '../../src/teach/guide/symptoms.js';
import { TUTORIAL_LESSONS } from '../../src/teach/guide/tutorials.js';

describe('static guide pages for search engines', () => {
  const pages = buildGuidePages();
  const paths = new Set(pages.map((p) => p.path));

  it('has one page per lesson, symptom and load, all in the sitemap', () => {
    expect(paths.size).toBe(2 + SYMPTOMS.length + LOAD_PAGES.length + TUTORIAL_LESSONS.length);
    expect(buildSitemap(pages).match(/<loc>/g)).toHaveLength(paths.size + 1);
  });

  it('gives every page its own title, description and canonical address', () => {
    for (const re of [/<title>(.+)<\/title>/, /name="description" content="(.+)"/, /rel="canonical" href="(.+)"/]) {
      const found = pages.map((p) => p.html.match(re)?.[1]);
      expect(found.every(Boolean)).toBe(true);
      expect(new Set(found).size).toBe(pages.length);
    }
    expect(pages[0].html).toContain(`href="${SITE_URL}guide/"`);
  });

  it('shows the legal notice on every page', () => {
    for (const p of pages) expect(p.html).toContain(LEGAL_SHORT);
  });

  it('only links to pages that exist', () => {
    for (const p of pages) {
      for (const [, href] of p.html.matchAll(/<a href="([^".][^"]*\.html)"/g)) {
        expect(paths.has(`guide/${href}`), `${p.path} -> ${href}`).toBe(true);
      }
    }
  });
});
