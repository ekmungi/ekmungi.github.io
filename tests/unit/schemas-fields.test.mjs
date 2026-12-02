// Unit tests for src/content/schemas.ts: titles and summaries that must say something, the project a post names, the parts a post keeps
// from a former project page (diagram, notice, views, references, updates) and their refusal on a project, and the language and
// translation of a paper title.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { postSchema, profileSchema, projectSchema, researchSchema } from '../../src/content/schemas.ts';

/** Collect every error message of a failed parse into one string, for message assertions. */
const messages = (result) => (result.success ? '' : result.error.issues.map((issue) => issue.message).join(' | '));

const post = { title: 'x', date: '2026-10-21', summary: 's', tags: ['a'] };
const project = { title: 'X', kind: 'software', summary: 's', status: 'x' };

// Values that are empty once their spaces are removed: empty, spaces, a tab and a line break, and no-break spaces.
const BLANK = ['', '   ', '\t\n', '\u{a0}\u{a0}'];

test('a post title or summary that is empty after trimming fails, and says which field', () => {
  for (const field of ['title', 'summary']) {
    for (const value of BLANK) {
      const result = postSchema.safeParse({ ...post, [field]: value });
      assert.equal(result.success, false, `${field}: ${JSON.stringify(value)}`);
      assert.match(messages(result), new RegExp(`needs a ${field}`), field);
    }
  }
});

test('a project title or summary that is empty after trimming fails, and says which field', () => {
  for (const field of ['title', 'summary']) {
    for (const value of BLANK) {
      const result = projectSchema.safeParse({ ...project, [field]: value });
      assert.equal(result.success, false, `${field}: ${JSON.stringify(value)}`);
      assert.match(messages(result), new RegExp(`needs a ${field}`), field);
    }
  }
});

test('a title or summary with text keeps its spacing as written', () => {
  assert.equal(postSchema.parse({ ...post, title: ' Spaced ' }).title, ' Spaced ');
  assert.equal(projectSchema.parse({ ...project, summary: 'One line.' }).summary, 'One line.');
});

test('a post diagram names an SVG file in src/assets/diagrams and needs a caption', () => {
  const diagram = { file: 'smart-search.svg', caption: 'From a file on disk to a search result.' };
  assert.deepEqual(postSchema.parse({ ...post, diagram }).diagram, diagram);
  for (const file of ['Smart-Search.svg', 'smart search.svg', '../x.svg', 'diagrams/x.svg', 'x.png', '.svg', '']) {
    const result = postSchema.safeParse({ ...post, diagram: { file, caption: 'c' } });
    assert.equal(result.success, false, JSON.stringify(file));
    assert.match(messages(result), /src\/assets\/diagrams/, JSON.stringify(file));
  }
  for (const caption of BLANK) {
    const result = postSchema.safeParse({ ...post, diagram: { file: 'x.svg', caption } });
    assert.equal(result.success, false, JSON.stringify(caption));
    assert.match(messages(result), /needs a caption/);
  }
});

test('a post notice needs a title and a text, and says which one is missing', () => {
  const notice = { title: 'Record only with consent', text: 'Ask everyone first.' };
  assert.deepEqual(postSchema.parse({ ...post, notice }).notice, notice);
  assert.equal(postSchema.parse(post).notice, undefined);
  for (const field of ['title', 'text']) {
    for (const value of BLANK) {
      const result = postSchema.safeParse({ ...post, notice: { ...notice, [field]: value } });
      assert.equal(result.success, false, `${field}: ${JSON.stringify(value)}`);
      assert.match(messages(result), new RegExp(`notice needs a ${field}`), field);
    }
  }
});

test('a post view names an SVG file in src/assets/diagrams and needs a caption, and a post without views has none', () => {
  const view = { file: 'settings-view.svg', caption: 'The settings tab.' };
  assert.deepEqual(postSchema.parse({ ...post, views: [view] }).views, [view]);
  assert.deepEqual(postSchema.parse(post).views, []);
  for (const file of ['Settings.svg', '../x.svg', 'x.png', '']) {
    const result = postSchema.safeParse({ ...post, views: [{ file, caption: 'c' }] });
    assert.equal(result.success, false, JSON.stringify(file));
    assert.match(messages(result), /src\/assets\/diagrams/, JSON.stringify(file));
  }
  for (const caption of BLANK) {
    const result = postSchema.safeParse({ ...post, views: [{ file: 'x.svg', caption }] });
    assert.equal(result.success, false, JSON.stringify(caption));
    assert.match(messages(result), /view needs a caption/);
  }
});

test('a project no longer names a post: the field is refused, and the message says to name the project in each post instead', () => {
  assert.equal(projectSchema.safeParse(project).success, true);
  for (const post of ['face-detection-and-identification', 'post', '']) {
    const result = projectSchema.safeParse({ ...project, post });
    assert.equal(result.success, false, JSON.stringify(post));
    assert.match(messages(result), /`project:`/, JSON.stringify(post));
  }
});

test('a project no longer holds the parts of a page: a notice, updates, views, a diagram or references are refused, and the message says to move them into a post', () => {
  const parts = {
    notice: { title: 'Record only with consent', text: 'Ask everyone first.' },
    updates: [{ date: '2026-11-04', text: 'First full run.' }],
    views: [{ file: 'settings-view.svg', caption: 'The settings tab.' }],
    diagram: { file: 'smart-search.svg', caption: 'From a file on disk to a search result.' },
    references: [{ title: 'A paper', url: 'https://doi.org/10.1/x', authors: 'A and B', source: 'SIGIR 2009', use: 'What it is used for.' }],
  };
  for (const [field, value] of Object.entries(parts)) {
    const result = projectSchema.safeParse({ ...project, [field]: value });
    assert.equal(result.success, false, field);
    const message = messages(result);
    assert.ok(message.includes(`\`${field}\``), `${field}: the message names the field`);
    assert.ok(message.includes('src/content/posts') && message.includes('`project:`'), `${field}: the message says to move it into a post`);
  }
});

test("a post may name its project by the project's file name in src/content/projects, written as lower-case words joined by hyphens", () => {
  assert.equal(postSchema.parse(post).project, undefined);
  for (const name of ['spyglass', 'jeeves-view', 'face-detection-and-identification']) {
    assert.equal(postSchema.parse({ ...post, project: name }).project, name);
  }
  for (const name of ['Spyglass', 'jeeves view', 'jeeves_view', 'spyglass.md', '../spyglass', 'projects/spyglass', '/projects/spyglass/', '-spyglass', 'spyglass-', 'jeeves--view', '']) {
    const result = postSchema.safeParse({ ...post, project: name });
    assert.equal(result.success, false, JSON.stringify(name));
    assert.match(messages(result), /src\/content\/projects/, JSON.stringify(name));
  }
});

test('a post keeps the parts of a converted project page: its notice, updates, views, diagram and references; a post without them has none', () => {
  const parts = {
    notice: { title: 'Record only with consent', text: 'Ask everyone first.' },
    updates: [{ date: '2026-11-04', text: 'First full run.' }],
    views: [{ file: 'settings-view.svg', caption: 'The settings tab.' }],
    diagram: { file: 'smart-search.svg', caption: 'From a file on disk to a search result.' },
    references: [{ title: 'A paper', url: 'https://doi.org/10.1/x', authors: 'A and B', source: 'SIGIR 2009', use: 'What it is used for.' }],
  };
  const parsed = postSchema.parse({ ...post, ...parts });
  assert.deepEqual(parsed.notice, parts.notice);
  assert.deepEqual(parsed.updates, [{ date: new Date('2026-11-04'), text: 'First full run.' }]);
  assert.deepEqual(parsed.views, parts.views);
  assert.deepEqual(parsed.diagram, parts.diagram);
  assert.deepEqual(parsed.references, parts.references);
  const plain = postSchema.parse(post);
  assert.deepEqual([plain.notice, plain.updates, plain.views, plain.diagram, plain.references], [undefined, [], [], undefined, []]);
  assert.equal(postSchema.safeParse({ ...post, views: [{ file: '../x.svg', caption: 'c' }] }).success, false, 'each view is checked');
});

test('a post reference has a title, a web address, authors, a source and a use, and a post without references has none', () => {
  const reference = { title: 'A paper', url: 'https://doi.org/10.1/x', authors: 'A and B', source: 'SIGIR 2009', use: 'What it is used for.' };
  assert.deepEqual(postSchema.parse({ ...post, references: [reference] }).references, [reference]);
  assert.deepEqual(postSchema.parse(post).references, []);
  for (const field of ['title', 'authors', 'source', 'use']) {
    for (const value of BLANK) {
      const result = postSchema.safeParse({ ...post, references: [{ ...reference, [field]: value }] });
      assert.equal(result.success, false, `${field}: ${JSON.stringify(value)}`);
      assert.match(messages(result), new RegExp(`reference needs a ${field}`), field);
    }
  }
  for (const url of [undefined, '', 'doi.org/10.1/x', 'javascript:alert(1)']) {
    const result = postSchema.safeParse({ ...post, references: [{ ...reference, url }] });
    assert.equal(result.success, false, JSON.stringify(url));
  }
});

test('a paper or publication may name the language of its title and give a translation', () => {
  const paper = { title: 'Un titre', lang: 'fr', translation: 'A title' };
  const research = { title: 'T', period: 'p', place: 'q', summary: 's', order: 1, papers: [paper] };
  assert.deepEqual(researchSchema.parse(research).papers[0], paper);
  const profile = {
    glance: { now: 'a', basedIn: 'b', experience: 'c', education: 'd', languages: 'e' },
    experience: [],
    publications: [paper],
    patents: [],
    mentoring: [],
    education: [],
  };
  assert.deepEqual(profileSchema.parse(profile).publications[0], paper);
});

test('the language of a paper title must be a language tag, such as "fr" or "de-CH"', () => {
  const research = (lang) => ({ title: 'T', period: 'p', place: 'q', summary: 's', order: 1, papers: [{ title: 'x', lang }] });
  for (const lang of ['fr', 'de-CH', 'pt-BR']) assert.equal(researchSchema.safeParse(research(lang)).success, true, lang);
  for (const lang of ['', 'French', 'f', 'fr_FR', 'fr "x"']) assert.equal(researchSchema.safeParse(research(lang)).success, false, lang);
});
