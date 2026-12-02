// Site tests on fixture builds (npm run build:fixtures): a real build refuses a post whose title is only spaces and says which field is
// wrong, refuses a post whose diagram or view file is missing and names the file, refuses a post whose project cannot be opened and names
// the post and the project, and refuses a project file that still holds text and names the project.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { REPO_ROOT } from '../helpers.mjs';
import { FIXTURE_ROOT } from '../fixture-build.mjs';
import { BROKEN_LINKS, TEXT_LEFT } from '../fixtures/definitions.mjs';

test('astro build fails on a post without a title, and the message names the title', () => {
  const { status, output } = JSON.parse(readFileSync(join(REPO_ROOT, FIXTURE_ROOT, 'no-title', 'result.json'), 'utf8'));
  assert.notEqual(status, 0, 'the build failed');
  assert.match(output, /A post needs a title/);
});

test('astro build fails on a post whose diagram file does not exist, and the message names the file', () => {
  const { status, output } = JSON.parse(readFileSync(join(REPO_ROOT, FIXTURE_ROOT, 'missing-diagram', 'result.json'), 'utf8'));
  assert.notEqual(status, 0, 'the build failed');
  assert.match(output, /fixture-missing\.svg/);
});

test('astro build fails on a post whose view file does not exist, and the message names the file', () => {
  const { status, output } = JSON.parse(readFileSync(join(REPO_ROOT, FIXTURE_ROOT, 'missing-view', 'result.json'), 'utf8'));
  assert.notEqual(status, 0, 'the build failed');
  assert.match(output, /fixture-missing-view\.svg/);
});

test('astro build fails on a post whose project does not exist, or on a published post whose project is a draft, and the message names the posts and the projects', () => {
  const { status, output } = JSON.parse(readFileSync(join(REPO_ROOT, FIXTURE_ROOT, 'project-link-broken', 'result.json'), 'utf8'));
  assert.notEqual(status, 0, 'the build failed');
  assert.match(output, new RegExp(`"${BROKEN_LINKS.missingPost}" names the project "${BROKEN_LINKS.missingProject}", which is not in src/content/projects`));
  assert.match(output, new RegExp(`"${BROKEN_LINKS.draftPost}" is published, but the project it names, "${BROKEN_LINKS.draftProject}", is a draft`));
});

test('astro build fails on a project file that still holds text, and the message names the project', () => {
  const { status, output } = JSON.parse(readFileSync(join(REPO_ROOT, FIXTURE_ROOT, 'project-text-left', 'result.json'), 'utf8'));
  assert.notEqual(status, 0, 'the build failed');
  assert.match(output, new RegExp(`"${TEXT_LEFT}" still holds text`));
});
