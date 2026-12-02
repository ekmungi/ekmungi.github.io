// Site tests for posts that belong to a project, on the real builds: the project's name, linked to its list page, beside the date on the
// Blog page, on the tag pages and on the post page; and the parts a post keeps from its former project page (a notice, dated updates, views
// of the interface, a diagram and references). What each build must show is derived from the content files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isDraft, pillsOf, readEntries, shownDay } from '../content-data.mjs';
import { loadPage, tidy } from '../helpers.mjs';

const PROJECTS = new Map(readEntries('projects').map((project) => [project.id, project]));
const ALL_POSTS = readEntries('posts');

// Each build with the posts it shows: the production build leaves drafts out, the test build shows them.
const BUILDS = [
  { outDir: 'dist', posts: ALL_POSTS.filter((post) => !isDraft(post)) },
  { outDir: 'dist-test', posts: ALL_POSTS },
];

/** The title of a frame, empty when it has none; a heading inside the frame's own text is not its title. */
const titleOf = (frame) => tidy(frame.querySelector('h2.frame-title')?.text ?? '');

/** The frame with the given title on a post page. */
const frameTitled = (main, title) => main.querySelectorAll('.frame').find((frame) => titleOf(frame) === title);

/**
 * The project link an element holds, as [name, address]; null when it has none.
 * @param {object} element - a post card or the meta line of a post page.
 * @returns {[string, string] | null} the link's text and address.
 */
const projectLinkIn = (element) => {
  const link = element.querySelector('a.post-project');
  return link ? [tidy(link.text), link.getAttribute('href')] : null;
};

/** The project link a post must show: the project's title and its list page; null for a post that names no project. */
const expectedLink = (post) => (post.data.project ? [tidy(PROJECTS.get(post.data.project).data.title), `/projects/${post.data.project}/`] : null);

/** The posts of a build that name a project. */
const projectPosts = (posts) => posts.filter((post) => post.data.project);

test('on /blog/ each post that names a project shows the project name beside its date, linked to the project list page; other posts show none', () => {
  for (const { outDir, posts } of BUILDS) {
    const cards = loadPage(outDir, '/blog/').querySelectorAll('main .posts article.post');
    assert.equal(cards.length, posts.length, outDir);
    for (const card of cards) {
      const id = /^\/blog\/(.+)\/$/.exec(card.querySelector('.post-title a').getAttribute('href'))[1];
      const post = posts.find((candidate) => candidate.id === id);
      assert.deepEqual(projectLinkIn(card), expectedLink(post), `${outDir} ${id}`);
      if (post.data.project) {
        const line = card.querySelector('.post-meta');
        assert.ok(line?.querySelector('time') && line.querySelector('a.post-project'), `${outDir} ${id}: the project link sits in the date line`);
      }
    }
  }
});

test('on a tag page a post that names a project shows the same project link as on /blog/', () => {
  for (const { outDir, posts } of BUILDS) {
    for (const post of projectPosts(posts)) {
      const [, tagPage] = pillsOf(post.data.tags)[0];
      const card = loadPage(outDir, tagPage)
        .querySelectorAll('main article.post')
        .find((candidate) => candidate.querySelector('.post-title a').getAttribute('href') === `/blog/${post.id}/`);
      assert.deepEqual(projectLinkIn(card), expectedLink(post), `${outDir} ${tagPage} ${post.id}`);
    }
  }
});

test('a post page shows the project link beside its date when the post names a project, and none otherwise', () => {
  for (const { outDir, posts } of BUILDS) {
    for (const post of posts) {
      const meta = loadPage(outDir, `/blog/${post.id}/`).querySelector('main .meta');
      assert.equal(meta.querySelector('time').getAttribute('datetime'), post.data.date, `${outDir} ${post.id}`);
      assert.deepEqual(projectLinkIn(meta), expectedLink(post), `${outDir} ${post.id}`);
    }
  }
});

test('a post page has its text frame, then an Updates frame when it has updates, a What it looks like frame when it has views, a How it works frame when it has a diagram, and last a References frame when it has references', () => {
  for (const { outDir, posts } of BUILDS) {
    for (const { id, data } of posts) {
      const main = loadPage(outDir, `/blog/${id}/`).querySelector('main');
      const expected = [
        '',
        ...((data.updates ?? []).length > 0 ? ['Updates'] : []),
        ...((data.views ?? []).length > 0 ? ['What it looks like'] : []),
        ...(data.diagram ? ['How it works'] : []),
        ...((data.references ?? []).length > 0 ? ['References'] : []),
      ];
      assert.deepEqual(main.querySelectorAll('.frame').map(titleOf), expected, `${outDir} ${id}`);
    }
  }
});

test('the Updates frame of a post lists its dated updates newest first', () => {
  for (const { outDir, posts } of BUILDS) {
    for (const { id, data } of posts.filter((post) => (post.data.updates ?? []).length > 0)) {
      const updates = [...data.updates].sort((a, b) => String(b.date).localeCompare(String(a.date)));
      const items = frameTitled(loadPage(outDir, `/blog/${id}/`).querySelector('main'), 'Updates').querySelectorAll('ul.updates li');
      assert.deepEqual(
        items.map((item) => [item.querySelector('time').getAttribute('datetime'), tidy(item.querySelector('time').text), tidy(item.querySelector('span').text)]),
        updates.map(({ date, text }) => [String(date), shownDay(String(date)), tidy(text)]),
        `${outDir} ${id}`,
      );
    }
  }
});

test('a post with a notice shows it first, above the text frame, as a warning box named by its own heading', () => {
  for (const { outDir, posts } of BUILDS) {
    for (const { id, data } of posts) {
      const stack = loadPage(outDir, `/blog/${id}/`).querySelector('main .stack');
      const notice = stack.querySelector('aside.notice');
      if (!data.notice) {
        assert.equal(notice, null, `${outDir} ${id}: no notice`);
        continue;
      }
      assert.equal(stack.childNodes.filter((node) => node.nodeType === 1)[0], notice, `${outDir} ${id}: the notice comes first`);
      const heading = notice.querySelector('h2');
      assert.equal(notice.getAttribute('aria-labelledby'), heading.getAttribute('id'), `${outDir} ${id}`);
      assert.equal(tidy(heading.text), tidy(data.notice.title), `${outDir} ${id}`);
      assert.equal(tidy(notice.querySelector('p').text), tidy(data.notice.text), `${outDir} ${id}`);
    }
  }
});

/**
 * Check that an inline SVG is an accessible image named by its own title and description.
 * @param {object} svg - the parsed <svg> element.
 * @param {string} where - the build, page and figure, for the messages.
 * @returns {void}
 */
function assertAccessibleSvg(svg, where) {
  assert.ok(svg, `${where}: inline SVG`);
  assert.equal(svg.getAttribute('role'), 'img', where);
  const names = (svg.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean);
  assert.deepEqual(names.map((name) => svg.querySelector(`[id="${name}"]`)?.tagName.toLowerCase()), ['title', 'desc'], where);
  for (const name of names) assert.notEqual(tidy(svg.querySelector(`[id="${name}"]`).text), '', `${where}: ${name} is filled in`);
}

test('a post diagram is drawn inline as an accessible image, with its caption below', () => {
  for (const { outDir, posts } of BUILDS) {
    for (const { id, data } of posts.filter((post) => post.data.diagram)) {
      const frame = frameTitled(loadPage(outDir, `/blog/${id}/`).querySelector('main'), 'How it works');
      assertAccessibleSvg(frame.querySelector('figure svg'), `${outDir} ${id} diagram`);
      assert.equal(tidy(frame.querySelector('figure figcaption').text), tidy(data.diagram.caption), `${outDir} ${id}`);
    }
  }
});

test('each view in a post is drawn inline as an accessible image, in file order, with its caption below', () => {
  for (const { outDir, posts } of BUILDS) {
    for (const { id, data } of posts.filter((post) => (post.data.views ?? []).length > 0)) {
      const figures = frameTitled(loadPage(outDir, `/blog/${id}/`).querySelector('main'), 'What it looks like').querySelectorAll('figure.view');
      assert.equal(figures.length, data.views.length, `${outDir} ${id}`);
      figures.forEach((figure, index) => {
        assertAccessibleSvg(figure.querySelector('svg'), `${outDir} ${id} view ${index + 1}`);
        assert.equal(tidy(figure.querySelector('figcaption').text), tidy(data.views[index].caption), `${outDir} ${id}`);
      });
    }
  }
});

test('the References frame of a post lists each paper in file order: its linked title, its authors and source, and what the project takes from it', () => {
  for (const { outDir, posts } of BUILDS) {
    for (const { id, data } of posts.filter((post) => (post.data.references ?? []).length > 0)) {
      const items = frameTitled(loadPage(outDir, `/blog/${id}/`).querySelector('main'), 'References').querySelectorAll('ul.references li');
      assert.deepEqual(
        items.map((item) => {
          const link = item.querySelector('a');
          return [tidy(link.text), link.getAttribute('href'), tidy(item.querySelector('.cite').text), tidy(item.querySelector('.use').text)];
        }),
        data.references.map(({ title, url, authors, source, use }) => [tidy(title), url, tidy(`${authors} · ${source}`), tidy(use)]),
        `${outDir} ${id}`,
      );
    }
  }
});
