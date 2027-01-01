// @ts-check
import { OVERLAY_DOCS, resolvePromptDoc } from '../explain/overlays.js';
import { LEGAL_SECTIONS, LEGAL_SHORT } from '../legal.js';
import { TUTORIAL_LESSONS } from './lessons.js';
import { LOAD_PAGES } from './loads/index.js';
import { runSample } from './sample.js';
import { SYMPTOMS } from './symptoms.js';

/**
 * Plain HTML copies of every lesson, symptom guide and load page, written at build time (see vite.config.js).
 * The app shows this content only after clicks, so search engines cannot index it there.
 */

export const SITE_URL = 'https://lavdiu.github.io/CS1K-EMU/';

/** @param {unknown} s */
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** @param {string} s Cut at a word, for the description tag. */
function short(s) {
  return s.length <= 158 ? s : `${s.slice(0, 157).replace(/\s+\S*$/, '')}…`;
}

const CSS = `body{margin:0 auto;max-width:760px;padding:24px 16px;background:#0f141b;color:#e5e9f0;font:16px/1.6 system-ui,sans-serif}
a{color:#4ea1ff}h1{line-height:1.25}h2{margin-top:32px;font-size:20px}code,pre{font-family:ui-monospace,Consolas,monospace}
pre{overflow-x:auto;padding:12px;background:#0d1117;border:1px solid #2b3442;border-radius:6px;font-size:13px;line-height:1.45}
pre b{color:#4ea1ff}pre i,.muted,footer{color:#9aa7b8}dt{margin-top:10px}dd{margin:0 0 0 16px}footer{margin-top:40px;font-size:13px}`;

/**
 * @param {{ path: string, title: string, description: string, body: string, crumb?: string }} p
 * @returns {{ path: string, html: string }}
 */
function page({ path, title, description, body, crumb }) {
  const url = SITE_URL + path.replace(/index\.html$/, '');
  const ld = {
    '@context': 'https://schema.org',
    '@type': crumb ? 'TechArticle' : 'CollectionPage',
    headline: title,
    description,
    url,
    inLanguage: 'en',
    isAccessibleForFree: true,
    isPartOf: { '@type': 'WebSite', name: 'PBX CLI Practice Lab', url: SITE_URL },
  };
  return {
    path,
    html: `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="${crumb ? 'article' : 'website'}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE_URL}og.png">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<style>${CSS}</style>
</head>
<body>
<nav><a href="../">Practice lab</a>${crumb ? ` › <a href="./">Guide</a> › ${esc(crumb)}` : ' › Guide'}</nav>
<main>
${body}
</main>
<p><a href="../"><strong>Practice this in the free CS 1000 emulator</strong></a></p>
<footer>${esc(LEGAL_SHORT)} <a href="legal.html">Legal notice</a>. Sessions come from a simulator; parts marked as approximated are not confirmed on a real switch.</footer>
</body>
</html>
`,
  };
}

/** @param {string[]} items */
const list = (items) => `<ul>${items.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;

/** @param {Array<[string, string]>} rows */
const defs = (rows) => `<dl>${rows.map(([k, v]) => `<dt><code>${esc(k)}</code></dt><dd>${esc(v)}</dd>`).join('')}</dl>`;

/** @param {string} text */
const approx = (text) => `<p class="muted">Approximated: ${esc(text)}</p>`;

/** @param {import('./sample.js').Sample} sample */
function screen(sample) {
  const rows = runSample(sample).lines.flatMap((l) => {
    if (l.skipped) return [`<i>… ${l.skipped} more lines</i>`];
    const out = [];
    if (l.text || l.input !== undefined || !l.note) {
      out.push(esc(l.text) + (l.input === undefined ? '' : `<b>${l.input === '' ? '⏎' : esc(l.input)}</b>`));
    }
    if (l.note) out.push(`<i>  ↳ ${esc(l.note)}</i>`);
    return out;
  });
  return `<pre>${rows.join('\n')}</pre>`;
}

/** @param {string} id */
const lessonPath = (id) => `${id}.html`;
/** @param {number} id */
const loadPath = (id) => `ld-${id}.html`;

/** @param {import('./lessons.js').TutorialLesson} l */
function lessonPage(l) {
  const body = [
    `<h1>${esc(l.title)}</h1><p>${esc(l.summary)}</p>`,
    ...l.sections.map((s) => [
      `<h2>${esc(s.heading)}</h2><p>${esc(s.body)}</p>`,
      s.points && list(s.points),
      s.sample && screen(s.sample),
      s.code && `<pre>${esc(s.code)}</pre>`,
      s.approx && approx(s.approx),
    ].filter(Boolean).join('\n')),
    `<h2>Try it</h2><p>${esc(l.tryIt)}</p>`,
  ].join('\n');
  return page({
    path: `guide/${lessonPath(l.id)}`,
    title: `${l.title} | CS 1000 PBX Lesson`,
    description: short(l.summary),
    body,
    crumb: l.title,
  });
}

/** @param {import('./loads/index.js').LoadPage} p */
function loadPage(p) {
  const { title } = OVERLAY_DOCS[p.id];
  const body = [
    `<h1>LD ${p.id}: ${esc(title)}</h1>${p.purpose.map((t) => `<p>${esc(t)}</p>`).join('')}`,
    `<h2>When you use LD ${p.id}</h2>${list(p.when)}`,
    `<h2>LD ${p.id} commands</h2>${defs(p.commands)}`,
    ...p.prompts.map((g) => `<h2>${esc(g.title)}</h2>${defs(g.names.map((n) => (
      typeof n === 'string' ? [n, resolvePromptDoc(undefined, p.id, n)?.description || ''] : n
    )))}`),
    ...p.samples.map((s) => `<h2>Example: ${esc(s.title)}</h2>${screen(s)}`),
    `<h2>Common mistakes</h2>${defs(p.mistakes)}`,
    `<h2>Check your work</h2><p>${esc(p.check)}</p><h2>Undo</h2><p>${esc(p.undo)}</p>`,
    p.approx && approx(p.approx),
    `<h2>Read next</h2><ul>${[
      ...p.lessons.map((id) => `<li><a href="${lessonPath(id)}">${esc(TUTORIAL_LESSONS.find((l) => l.id === id)?.title)}</a></li>`),
      ...p.related.map((id) => `<li><a href="${loadPath(id)}">LD ${id}: ${esc(OVERLAY_DOCS[id].title)}</a></li>`),
    ].join('')}</ul>`,
  ].filter(Boolean).join('\n');
  return page({
    path: `guide/${loadPath(p.id)}`,
    title: `LD ${p.id} ${title.replace(/ \([^)]*\)$/, '')} | CS 1000 Commands`,
    description: short(p.purpose[0].startsWith('LD ') ? `CS 1000 ${p.purpose[0]}` : `CS 1000 LD ${p.id}. ${p.purpose[0]}`),
    body,
    crumb: `LD ${p.id}`,
  });
}

/** @param {string} id */
const symptomPath = (id) => `fix-${id}.html`;

/** @param {import('./symptoms.js').SymptomGuide} s */
function symptomPage(s) {
  const body = [
    `<h1>${esc(s.title)}: how to find the fault</h1><p>“${esc(s.says)}”</p>`,
    `<h2>Before you log in</h2><p>${esc(s.first)}</p>`,
    ...s.checks.map((c, i) => [
      `<h2>${i + 1}. ${esc(c.ask)}</h2><p>${esc(c.how)}</p>`,
      c.sample && screen(c.sample),
      c.approx && approx(c.approx),
      `<dl>${c.faults.map((f) => `<dt><strong>${esc(f.see)}</strong></dt><dd>${esc(f.means)} ${esc(f.fix)}</dd>`).join('')}</dl>`,
    ].filter(Boolean).join('\n')),
    `<h2>Everything looks fine?</h2><p>${esc(s.last)}</p>`,
    `<h2>Read next</h2><ul>${s.lessons.map((id) => `<li><a href="${lessonPath(id)}">${esc(TUTORIAL_LESSONS.find((l) => l.id === id)?.title)}</a></li>`).join('')}</ul>`,
  ].join('\n');
  return page({
    path: `guide/${symptomPath(s.id)}`,
    title: `${s.title} | CS 1000 Troubleshooting`,
    description: short(`CS 1000 troubleshooting, step by step. ${s.title}: ${s.checks.map((c) => c.ask).join(' ')}`),
    body,
    crumb: s.title,
  });
}

/** @returns {Array<{ path: string, html: string }>} */
export function buildGuidePages() {
  const index = page({
    path: 'guide/index.html',
    title: 'CS 1000 PBX Guide: LD Commands and Lessons',
    description: `Free CS 1000 PBX guide: ${LOAD_PAGES.length} LD overlay command pages and ${TUTORIAL_LESSONS.length} plain-English lessons, with worked terminal examples.`,
    body: `<h1>CS 1000 PBX Guide</h1>
<p>Part of a free CS1000 (CS1K) emulator for learning the Nortel/Avaya CS 1000, Meridian 1 and Option 11C. Plain-English lessons, and one page for each overlay (LD), with commands, prompts, worked examples and error codes.</p>
<h2>Troubleshooting by symptom</h2><ul>${SYMPTOMS.map((s) => `<li><a href="${symptomPath(s.id)}">${esc(s.title)}</a></li>`).join('')}</ul>
<h2>LD commands</h2><ul>${LOAD_PAGES.map((p) => `<li><a href="${loadPath(p.id)}">LD ${p.id}: ${esc(OVERLAY_DOCS[p.id].title)}</a></li>`).join('')}</ul>
<h2>Lessons</h2><ol>${TUTORIAL_LESSONS.map((l) => `<li><a href="${lessonPath(l.id)}">${esc(l.title)}</a></li>`).join('')}</ol>`,
  });
  const legal = page({
    path: 'guide/legal.html',
    title: 'Legal Notice and Trademarks | PBX CLI Practice Lab',
    description: 'Unofficial, independent learning tool, not affiliated with Avaya or Nortel. Trademark, content and warranty notice.',
    body: `<h1>Legal notice</h1>${LEGAL_SECTIONS.map(([h, t]) => `<h2>${esc(h)}</h2><p>${esc(t)}</p>`).join('')}`,
    crumb: 'Legal notice',
  });
  return [index, legal, ...SYMPTOMS.map(symptomPage), ...LOAD_PAGES.map(loadPage), ...TUTORIAL_LESSONS.map(lessonPage)];
}

/** @param {Array<{ path: string }>} pages */
export function buildSitemap(pages) {
  const urls = ['', ...pages.map((p) => p.path.replace(/index\.html$/, ''))];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE_URL}${u}</loc></url>`).join('\n')}
</urlset>
`;
}
