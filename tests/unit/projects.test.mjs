// Unit tests for src/lib/projects.ts: the status line, the A-to-Z order of projects, the date and order of updates, and the project that
// opens a blog post instead of a page of its own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatDay, hasOwnPage, postLinkProblems, projectHref, sortByTitle, sortUpdatesDesc, statusLabel } from '../../src/lib/projects.ts';

test('statusLabel says "Public on GitHub" when the project has a repo', () => {
  assert.equal(statusLabel({ repo: 'https://github.com/ekmungi/smart-search', private: false, status: 'anything' }), 'Public on GitHub');
});

test('statusLabel says "Code private" when the project is private', () => {
  assert.equal(statusLabel({ private: true, status: 'anything' }), 'Code private');
});

test('statusLabel falls back to the written status when there is neither a repo nor a private flag', () => {
  assert.equal(statusLabel({ private: false, status: 'Planned' }), 'Planned');
});

test('sortByTitle orders A to Z ignoring case and does not change the list it was given', () => {
  const projects = [{ data: { title: 'spyglass' } }, { data: { title: 'Smart Search MCP' } }, { data: { title: 'Smart Search' } }, { data: { title: 'AI Meeting Notes' } }];
  const sorted = sortByTitle(projects);
  assert.deepEqual(
    sorted.map((project) => project.data.title),
    ['AI Meeting Notes', 'Smart Search', 'Smart Search MCP', 'spyglass'],
  );
  assert.equal(projects[0].data.title, 'spyglass', 'the input list is untouched');
});

test('sortUpdatesDesc puts the newest update first and does not change the list it was given', () => {
  const updates = [
    { date: new Date('2026-01-05'), text: 'older' },
    { date: new Date('2026-03-01'), text: 'newest' },
    { date: new Date('2026-02-10'), text: 'middle' },
  ];
  assert.deepEqual(
    sortUpdatesDesc(updates).map((update) => update.text),
    ['newest', 'middle', 'older'],
  );
  assert.equal(updates[0].text, 'older');
});

test('formatDay writes a date as day, month name and year, from the calendar day in the file', () => {
  assert.equal(formatDay(new Date('2026-10-21')), '21 October 2026');
  assert.equal(formatDay(new Date('2026-01-05')), '5 January 2026');
});

test('projectHref leads to the project page, or to the blog post the project names', () => {
  assert.equal(projectHref({ id: 'smart-search', data: {} }), '/projects/smart-search/');
  assert.equal(projectHref({ id: 'face-study', data: { post: 'a-long-article' } }), '/blog/a-long-article/');
});

test('hasOwnPage is true unless the project names a post', () => {
  assert.equal(hasOwnPage({ data: {} }), true);
  assert.equal(hasOwnPage({ data: { post: 'a-long-article' } }), false);
});

/** A project as getCollection gives it, reduced to the fields the post check reads. */
const linked = (id, post, draft = false) => ({ id, data: { post, draft } });

/** A post as getCollection gives it, reduced to the field the post check reads. */
const article = (id, draft = false) => ({ id, data: { draft } });

test('postLinkProblems finds nothing when every named post exists and is published, and ignores projects that name no post', () => {
  assert.deepEqual(postLinkProblems([linked('a', 'post-a'), { id: 'b', data: { draft: false } }], [article('post-a')]), []);
});

test('postLinkProblems names the project and the post when the post does not exist, whether the project is a draft or not', () => {
  for (const draft of [false, true]) {
    const problems = postLinkProblems([linked('face-study', 'no-such-post', draft)], [article('post-a')]);
    assert.equal(problems.length, 1, `draft: ${draft}`);
    assert.match(problems[0], /"face-study"/);
    assert.match(problems[0], /"no-such-post"/);
    assert.match(problems[0], /not in src\/content\/posts/);
  }
});

test('postLinkProblems refuses a published project that names a draft post, because its tile would lead to a page that is not built', () => {
  const problems = postLinkProblems([linked('face-study', 'draft-post')], [article('draft-post', true)]);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /"face-study"/);
  assert.match(problems[0], /"draft-post"/);
  assert.match(problems[0], /is a draft/);
});

test('postLinkProblems lets a draft project name a draft post or a published one', () => {
  const projects = [linked('a', 'draft-post', true), linked('b', 'post-a', true)];
  assert.deepEqual(postLinkProblems(projects, [article('draft-post', true), article('post-a')]), []);
});

test('postLinkProblems lists every problem in the order of the projects, and does not change the lists it was given', () => {
  const projects = [linked('first', 'missing'), linked('second', 'draft-post')];
  const posts = [article('draft-post', true)];
  const problems = postLinkProblems(projects, posts);
  assert.equal(problems.length, 2);
  assert.match(problems[0], /"first"/);
  assert.match(problems[1], /"second"/);
  assert.deepEqual(projects.map(({ id }) => id), ['first', 'second']);
  assert.equal(posts.length, 1);
});
