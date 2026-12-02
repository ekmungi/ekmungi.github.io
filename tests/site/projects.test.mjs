// Site tests for the projects page (/projects/) and the project pages on the real builds. The production build (dist/) shows the published
// projects and the test build (dist-test/) shows drafts too. What each build must show is derived from the project files, so the tests keep
// passing as projects are added or published; fixed states are tested on fixture builds in fixture-projects.test.mjs. A project that names a
// post has a tile but no page of its own: its tile leads to the post.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hasProjectPage, isDraft, projectAddress, readEntries, shownDay, sortByTitle, statusOf } from '../content-data.mjs';
import { allHtmlFiles, loadPage, tidy } from '../helpers.mjs';
import { badRepoMentions, repoMentions } from '../repo-scan.mjs';
import { SITE } from '../../src/data/site.ts';

const ALL_PROJECTS = readEntries('projects');
const ALL_POSTS = readEntries('posts');

/**
 * Each build with the projects it must show as tiles, and among them the projects that have a page of their own.
 * @param {string} outDir - the build folder.
 * @param {object[]} projects - the projects the build shows.
 * @returns {{ outDir: string, projects: object[], pages: object[] }} the build and what it must show.
 */
const build = (outDir, projects) => ({ outDir, projects, pages: projects.filter(hasProjectPage) });

const BUILDS = [build('dist', ALL_PROJECTS.filter((project) => !isDraft(project))), build('dist-test', ALL_PROJECTS)];

/** The column span of a frame, read from its "s<number>" class; null when it has none. */
const spanOf = (frame) => {
  const match = frame.classList.value.map((name) => /^s(\d+)$/.exec(name)).find(Boolean);
  return match ? Number(match[1]) : null;
};

/** The title of a frame, empty when it has none; a heading inside the frame's own text is not its title. */
const titleOf = (frame) => tidy(frame.querySelector('h2.frame-title')?.text ?? '');

/** The [title, span] pairs of the frames inside <main> of a built page, in page order. */
const framesOf = (outDir, route) => loadPage(outDir, route).querySelectorAll('main .frame').map((frame) => [titleOf(frame), spanOf(frame)]);

/** The tiles under one frame heading as [address, title, summary, status]; empty when the frame is missing. */
const tilesUnder = (outDir, heading) =>
  (loadPage(outDir, '/projects/').querySelectorAll('main .frame').find((frame) => tidy(frame.querySelector('h2')?.text ?? '') === heading)?.querySelectorAll('a.tile') ?? []).map((tile) => [
    tile.getAttribute('href'),
    tidy(tile.querySelector('.tile-title').text),
    tidy(tile.querySelector('.tile-meta').text),
    tidy(tile.querySelector('.tile-badge').text),
  ]);

/** The tiles a list of projects must give, A to Z, as [address, title, summary, status]; a project that names a post leads to the post. */
const expectedTiles = (projects) => sortByTitle(projects).map((project) => [projectAddress(project), project.data.title, tidy(project.data.summary), statusOf(project.data)]);

/** The projects of one kind. */
const ofKind = (projects, kind) => projects.filter(({ data }) => data.kind === kind);

/** The marked top-bar links of a page as [label, value]. */
const markedNav = (page) => page.querySelectorAll('header nav a[aria-current]').map((link) => [tidy(link.text), link.getAttribute('aria-current')]);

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

test('each frame lists its projects A to Z, each with its title, summary and status line', () => {
  for (const { outDir, projects } of BUILDS) {
    assert.deepEqual(tilesUnder(outDir, 'Research projects'), expectedTiles(ofKind(projects, 'research')), `${outDir} research`);
    assert.deepEqual(tilesUnder(outDir, 'Software projects'), expectedTiles(ofKind(projects, 'software')), `${outDir} software`);
  }
});

test('a project page exists only in a build that shows the project, and never for a project that names a post', () => {
  for (const { outDir, pages } of BUILDS) {
    const shown = new Set(pages.map(({ id }) => id));
    for (const { id } of ALL_PROJECTS) {
      if (shown.has(id)) assert.ok(loadPage(outDir, `/projects/${id}/`).querySelector('h1'), `${outDir} ${id}`);
      else assert.throws(() => loadPage(outDir, `/projects/${id}/`), /not found/, `${outDir} ${id}`);
    }
  }
});

test('a project page shows its title, kind and status, and links in its head only to its repository and notebook', () => {
  for (const { outDir, pages } of BUILDS) {
    for (const { id, data } of pages) {
      const main = loadPage(outDir, `/projects/${id}/`).querySelector('main');
      assert.deepEqual(main.querySelectorAll('h1').map((h1) => tidy(h1.text)), [data.title], id);
      assert.equal(tidy(main.querySelector('.lede').text), `${data.kind === 'research' ? 'Research project' : 'Software project'} · ${statusOf(data)}`, id);
      const links = main.querySelectorAll('.head .links a').map((link) => [tidy(link.text), link.getAttribute('href')]);
      const expected = [...(data.repo ? [['View the code on GitHub', data.repo]] : []), ...(data.colab ? [['Open the notebook in Google Colab', data.colab]] : [])];
      assert.deepEqual(links, expected, id);
      assert.equal(main.querySelectorAll('nav').length, 0, `${id}: no <nav> inside <main>`);
    }
  }
});

test('a private project links outside the site only from its References frame, never to my own GitHub account, and does not mention GitHub', () => {
  for (const { outDir, pages } of BUILDS) {
    for (const { id, data } of pages.filter((project) => project.data.private)) {
      const main = loadPage(outDir, `/projects/${id}/`).querySelector('main');
      assert.equal(tidy(main.querySelector('.lede').text).endsWith('· Code private'), true, id);
      // Citations of published papers and documentation may link out; nothing else on the page may, so no link can lead to the code.
      const outside = main.querySelectorAll('a[href^="http"], a[href^="//"]');
      const cited = main.querySelectorAll('ul.references a');
      assert.deepEqual(outside.filter((link) => !cited.includes(link)).map((link) => link.getAttribute('href')), [], `${id} (${data.title}) links out only from its references`);
      // Other people's public work on GitHub may be cited; nothing may point at my own account, where the private code lives.
      assert.deepEqual(outside.map((link) => link.getAttribute('href')).filter((href) => /github\.com\/ekmungi\b/i.test(href)), [], `${id} has no link to my GitHub account`);
      assert.ok(!/github/i.test(tidy(main.text)), `${id} does not mention GitHub`);
    }
  }
});

test('a project page has its text frame, beside it an Updates frame with the dated updates newest first when it has any, below them a What it looks like frame when it has views and a How it works frame when it has a diagram, and last a References frame when it has references', () => {
  for (const { outDir, pages } of BUILDS) {
    for (const { id, data } of pages) {
      const route = `/projects/${id}/`;
      const updates = [...(data.updates ?? [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
      const expected = [
        ...(updates.length > 0 ? [['', 8], ['Updates', 4]] : [['', 12]]),
        ...((data.views ?? []).length > 0 ? [['What it looks like', 12]] : []),
        ...(data.diagram ? [['How it works', 12]] : []),
        ...((data.references ?? []).length > 0 ? [['References', 12]] : []),
      ];
      assert.deepEqual(framesOf(outDir, route), expected, `${outDir} ${route}`);
      const items = loadPage(outDir, route).querySelectorAll('main ul.updates li');
      assert.deepEqual(
        items.map((item) => [item.querySelector('time').getAttribute('datetime'), tidy(item.querySelector('time').text), tidy(item.querySelector('span').text)]),
        updates.map(({ date, text }) => [String(date), shownDay(String(date)), tidy(text)]),
        `${outDir} ${route}`,
      );
    }
  }
});

test('a project diagram is drawn inline as an accessible image, named by its own title and description, with its caption below', () => {
  for (const { outDir, pages } of BUILDS) {
    for (const { id, data } of pages.filter((project) => project.data.diagram)) {
      const frame = loadPage(outDir, `/projects/${id}/`)
        .querySelectorAll('main .frame')
        .find((candidate) => titleOf(candidate) === 'How it works');
      const svg = frame.querySelector('figure svg');
      assert.ok(svg, `${outDir} ${id}: the diagram is inline SVG`);
      assert.equal(svg.getAttribute('role'), 'img', `${outDir} ${id}`);
      const names = (svg.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean);
      assert.deepEqual(names.map((name) => svg.querySelector(`[id="${name}"]`)?.tagName.toLowerCase()), ['title', 'desc'], `${outDir} ${id}`);
      for (const name of names) assert.notEqual(tidy(svg.querySelector(`[id="${name}"]`).text), '', `${outDir} ${id}: ${name} is filled in`);
      assert.equal(tidy(frame.querySelector('figure figcaption').text), tidy(data.diagram.caption), `${outDir} ${id}`);
    }
  }
});

test('a project with a notice shows it first, above every frame, as a warning box named by its own heading', () => {
  for (const { outDir, pages } of BUILDS) {
    for (const { id, data } of pages) {
      const grid = loadPage(outDir, `/projects/${id}/`).querySelector('main .grid');
      const notice = grid.querySelector('aside.notice');
      if (!data.notice) {
        assert.equal(notice, null, `${outDir} ${id}: no notice`);
        continue;
      }
      assert.ok(notice, `${outDir} ${id}: the notice is shown`);
      assert.equal(grid.childNodes.filter((node) => node.nodeType === 1)[0], notice, `${outDir} ${id}: the notice comes first`);
      const heading = notice.querySelector('h2');
      assert.equal(notice.getAttribute('aria-labelledby'), heading.getAttribute('id'), `${outDir} ${id}`);
      assert.equal(tidy(heading.text), tidy(data.notice.title), `${outDir} ${id}`);
      assert.equal(tidy(notice.querySelector('p').text), tidy(data.notice.text), `${outDir} ${id}`);
    }
  }
});

test('each view of a project interface is drawn inline as an accessible image, in file order, with its caption below', () => {
  for (const { outDir, pages } of BUILDS) {
    for (const { id, data } of pages.filter((project) => (project.data.views ?? []).length > 0)) {
      const frame = loadPage(outDir, `/projects/${id}/`)
        .querySelectorAll('main .frame')
        .find((candidate) => titleOf(candidate) === 'What it looks like');
      const figures = frame.querySelectorAll('figure.view');
      assert.equal(figures.length, data.views.length, `${outDir} ${id}`);
      figures.forEach((figure, index) => {
        const svg = figure.querySelector('svg');
        assert.ok(svg, `${outDir} ${id}: view ${index + 1} is inline SVG`);
        assert.equal(svg.getAttribute('role'), 'img', `${outDir} ${id}`);
        const names = (svg.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean);
        assert.deepEqual(names.map((name) => svg.querySelector(`[id="${name}"]`)?.tagName.toLowerCase()), ['title', 'desc'], `${outDir} ${id}`);
        assert.equal(tidy(figure.querySelector('figcaption').text), tidy(data.views[index].caption), `${outDir} ${id}`);
      });
    }
  }
});

test('the References frame lists each paper in file order: its linked title, its authors and source, and what the project takes from it', () => {
  for (const { outDir, pages } of BUILDS) {
    for (const { id, data } of pages.filter((project) => (project.data.references ?? []).length > 0)) {
      const frame = loadPage(outDir, `/projects/${id}/`)
        .querySelectorAll('main .frame')
        .find((candidate) => titleOf(candidate) === 'References');
      const items = frame.querySelectorAll('ul.references li');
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

test('every project tile links to an existing page: its own page with the same title, or the post it names with the post\'s title', () => {
  for (const { outDir } of BUILDS) {
    for (const tile of loadPage(outDir, '/projects/').querySelectorAll('main a.tile')) {
      const href = tile.getAttribute('href');
      const [, section, slug] = /^\/(projects|blog)\/([a-z0-9-]+)\/$/.exec(href) ?? [];
      assert.ok(section, `${outDir} ${href}: an address inside /projects/ or /blog/`);
      const title = section === 'blog' ? ALL_POSTS.find(({ id }) => id === slug)?.data.title : tile.querySelector('.tile-title').text;
      // loadPage throws, naming the missing file, when the page was not built.
      assert.equal(tidy(loadPage(outDir, href).querySelector('main h1').text), tidy(title ?? ''), `${outDir} ${href}`);
    }
  }
});

test('on the projects page only the Projects link is marked "page", and on a project page only the Projects link is marked "true"', () => {
  for (const { outDir, pages } of BUILDS) {
    const index = loadPage(outDir, '/projects/');
    assert.deepEqual(markedNav(index), [['Projects', 'page']], outDir);
    assert.equal(index.querySelectorAll('[aria-current]').length, 1, `${outDir}: nothing else is marked`);
    for (const { id } of pages) {
      const page = loadPage(outDir, `/projects/${id}/`);
      assert.deepEqual(markedNav(page), [['Projects', 'true']], `${outDir} ${id}`);
      assert.equal(page.querySelectorAll('[aria-current]').length, 1, `${outDir} ${id}: nothing else is marked`);
    }
  }
});

test('the projects pages work without JavaScript: they ship no script', () => {
  for (const { outDir, pages } of BUILDS) {
    for (const route of ['/projects/', ...pages.map(({ id }) => `/projects/${id}/`)]) {
      assert.equal(loadPage(outDir, route).querySelectorAll('script').length, 0, `${outDir} ${route}`);
    }
  }
});

test('every github.com/ekmungi link in dist and dist-test is on the public allow-list, and every project repository is seen', () => {
  // Ruling 11: a link typed in a Markdown body bypasses the content schema, so every built page is scanned, hrefs and visible text alike.
  for (const { outDir, pages } of BUILDS) {
    const seen = new Set();
    const files = allHtmlFiles(outDir);
    assert.ok(files.length > 5, `${outDir}: the scan read ${files.length} files`);
    for (const file of files) {
      const html = readFileSync(file, 'utf8');
      assert.deepEqual(badRepoMentions(html, SITE.publicRepos), [], `${file} names a repository that is not on the public allow-list`);
      repoMentions(html).forEach((name) => seen.add(name));
    }
    // The scan does see the project links: every repository a shown project page links to was found. A project that names a post has no
    // page of its own, so whether its repository appears depends on what the post says.
    const linked = pages.filter(({ data }) => data.repo).map(({ data }) => data.repo.replace(/\/$/, '').split('/').pop().toLowerCase());
    assert.deepEqual(linked.filter((name) => !seen.has(name)), [], `${outDir}: every project repository was found by the scan`);
  }
});
