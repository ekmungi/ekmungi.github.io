// Site tests for the blog on the fixture builds (npm run build:fixtures): the page with nothing published, a known set of draft posts
// whose order, tag frame, tag pages and pills are written out here as the expected result, and a figure with a caption inside a post.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { REPO_ROOT, loadPage, tidy } from '../helpers.mjs';
import { builtCss, flatRules } from '../css-helpers.mjs';
import { fixtureOut } from '../fixture-build.mjs';
import { DRAFT_FRAME, DRAFT_POSTS, DRAFT_TAG_PAGES, POST_LINKED } from '../fixtures/definitions.mjs';

const UNPUBLISHED = fixtureOut('unpublished');
const DRAFTS = fixtureOut('drafts');
const LINKED = fixtureOut('post-linked');

/** The title links of the posts listed on a built page, in page order. */
const listedTitles = (page) => page.querySelectorAll('main .posts .post .post-title').map((title) => tidy(title.text));

/** The tag frame's links as [name, address, count]. */
const frameRows = (page) =>
  page.querySelectorAll('main .tagframe li a').map((link) => [tidy(link.querySelector('.tag-name').text), link.getAttribute('href'), Number(tidy(link.querySelector('.tag-count').text))]);

/** The pills of one element as [label, slug] pairs. */
const pillsIn = (element) => element.querySelectorAll('.pills a.pill').map((pill) => [tidy(pill.text), pill.getAttribute('href').replace(/^\/blog\/tags\/|\/$/g, '')]);

test('with no post published, /blog/ shows only its title and lede: no tag frame, no list and no placeholder', () => {
  const page = loadPage(UNPUBLISHED, '/blog/');
  const main = page.querySelector('main');
  assert.equal(page.querySelector('title').text, 'Blog | Anant Vemuri');
  assert.deepEqual(main.querySelectorAll('h1').map((h1) => tidy(h1.text)), ['Blog']);
  assert.ok(tidy(main.querySelector('.lede').text).length > 0, 'the lede is there');
  assert.equal(main.querySelectorAll('.tagframe, .post, .posts, .blog, .frame, aside, [data-placeholder]').length, 0, 'nothing but the title and lede');
  // The page is built, but the top bar has no Blog link while no post is published, so there is no link to mark.
  assert.equal(page.querySelectorAll('[aria-current]').length, 0, 'nothing is marked');
});

test('with no post published, a draft post has no page and its tag has no page', () => {
  assert.throws(() => loadPage(UNPUBLISHED, '/blog/fixture-draft-post/'), /not found/);
  assert.ok(!existsSync(join(REPO_ROOT, UNPUBLISHED, 'blog', 'tags')), 'no tag pages at all');
});

test('the drafts fixture lists its posts newest first, posts of one day A to Z, each with date, linked title, summary and pills', () => {
  const cards = loadPage(DRAFTS, '/blog/').querySelectorAll('main .posts article.post');
  assert.equal(cards.length, DRAFT_POSTS.length);
  cards.forEach((card, index) => {
    const expected = DRAFT_POSTS[index];
    const link = card.querySelector('.post-title a');
    assert.equal(link.getAttribute('href'), `/blog/${expected.slug}/`);
    assert.equal(tidy(link.text), expected.title);
    assert.equal(card.querySelector('time').getAttribute('datetime'), expected.datetime);
    assert.equal(tidy(card.querySelector('time').text), expected.shown);
    assert.equal(tidy(card.querySelector('.summary').text), 'Fixture summary.');
    assert.deepEqual(pillsIn(card), expected.pills, `${expected.slug}: a tag repeated in another spelling shows once`);
  });
});

test('the tag frame merges spellings, counts each post once and orders tags by count, then A to Z', () => {
  assert.deepEqual(frameRows(loadPage(DRAFTS, '/blog/')), DRAFT_FRAME);
});

test('a new tag needs no registering: its page exists, lists only its posts and marks it current in the frame', () => {
  for (const [slug, titles] of Object.entries(DRAFT_TAG_PAGES)) {
    const route = `/blog/tags/${slug}/`;
    const page = loadPage(DRAFTS, route);
    assert.deepEqual(listedTitles(page), titles, route);
    assert.deepEqual(frameRows(page), DRAFT_FRAME, `${route}: the frame is the same on every blog page`);
    const current = page.querySelectorAll('main .tagframe a[aria-current]').map((link) => [link.getAttribute('href'), link.getAttribute('aria-current')]);
    assert.deepEqual(current, [[route, 'page']], route);
  }
});

test('the post list comes first in the page and the tag frame after it (the frame sits on the right)', () => {
  const blog = loadPage(DRAFTS, '/blog/').querySelector('main .blog');
  assert.deepEqual(blog.children.map((child) => child.classList.value.find((name) => name === 'posts' || name === 'tagframe')), ['posts', 'tagframe']);
});

test('a post with two paragraphs shows both in its body', () => {
  const main = loadPage(DRAFTS, '/blog/fixture-oldest/').querySelector('main');
  assert.deepEqual(main.querySelectorAll('.post-body p').map((p) => tidy(p.text)), ['First paragraph.', 'Second paragraph.']);
});

test('on narrow screens the tag frame moves above the posts, and on wide ones it is the right-hand column', () => {
  // The build writes the shared stylesheet to a .css file and inlines a component's own styles into the page, so both are read.
  const inline = loadPage(DRAFTS, '/blog/').querySelectorAll('style').map((style) => style.text).join('\n');
  // Astro's scoping attributes ([data-astro-cid-...]) are removed from the selectors so the test can write plain ".tagframe".
  const rules = flatRules(`${builtCss(DRAFTS)}\n${inline}`).map((rule) => ({ ...rule, selector: rule.selector.replace(/\[[^\]]*\]/g, '') }));
  const narrow = (rule) => rule.context.some((condition) => /max-width:\s*860px/.test(condition));
  const above = rules.filter((rule) => narrow(rule) && /(^|,)\s*\.tagframe\s*(,|$)/.test(rule.selector) && /order\s*:\s*-1/.test(rule.body));
  assert.equal(above.length, 1, 'one rule under a 860 px media condition gives .tagframe order: -1');
  const wide = rules.find((rule) => rule.context.length === 0 && /^\.blog$/.test(rule.selector));
  assert.ok(wide, 'a base .blog rule exists');
  assert.match(wide.body, /grid-template-columns\s*:\s*minmax\(0,\s*1fr\)\s+270px/, 'posts take the room, the tag frame is 270 px on the right');
  const single = rules.find((rule) => narrow(rule) && rule.selector.split(',').some((part) => part.trim() === '.blog'));
  assert.ok(single, 'a rule under the narrow condition makes .blog one column');
  assert.match(single.body, /grid-template-columns\s*:\s*minmax\(0,\s*1fr\)(?!\s+\d)/, 'one column');
});

test('a figure in a post keeps its picture and caption: the figure has a margin, the picture fills the column with rounded corners, the caption is smaller and muted', () => {
  const route = `/blog/${POST_LINKED.post.slug}/`;
  const page = loadPage(LINKED, route);
  const figure = page.querySelector('main .post-body figure');
  assert.ok(figure, 'the figure is in the post body');
  const image = figure.querySelector('img');
  assert.deepEqual([image.getAttribute('src'), image.getAttribute('alt')], [POST_LINKED.figure.src, POST_LINKED.figure.alt]);
  assert.equal(tidy(figure.querySelector('figcaption').text), POST_LINKED.figure.caption);
  const inline = page.querySelectorAll('style').map((style) => style.text).join('\n');
  // Astro's scoping attributes are removed from the selectors, so the test can write plain ".post-body figure".
  const rules = flatRules(`${builtCss(LINKED)}\n${inline}`).map((rule) => ({ ...rule, selector: rule.selector.replace(/\[[^\]]*\]/g, '') }));
  /** The bodies of the base rules (no media condition) whose selector list holds exactly the given selector. */
  const bodiesFor = (selector) => rules.filter((rule) => rule.context.length === 0 && rule.selector.split(',').some((part) => part.trim() === selector)).map((rule) => rule.body).join(';');
  assert.match(bodiesFor('.post-body figure'), /margin\s*:\s*\d+px\s+0/, 'the figure has space above and below and none at the sides');
  const picture = bodiesFor('.post-body figure img');
  assert.match(picture, /width\s*:\s*100%/, 'the picture fills the column');
  // The rounded corners may come from the rule for every picture in a post or from the figure's own rule.
  assert.match(`${bodiesFor('.post-body img')};${picture}`, /border-radius\s*:\s*10px/, 'the picture keeps the rounded corners of other pictures');
  const caption = bodiesFor('.post-body figcaption');
  assert.match(caption, /color\s*:\s*var\(--muted\)/, 'the caption is muted');
  const size = Number(/font-size\s*:\s*(\d+)px/.exec(caption)?.[1]);
  assert.ok(size > 0 && size < 18, `the caption (${size} px) is smaller than the 18 px body text`);
});

/**
 * The relative luminance of a hex colour (#rgb or #rrggbb), from 0 for black to 1 for white, as WCAG defines it.
 * @param {string} hex - the colour, for example "#fff" or "#24292e".
 * @returns {number} the luminance.
 */
function luminance(hex) {
  const digits = hex.slice(1).length === 3 ? [...hex.slice(1)].map((d) => d + d) : hex.slice(1).match(/../g);
  const [r, g, b] = digits.map((pair) => parseInt(pair, 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test('a code block in a post is coloured by the build on a light background, like the rest of the page, and the page ships no script', () => {
  const page = loadPage(LINKED, `/blog/${POST_LINKED.post.slug}/`);
  const pre = page.querySelector('main .post-body pre');
  assert.ok(pre, 'the code block is in the post body');
  // The page parser keeps the inside of a <pre> as raw markup, so the code's text is that markup without its tags.
  const inner = pre.innerHTML;
  const text = inner.replace(/<[^>]+>/g, '').replaceAll('&quot;', '"').replaceAll('&#x27;', "'").replaceAll('&amp;', '&');
  assert.equal(tidy(text), POST_LINKED.code);
  const background = /background-color\s*:\s*(#[0-9a-fA-F]{3,6})\b/.exec(pre.getAttribute('style') ?? '')?.[1];
  assert.ok(background, 'the highlighter gives the block a background colour');
  assert.ok(luminance(background) > 0.8, `the code background ${background} is light, not a dark editor theme`);
  assert.match(inner, /<span style="color:#[0-9A-Fa-f]{6}">/, 'the words of the code carry colours');
  assert.equal(page.querySelectorAll('script').length, 0, 'the colours come from the build, not from a script in the page');
});

test('an equation in a post is set as MathML by the build, inline in a sentence or as a block on its own lines, with no script or stylesheet added', () => {
  const page = loadPage(LINKED, `/blog/${POST_LINKED.post.slug}/`);
  const maths = page.querySelectorAll('main .post-body math');
  assert.equal(maths.length, 2, 'one <math> element for each equation');
  // KaTeX keeps each equation's LaTeX in an annotation, so the text shows which equation became which element.
  assert.deepEqual(maths.map((math) => tidy(math.querySelector('annotation')?.text ?? '')), [POST_LINKED.math.inline, POST_LINKED.math.display]);
  assert.ok(tidy(maths[0].closest('p')?.text ?? '').includes('in a sentence'), 'the inline equation stays inside its sentence');
  assert.notEqual(maths[0].getAttribute('display'), 'block', 'the inline equation is not set as a block');
  assert.equal(maths[1].getAttribute('display'), 'block', 'the display equation is set as a block');
  assert.equal(page.querySelectorAll('script').length, 0, 'the equations are set by the build, not by a script in the page');
  assert.equal(page.querySelectorAll('link[href*="katex"]').length, 0, 'MathML needs no KaTeX stylesheet');
});
