// Site tests for the blog and project pages on narrow screens, read from the built styles of the real production build (dist/): diagrams
// and views in a post scale to the text width with a link to the drawing at full size, and the links a visitor taps on a phone (tag pills,
// tag frame rows, post titles, the links in a project's header) have a large enough area to hit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { isDraft, readEntries } from '../content-data.mjs';
import { REPO_ROOT, loadPage, tidy } from '../helpers.mjs';
import { builtCss, flatRules } from '../css-helpers.mjs';

const POSTS = readEntries('posts').filter((post) => !isDraft(post));
const PROJECTS = readEntries('projects').filter((project) => !isDraft(project));

// Posts of the production build that hold a diagram or a view, and one of each kind of page, for reading their styles: the blog, a post
// with drawings, the page of one of its drawings, and a project's list page.
const DRAWN = POSTS.filter((post) => post.data.diagram || (post.data.views ?? []).length > 0);
const firstDrawing = (post) => (post.data.views ?? [])[0]?.file ?? post.data.diagram.file;
const SAMPLE_ROUTES = [
  '/blog/',
  ...DRAWN.slice(0, 1).flatMap((post) => [`/blog/${post.id}/`, `/blog/${post.id}/${firstDrawing(post).replace(/\.svg$/, '')}/`]),
  ...PROJECTS.slice(0, 1).map((project) => `/projects/${project.id}/`),
];

/**
 * Every style rule the sample pages use: the shared stylesheet and each page's own inlined styles, with Astro's scoping attributes removed
 * from the selectors so a test can write plain ".pill". The build writes "::before" as ":before", so both are read as ":before".
 * @returns {{ selector: string, body: string, context: string[] }[]} the rules with their media conditions.
 */
function rules() {
  const inline = SAMPLE_ROUTES.flatMap((route) => loadPage('dist', route).querySelectorAll('style').map((style) => style.text)).join('\n');
  return flatRules(`${builtCss('dist')}\n${inline}`).map((rule) => ({ ...rule, selector: rule.selector.replace(/\[[^\]]*\]/g, '').replace(/::(before|after)/g, ':$1') }));
}

const RULES = rules();

/** Whether a rule applies only below 860 px. */
const narrow = (rule) => rule.context.some((condition) => /max-width:\s*860px/.test(condition));

/** The joined bodies of the rules whose selector list holds exactly the given selector, for wide screens or below 860 px. */
const bodiesFor = (selector, { onNarrow = false } = {}) =>
  RULES.filter((rule) => (onNarrow ? narrow(rule) : rule.context.length === 0) && rule.selector.split(',').some((part) => part.trim() === selector))
    .map((rule) => rule.body)
    .join(';');

test('the production build has posts with drawings to check', () => {
  assert.ok(DRAWN.length > 0, 'at least one published post holds a diagram or a view');
});

test('each diagram and view in a post has a link under it to a page of its own, which shows the drawing at its drawn width', () => {
  for (const { id, data } of DRAWN) {
    const figures = loadPage('dist', `/blog/${id}/`).querySelectorAll('main figure.diagram, main figure.view');
    const drawings = [...(data.views ?? []), ...(data.diagram ? [data.diagram] : [])];
    assert.equal(figures.length, drawings.length, id);
    for (const figure of figures) {
      const href = figure.querySelector('a.full-size')?.getAttribute('href');
      const drawing = drawings.find((each) => href === `/blog/${id}/${each.file.replace(/\.svg$/, '')}/`);
      assert.ok(drawing, `${id}: the link under each drawing leads to /blog/${id}/<drawing file name>/, not ${href}`);
      // A page, unlike an SVG file opened on its own, sets the phone's viewport to the screen width, so the drawing shows at its drawn
      // width and scrolls sideways, rather than being shrunk to fit the screen.
      const page = loadPage('dist', href);
      assert.match(page.querySelector('meta[name="viewport"]')?.getAttribute('content') ?? '', /width=device-width/, href);
      const svg = page.querySelector('main .drawing-scroll svg');
      assert.ok(svg, `${href} holds the drawing`);
      assert.match(svg.getAttribute('style') ?? '', /min-width:\s*\d+px/, `${href}: the drawing keeps the drawn width set in its file`);
      assert.ok(tidy(page.querySelector('main').text).includes(tidy(drawing.caption)), `${href} shows the caption`);
      assert.ok(page.querySelector(`main a[href="/blog/${id}/"]`), `${href} links back to the post`);
    }
  }
});

test('the drawings of a post are not also copied into the build as loose SVG files, so a draft post leaves no drawing behind', () => {
  const assets = join(REPO_ROOT, 'dist', '_astro');
  assert.deepEqual(existsSync(assets) ? readdirSync(assets).filter((file) => file.endsWith('.svg')) : [], []);
});

test('on its own page a drawing keeps its drawn width and scrolls sideways inside its box, never the page', () => {
  assert.match(bodiesFor('.drawing-scroll'), /overflow-x\s*:\s*auto/);
  assert.doesNotMatch(bodiesFor('.drawing-scroll svg'), /min-width/, 'the min-width written in each SVG file is not overridden there');
});

test('a drawing in a post scales to the text width at every screen width, and its full-size link shows only below 860 px', () => {
  assert.match(bodiesFor('.diagram-scroll svg'), /min-width\s*:\s*0\s*!important/, 'the min-width written in each SVG file is overridden');
  assert.match(bodiesFor('.diagram-scroll svg'), /width\s*:\s*100%/, 'the drawing fills the text width');
  assert.match(bodiesFor('.full-size'), /display\s*:\s*none/, 'no full-size link on a wide screen, where the drawing is already large');
  assert.match(bodiesFor('.full-size', { onNarrow: true }), /display\s*:\s*inline-flex/, 'the link shows below 860 px');
  // Both rules have the same weight, so the later one wins: the rule that shows the link below 860 px must come after the one that hides it.
  const at = (onNarrow) => RULES.findLastIndex((rule) => (onNarrow ? narrow(rule) : rule.context.length === 0) && rule.selector.trim() === '.full-size');
  assert.ok(at(true) > at(false), 'the rule that shows the link below 860 px comes after the rule that hides it');
});

test('below 860 px a tag pill keeps its look but has a tap area of at least 44 px high', () => {
  assert.match(bodiesFor('.pill', { onNarrow: true }), /position\s*:\s*relative/);
  const area = bodiesFor('.pill:before', { onNarrow: true });
  assert.match(area, /position\s*:\s*absolute/);
  const top = Number(/inset\s*:\s*-(\d+)px/.exec(area)?.[1]);
  assert.ok(26 + 2 * top >= 44, `the pill (26 px) and the area above and below it (${top} px each) reach 44 px`);
});

test('below 860 px the tag frame shows its tags as a wrapped row of chips, each at least 44 px high, so the first posts stay near the top', () => {
  assert.match(bodiesFor('.tagframe ul', { onNarrow: true }), /display\s*:\s*flex/);
  assert.match(bodiesFor('.tagframe ul', { onNarrow: true }), /flex-wrap\s*:\s*wrap/);
  const chip = bodiesFor('.tagframe a', { onNarrow: true });
  const padding = Number(/padding\s*:\s*(\d+)px/.exec(chip)?.[1]);
  assert.ok(16 * 1.5 + 2 * padding >= 44, `a chip's text line and its padding (${padding} px above and below) reach 44 px`);
});

test('below 860 px a post title link has a tap area of at least 44 px high, which does not reach up over the date line', () => {
  const body = bodiesFor('.post-title a', { onNarrow: true });
  assert.match(body, /display\s*:\s*inline-block/);
  const padding = Number(/padding-block\s*:\s*(\d+)px/.exec(body)?.[1]);
  assert.ok(padding >= 9, `${padding} px above and below the text line`);
  // The tap area reaches `padding` above the title; the title's own top margin and the date line's bottom margin must cover that, so a
  // tap on the project link in the date line is never taken by the title link below it.
  const titleTop = Number(/margin\s*:\s*(\d+)px/.exec(bodiesFor('.post-title'))?.[1]);
  const lineBottom = Number(/margin-bottom\s*:\s*(\d+)px/.exec(bodiesFor('.post-meta', { onNarrow: true }))?.[1] ?? 0);
  assert.ok(titleTop + lineBottom >= padding, `${titleTop} px above the title and ${lineBottom} px below the date line cover ${padding} px`);
});

test('below 860 px the links in a project header and the full-size links under drawings are at least 44 px high, as on the rest of the site', () => {
  for (const selector of ['.links a', '.full-size', '.post-project']) {
    const body = bodiesFor(selector, { onNarrow: true });
    assert.match(body, /display\s*:\s*inline-flex/, selector);
    assert.match(body, /align-items\s*:\s*center/, selector);
    const height = Number(/min-height\s*:\s*(\d+)px/.exec(body)?.[1]);
    assert.ok(height >= 44, `${selector}: min-height ${height} px`);
  }
});
