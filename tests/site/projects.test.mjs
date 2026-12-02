// Site tests for the projects page (/projects/) and the project list pages (/projects/<name>/) on the real builds. The production build
// (dist/) shows the published projects and posts, and the test build (dist-test/) shows drafts too. What each build must show is derived
// from the content files, so the tests keep passing as projects and posts are added or published; fixed states are tested on fixture builds
// in fixture-projects.test.mjs. Every project's tile opens its list page, which shows a header and the project's posts, newest first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDraft, pillsOf, projectAddress, projectPostsOf, readEntries, shownDay, sortByTitle, statusOf } from '../content-data.mjs';
import { REPO_ROOT, allHtmlFiles, loadPage, tidy } from '../helpers.mjs';
import { badRepoMentions, repoMentions } from '../repo-scan.mjs';
import { SITE } from '../../src/data/site.ts';

const ALL_PROJECTS = readEntries('projects');
const ALL_POSTS = readEntries('posts');

/**
 * Each build with the projects and posts it shows: the production build leaves drafts out, the test build shows them.
 * @param {string} outDir - the build folder.
 * @param {boolean} drafts - whether the build shows drafts.
 * @returns {{ outDir: string, projects: object[], posts: object[] }} the build and what it must show.
 */
const build = (outDir, drafts) => ({
  outDir,
  projects: ALL_PROJECTS.filter((project) => drafts || !isDraft(project)),
  posts: ALL_POSTS.filter((post) => drafts || !isDraft(post)),
});

const BUILDS = [build('dist', false), build('dist-test', true)];

/** The column span of a frame, read from its "s<number>" class; null when it has none. */
const spanOf = (frame) => {
  const match = frame.classList.value.map((name) => /^s(\d+)$/.exec(name)).find(Boolean);
  return match ? Number(match[1]) : null;
};

/** The [title, span] pairs of the frames inside <main> of a built page, in page order. */
const framesOf = (outDir, route) => loadPage(outDir, route).querySelectorAll('main .frame').map((frame) => [tidy(frame.querySelector('h2.frame-title')?.text ?? ''), spanOf(frame)]);

/** The tiles under one frame heading as [address, title, summary, status]; empty when the frame is missing. */
const tilesUnder = (outDir, heading) =>
  (loadPage(outDir, '/projects/').querySelectorAll('main .frame').find((frame) => tidy(frame.querySelector('h2')?.text ?? '') === heading)?.querySelectorAll('a.tile') ?? []).map((tile) => [
    tile.getAttribute('href'),
    tidy(tile.querySelector('.tile-title').text),
    tidy(tile.querySelector('.tile-meta').text),
    tidy(tile.querySelector('.tile-badge').text),
  ]);

/** The tiles a list of projects must give, A to Z, as [address, title, summary, status]. */
const expectedTiles = (projects) => sortByTitle(projects).map((project) => [projectAddress(project), project.data.title, tidy(project.data.summary), statusOf(project.data)]);

/** The projects of one kind. */
const ofKind = (projects, kind) => projects.filter(({ data }) => data.kind === kind);

/** The marked top-bar links of a page as [label, value]. */
const markedNav = (page) => page.querySelectorAll('header nav a[aria-current]').map((link) => [tidy(link.text), link.getAttribute('aria-current')]);

/** The name of the repository a `repo` link points at, in lower case. */
const repoName = (repo) => repo.replace(/\/$/, '').split('/').pop().toLowerCase();

/**
 * List the project list pages a build has.
 * @param {string} outDir - the build folder.
 * @returns {string[]} the project names that have a folder under projects/, sorted.
 */
function builtProjectPages(outDir) {
  const dir = join(REPO_ROOT, outDir, 'projects');
  return existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort() : [];
}

test('the projects page has its title, a single h1 and no side menu', () => {
  for (const { outDir } of BUILDS) {
    const page = loadPage(outDir, '/projects/');
    const main = page.querySelector('main');
    assert.deepEqual(main.querySelectorAll('h1').map((h1) => tidy(h1.text)), ['Projects'], outDir);
    assert.equal(main.querySelectorAll('nav').length, 0, `${outDir}: no <nav> inside <main>`);
    assert.equal(page.querySelector('title').text, 'Projects | Anant Vemuri', outDir);
  }
});

test('the projects page has a Research projects frame only while a research project is shown, then the Software projects frame', () => {
  for (const { outDir, projects } of BUILDS) {
    const expected = [...(ofKind(projects, 'research').length > 0 ? [['Research projects', 12]] : []), ['Software projects', 12]];
    assert.deepEqual(framesOf(outDir, '/projects/'), expected, outDir);
  }
});

test('each frame lists its projects A to Z, each with its title, summary and status line, and each tile opens the project list page', () => {
  for (const { outDir, projects } of BUILDS) {
    assert.deepEqual(tilesUnder(outDir, 'Research projects'), expectedTiles(ofKind(projects, 'research')), `${outDir} research`);
    assert.deepEqual(tilesUnder(outDir, 'Software projects'), expectedTiles(ofKind(projects, 'software')), `${outDir} software`);
  }
});

test('every project shown has a list page, and no other project page is built', () => {
  for (const { outDir, projects } of BUILDS) {
    assert.deepEqual(builtProjectPages(outDir), projects.map(({ id }) => id).sort(), outDir);
  }
});

test('a list page has a header with the project name, its one-line summary, its kind and status, and links only to its public repository and its notebook', () => {
  for (const { outDir, projects } of BUILDS) {
    for (const { id, data } of projects) {
      const page = loadPage(outDir, `/projects/${id}/`);
      const head = page.querySelector('main .head');
      assert.equal(page.querySelector('title').text, `${data.title} | Anant Vemuri`, id);
      assert.deepEqual(page.querySelectorAll('main h1').map((h1) => tidy(h1.text)), [data.title], id);
      assert.equal(tidy(head.querySelector('.lede').text), tidy(data.summary), id);
      assert.equal(tidy(head.querySelector('.facts').text), `${data.kind === 'research' ? 'Research project' : 'Software project'} · ${statusOf(data)}`, id);
      const links = head.querySelectorAll('.links a').map((link) => [tidy(link.text), link.getAttribute('href')]);
      const publicRepo = data.repo && SITE.publicRepos.includes(repoName(data.repo));
      const expected = [...(publicRepo ? [['View the code on GitHub', data.repo]] : []), ...(data.colab ? [['Open the notebook in Google Colab', data.colab]] : [])];
      assert.deepEqual(links, expected, id);
      assert.equal(page.querySelectorAll('main nav').length, 0, `${id}: no <nav> inside <main>`);
    }
  }
});

test("a list page lists the project's posts shown by the build, newest first, each with its date, linked title, summary and tags, and no project link", () => {
  for (const { outDir, projects, posts } of BUILDS) {
    for (const { id } of projects) {
      const main = loadPage(outDir, `/projects/${id}/`).querySelector('main');
      const expected = projectPostsOf(id, posts);
      const cards = main.querySelectorAll('.posts article.post');
      assert.deepEqual(
        cards.map((card) => [card.querySelector('.post-title a').getAttribute('href'), tidy(card.querySelector('.post-title a').text)]),
        expected.map((post) => [`/blog/${post.id}/`, tidy(post.data.title)]),
        `${outDir} ${id}`,
      );
      cards.forEach((card, index) => {
        const { data } = expected[index];
        assert.equal(card.querySelector('time').getAttribute('datetime'), data.date, `${outDir} ${id}`);
        assert.equal(tidy(card.querySelector('time').text), shownDay(data.date), `${outDir} ${id}`);
        assert.equal(tidy(card.querySelector('.summary').text), tidy(data.summary), `${outDir} ${id}`);
        assert.deepEqual(card.querySelectorAll('.pills a.pill').map((pill) => [tidy(pill.text), pill.getAttribute('href')]), pillsOf(data.tags), `${outDir} ${id}`);
        assert.equal(card.querySelector('.post-project'), null, `${outDir} ${id}: no link to the project on its own list page`);
      });
      assert.equal(main.querySelectorAll('.no-posts').length, expected.length === 0 ? 1 : 0, `${outDir} ${id}: the empty-list line shows only without posts`);
    }
  }
});

test('a private project links outside the site only from the References frame of its post, never to my own GitHub account, and does not mention GitHub', () => {
  for (const { outDir, projects, posts } of BUILDS) {
    for (const { id, data } of projects.filter((project) => project.data.private)) {
      // The list page, and every post that names the project, the one holding the text of its former project page included.
      const routes = [`/projects/${id}/`, ...posts.filter((post) => post.data.project === id).map((post) => `/blog/${post.id}/`)];
      for (const route of routes) {
        const main = loadPage(outDir, route).querySelector('main');
        // Citations of published papers and documentation may link out; nothing else on the page may, so no link can lead to the code.
        const outside = main.querySelectorAll('a[href^="http"], a[href^="//"]');
        const cited = main.querySelectorAll('ul.references a');
        assert.deepEqual(outside.filter((link) => !cited.includes(link)).map((link) => link.getAttribute('href')), [], `${route} (${data.title}) links out only from its references`);
        // Other people's public work on GitHub may be cited; nothing may point at my own account, where the private code lives.
        assert.deepEqual(outside.map((link) => link.getAttribute('href')).filter((href) => /github\.com\/ekmungi\b/i.test(href)), [], `${route} has no link to my GitHub account`);
        assert.ok(!/github/i.test(tidy(main.text)), `${route} does not mention GitHub`);
      }
      assert.equal(tidy(loadPage(outDir, `/projects/${id}/`).querySelector('main .facts').text).endsWith('· Code private'), true, id);
    }
  }
});

test('on the projects page only the Projects link is marked "page", and on a list page only the Projects link is marked "true"', () => {
  for (const { outDir, projects } of BUILDS) {
    const index = loadPage(outDir, '/projects/');
    assert.deepEqual(markedNav(index), [['Projects', 'page']], outDir);
    assert.equal(index.querySelectorAll('[aria-current]').length, 1, `${outDir}: nothing else is marked`);
    for (const { id } of projects) {
      const page = loadPage(outDir, `/projects/${id}/`);
      assert.deepEqual(markedNav(page), [['Projects', 'true']], `${outDir} ${id}`);
      assert.equal(page.querySelectorAll('[aria-current]').length, 1, `${outDir} ${id}: nothing else is marked`);
    }
  }
});

test('the projects pages work without JavaScript: they ship no script', () => {
  for (const { outDir, projects } of BUILDS) {
    for (const route of ['/projects/', ...projects.map(({ id }) => `/projects/${id}/`)]) {
      assert.equal(loadPage(outDir, route).querySelectorAll('script').length, 0, `${outDir} ${route}`);
    }
  }
});

test('every github.com/ekmungi link in dist and dist-test is on the public allow-list, and every project repository is seen', () => {
  // A link typed in a Markdown body bypasses the content schema, so every built page is scanned, hrefs and visible text alike.
  for (const { outDir, projects } of BUILDS) {
    const seen = new Set();
    const files = allHtmlFiles(outDir);
    assert.ok(files.length > 5, `${outDir}: the scan read ${files.length} files`);
    for (const file of files) {
      const html = readFileSync(file, 'utf8');
      assert.deepEqual(badRepoMentions(html, SITE.publicRepos), [], `${file} names a repository that is not on the public allow-list`);
      repoMentions(html).forEach((name) => seen.add(name));
    }
    // The scan does see the project links: every repository a shown list page links to was found.
    const linked = projects.filter(({ data }) => data.repo).map(({ data }) => repoName(data.repo));
    assert.deepEqual(linked.filter((name) => !seen.has(name)), [], `${outDir}: every project repository was found by the scan`);
  }
});
