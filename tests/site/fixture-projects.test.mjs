// Site tests for the projects pages on the fixture builds (npm run build:fixtures): the page with no research project published, a known set
// of draft projects whose frames, order and status lines are written out here as the expected result, and list pages with no post, one post
// and several posts, including the parts a post keeps from a converted project page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadPage, tidy } from '../helpers.mjs';
import { fixtureOut } from '../fixture-build.mjs';
import { DRAFT_EXPERIMENT, DRAFT_LINKED, DRAFT_SOFTWARE, POST_LINKED } from '../fixtures/definitions.mjs';

const UNPUBLISHED = fixtureOut('unpublished');
const DRAFTS = fixtureOut('drafts');
const LINKED = fixtureOut('post-linked');

/** The column span of a frame, read from its "s<number>" class; null when it has none. */
const spanOf = (frame) => {
  const match = frame.classList.value.map((name) => /^s(\d+)$/.exec(name)).find(Boolean);
  return match ? Number(match[1]) : null;
};

/** The [heading, span] pairs of the frames inside <main> of a built page, in page order. */
const framesOf = (outDir, route) => loadPage(outDir, route).querySelectorAll('main .frame').map((frame) => [tidy(frame.querySelector('h2')?.text ?? ''), spanOf(frame)]);

/** The tiles of the frame with the given heading, as [address, title, status]. */
const tilesUnder = (outDir, heading) =>
  loadPage(outDir, '/projects/')
    .querySelectorAll('main .frame')
    .find((frame) => tidy(frame.querySelector('h2')?.text ?? '') === heading)
    .querySelectorAll('a.tile')
    .map((tile) => [tile.getAttribute('href'), tidy(tile.querySelector('.tile-title').text), tidy(tile.querySelector('.tile-badge').text)]);

/** The posts listed on a page as [address, title, datetime]. */
const listedPosts = (outDir, route) =>
  loadPage(outDir, route)
    .querySelectorAll('main .posts article.post')
    .map((card) => [card.querySelector('.post-title a').getAttribute('href'), tidy(card.querySelector('.post-title a').text), card.querySelector('time').getAttribute('datetime')]);

test('with no research project published, the projects page has only the Software projects frame and no Colab text', () => {
  assert.deepEqual(framesOf(UNPUBLISHED, '/projects/'), [['Software projects', 12]]);
  assert.ok(!/colab/i.test(tidy(loadPage(UNPUBLISHED, '/projects/').querySelector('main').text)), 'no Colab text from an empty research frame');
  assert.throws(() => loadPage(UNPUBLISHED, '/projects/fixture-draft-research/'), /not found/, 'a draft project has no list page');
});

test('with a research project shown, its frame comes first, each frame lists its projects A to Z ignoring case, and every tile opens a list page', () => {
  assert.deepEqual(framesOf(DRAFTS, '/projects/'), [
    ['Research projects', 12],
    ['Software projects', 12],
  ]);
  assert.deepEqual(tilesUnder(DRAFTS, 'Research projects'), [
    [`/projects/${DRAFT_EXPERIMENT.slug}/`, DRAFT_EXPERIMENT.title, 'Planned'],
    [`/projects/${DRAFT_LINKED.slug}/`, DRAFT_LINKED.title, 'Planned'],
  ]);
  assert.deepEqual(
    tilesUnder(DRAFTS, 'Software projects'),
    DRAFT_SOFTWARE.map(({ slug, title, status }) => [`/projects/${slug}/`, title, status]),
  );
});

test('a list page with no post shows its header, its notebook link and one line saying there are no posts yet', () => {
  const main = loadPage(DRAFTS, `/projects/${DRAFT_EXPERIMENT.slug}/`).querySelector('main');
  assert.equal(tidy(main.querySelector('h1').text), DRAFT_EXPERIMENT.title);
  assert.equal(tidy(main.querySelector('.head .lede').text), 'Fixture summary.');
  assert.equal(tidy(main.querySelector('.head .facts').text), 'Research project · Planned');
  const links = main.querySelectorAll('.head .links a');
  assert.deepEqual(links.map((link) => tidy(link.text)), ['Open the notebook in Google Colab']);
  assert.equal(new URL(links[0].getAttribute('href')).hostname, 'colab.research.google.com');
  assert.equal(main.querySelectorAll('article.post').length, 0);
  assert.equal(main.querySelectorAll('.no-posts').length, 1);
});

test('a list page with a single post still shows the list, with that post', () => {
  const { post } = DRAFT_LINKED;
  assert.deepEqual(listedPosts(DRAFTS, `/projects/${DRAFT_LINKED.slug}/`), [[`/blog/${post.slug}/`, post.title, post.datetime]]);
});

test('a private project list page says "Code private" and links nowhere outside the site', () => {
  const main = loadPage(DRAFTS, `/projects/${DRAFT_SOFTWARE[0].slug}/`).querySelector('main');
  assert.equal(tidy(main.querySelector('.head .facts').text), 'Software project · Code private');
  assert.equal(main.querySelectorAll('a[href^="http"], a[href^="//"]').length, 0);
});

test('in a production build, a list page shows the published posts of the project newest first, and leaves its draft post out', () => {
  const { study, post, notes, unfinished } = POST_LINKED;
  assert.deepEqual(tilesUnder(LINKED, 'Research projects'), [[`/projects/${study.slug}/`, study.title, study.status]]);
  assert.deepEqual(listedPosts(LINKED, `/projects/${study.slug}/`), [
    [`/blog/${post.slug}/`, post.title, post.datetime],
    [`/blog/${notes.slug}/`, notes.title, notes.datetime],
  ]);
  assert.throws(() => loadPage(LINKED, `/blog/${unfinished.slug}/`), /not found/, 'the draft post has no page');
});

test('in a production build, the Blog page marks each project post with the project name, linked to its list page', () => {
  const { study, post, notes } = POST_LINKED;
  const marks = loadPage(LINKED, '/blog/')
    .querySelectorAll('main .posts article.post')
    .map((card) => [card.querySelector('.post-title a').getAttribute('href'), tidy(card.querySelector('a.post-project')?.text ?? ''), card.querySelector('a.post-project')?.getAttribute('href')]);
  assert.deepEqual(marks, [
    [`/blog/${post.slug}/`, study.title, `/projects/${study.slug}/`],
    [`/blog/${notes.slug}/`, study.title, `/projects/${study.slug}/`],
  ]);
});

test('a post keeps the notice of its former project page above its text, and its updates newest first below it', () => {
  const { notes, notice, updates } = POST_LINKED;
  const main = loadPage(LINKED, `/blog/${notes.slug}/`).querySelector('main');
  const first = main.querySelector('.stack').childNodes.find((node) => node.nodeType === 1);
  assert.equal(first.tagName.toLowerCase(), 'aside');
  assert.deepEqual([tidy(first.querySelector('h2').text), tidy(first.querySelector('p').text)], [notice.title, notice.text]);
  assert.deepEqual(framesOf(LINKED, `/blog/${notes.slug}/`), [['', 12], ['Updates', 12]]);
  const items = main.querySelectorAll('ul.updates li');
  assert.deepEqual(
    items.map((item) => [item.querySelector('time').getAttribute('datetime'), tidy(item.querySelector('time').text), tidy(item.querySelector('span').text)]),
    updates,
  );
});

test('in a production build, a draft project and its draft post leave no tile, no list page and no post page, and do not fail the build', () => {
  const { draftStudy, draftPost } = POST_LINKED;
  assert.ok(!tilesUnder(LINKED, 'Research projects').some(([, title]) => title === draftStudy.title), 'no tile');
  assert.throws(() => loadPage(LINKED, `/projects/${draftStudy.slug}/`), /not found/, 'no list page');
  assert.throws(() => loadPage(LINKED, `/blog/${draftPost.slug}/`), /not found/, 'no post page');
});
