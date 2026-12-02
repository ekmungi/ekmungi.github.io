// Unit tests for the posts of a project in src/lib/projects.ts: which posts belong to a project and in what order, and the check that stops
// the build when a post names a project that does not exist, or a published post names a draft project; and the address of the page that
// shows one drawing of a post at its drawn width.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawingHref, postsOfProject, projectLinkProblems, projectTextProblems } from '../../src/lib/projects.ts';

/** A post as getCollection gives it, reduced to the fields the project helpers read. */
const article = (id, { project, date = '2026-01-01', title = id, draft = false } = {}) => ({ id, data: { project, date: new Date(date), title, draft } });

/** A project as getCollection gives it, reduced to the fields the project helpers read. */
const study = (id, draft = false) => ({ id, data: { draft } });

test('postsOfProject keeps only the posts that name the project', () => {
  const posts = [
    article('mine', { project: 'spyglass' }),
    article('other', { project: 'jeeves' }),
    article('loose'),
  ];
  assert.deepEqual(postsOfProject('spyglass', posts).map(({ id }) => id), ['mine']);
  assert.deepEqual(postsOfProject('smart-search', posts), []);
});

test('postsOfProject orders the posts newest first, and posts of the same day by title A to Z ignoring case', () => {
  const posts = [
    article('old', { project: 'spyglass', date: '2026-10-23' }),
    article('new', { project: 'spyglass', date: '2026-12-02' }),
    article('same-day-b', { project: 'spyglass', date: '2026-11-13', title: 'b release' }),
    article('same-day-a', { project: 'spyglass', date: '2026-11-13', title: 'A release' }),
  ];
  assert.deepEqual(postsOfProject('spyglass', posts).map(({ id }) => id), ['new', 'same-day-a', 'same-day-b', 'old']);
});

test('postsOfProject does not change the list it was given', () => {
  const posts = [article('old', { project: 'spyglass', date: '2026-01-01' }), article('new', { project: 'spyglass', date: '2026-02-02' })];
  postsOfProject('spyglass', posts);
  assert.deepEqual(posts.map(({ id }) => id), ['old', 'new']);
});

test('projectLinkProblems finds nothing when every named project exists, and ignores posts that name no project', () => {
  const posts = [article('a', { project: 'spyglass' }), article('b'), article('c', { project: 'jeeves', draft: true })];
  assert.deepEqual(projectLinkProblems(posts, [study('spyglass'), study('jeeves')]), []);
});

test('projectLinkProblems names the post and the project when the project does not exist, whether the post is a draft or not', () => {
  for (const draft of [false, true]) {
    const problems = projectLinkProblems([article('release-notes', { project: 'no-such-project', draft })], [study('spyglass')]);
    assert.equal(problems.length, 1, `draft: ${draft}`);
    assert.match(problems[0], /"release-notes"/);
    assert.match(problems[0], /"no-such-project"/);
    assert.match(problems[0], /not in src\/content\/projects/);
  }
});

test('projectLinkProblems refuses a published post that names a draft project, because its project link would lead to a page that is not built', () => {
  const problems = projectLinkProblems([article('release-notes', { project: 'draft-study' })], [study('draft-study', true)]);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /"release-notes"/);
  assert.match(problems[0], /"draft-study"/);
  assert.match(problems[0], /is a draft/);
});

test('projectLinkProblems lets a draft post name a draft project', () => {
  assert.deepEqual(projectLinkProblems([article('notes', { project: 'draft-study', draft: true })], [study('draft-study', true)]), []);
});

test('projectLinkProblems lists every problem in the order of the posts', () => {
  const posts = [article('first', { project: 'missing' }), article('second', { project: 'draft-study' })];
  const problems = projectLinkProblems(posts, [study('draft-study', true)]);
  assert.equal(problems.length, 2);
  assert.match(problems[0], /"first"/);
  assert.match(problems[1], /"second"/);
});

test('projectTextProblems names each project file that still holds text, because a project page no longer shows any', () => {
  const projects = [
    { id: 'empty', body: '' },
    { id: 'spaces', body: '  \n\n' },
    { id: 'missing' },
    { id: 'with-text', body: '\nThe old page text.\n' },
  ];
  const problems = projectTextProblems(projects);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /"with-text"/);
  assert.match(problems[0], /src\/content\/posts/);
});

test('the page of a drawing sits under its post and is named after the drawing file, without .svg', () => {
  assert.equal(drawingHref('ai-meeting-notes', 'ai-meeting-notes-start.svg'), '/blog/ai-meeting-notes/ai-meeting-notes-start/');
  assert.equal(drawingHref('jeeves', 'jeeves.svg'), '/blog/jeeves/jeeves/');
});
