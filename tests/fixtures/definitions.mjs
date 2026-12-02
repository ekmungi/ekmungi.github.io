// The fixture builds the site tests use: each is a small, invented content folder built on its own, so a state of the site (nothing
// published yet, drafts shown, a broken file) can be checked whatever the real content is. Every title, tag and text here is invented.
import { markdown } from '../fixture-build.mjs';
import { FIXTURE_PHOTO } from './photo.mjs';
import { PLACEHOLDER_STORY, WRITTEN_STORY, profileWithStory } from './profile-text.mjs';

/**
 * Write an invented post.
 * @param {{ title: string, date: string, tags: string[], draft?: boolean, project?: string, extra?: string[], body?: string }} post - its
 *   fields: `project` names the project the post belongs to, and `extra` holds more front-matter lines (a notice, updates, a view).
 * @returns {string} the Markdown file.
 */
function post({ title, date, tags, draft = false, project, extra = [], body = 'Fixture text.' }) {
  const fields = [`title: ${JSON.stringify(title)}`, `date: ${date}`, 'summary: "Fixture summary."', `tags: ${JSON.stringify(tags)}`, `draft: ${draft}`];
  return markdown([...fields, ...(project ? [`project: ${project}`] : []), ...extra], body);
}

/**
 * Write an invented project. A project file is front matter only: its story is told in its posts.
 * @param {string[]} fields - its front-matter lines.
 * @param {string} [body] - its text; empty unless a fixture checks that text left in a project file stops the build.
 * @returns {string} the Markdown file.
 */
function project(fields, body = '') {
  return markdown(fields, body);
}

// The posts of the "drafts" fixture as the blog must list them: newest first, and the two posts of one day by title A to Z ignoring case.
export const DRAFT_POSTS = [
  { slug: 'fixture-newest', title: 'Fixture: newest post', datetime: '2026-03-03', shown: '3 March 2026', pills: [['Alpha', 'alpha'], ['Beta', 'beta']] },
  { slug: 'fixture-middle-a', title: 'Fixture: A middle post', datetime: '2026-02-02', shown: '2 February 2026', pills: [['alpha', 'alpha']] },
  { slug: 'fixture-middle-b', title: 'Fixture: b middle post', datetime: '2026-02-02', shown: '2 February 2026', pills: [['Alpha', 'alpha'], ['gamma', 'gamma']] },
  { slug: 'fixture-oldest', title: 'Fixture: oldest post', datetime: '2026-01-01', shown: '1 January 2026', pills: [['Brand New Tag', 'brand-new-tag'], ['Beta', 'beta']] },
];

// The tag frame of the "drafts" fixture: "All posts", then by count, then A to Z ignoring case; "Alpha" is the first spelling met.
export const DRAFT_FRAME = [
  ['All posts', '/blog/', 4],
  ['Alpha', '/blog/tags/alpha/', 3],
  ['Beta', '/blog/tags/beta/', 2],
  ['Brand New Tag', '/blog/tags/brand-new-tag/', 1],
  ['gamma', '/blog/tags/gamma/', 1],
];

// Which posts (by title) each tag page of the "drafts" fixture lists, newest first.
export const DRAFT_TAG_PAGES = {
  alpha: [DRAFT_POSTS[0].title, DRAFT_POSTS[1].title, DRAFT_POSTS[2].title],
  beta: [DRAFT_POSTS[0].title, DRAFT_POSTS[3].title],
  'brand-new-tag': [DRAFT_POSTS[3].title],
  gamma: [DRAFT_POSTS[2].title],
};

// The research experiment of the "drafts" fixture, which has a notebook and no post yet, so its list page shows the empty-list line.
export const DRAFT_EXPERIMENT = { slug: 'fixture-experiment', title: 'Fixture: an experiment' };

// The draft research project of the "drafts" fixture that one draft post names: with drafts shown, its list page shows that single post.
export const DRAFT_LINKED = { slug: 'fixture-linked-draft', title: 'Fixture: the linked experiment', post: DRAFT_POSTS[0] };

// The two software projects of the "drafts" fixture, A to Z ignoring case, with the status line each must show.
export const DRAFT_SOFTWARE = [
  { slug: 'fixture-tool-a', title: 'Fixture tool A', status: 'Code private' },
  { slug: 'fixture-tool-b', title: 'fixture tool b', status: 'Planned' },
];

// The one post of the "published-post" fixture, which is not a draft, and the tag it carries.
export const PUBLISHED_POST = { slug: 'fixture-published-post', title: 'Fixture: the published post', tag: 'Fixture Tag', tagSlug: 'fixture-tag' };

// The "post-linked" fixture, built like production: a published research project with two published posts and one draft post, and a draft
// project with one draft post, which the production build leaves out without failing. The newer published post holds a figure (a synthetic
// picture with a caption), a code block and equations; the older one keeps the parts of a converted project page: a notice and two updates.
export const POST_LINKED = {
  study: { slug: 'fixture-linked-study', title: 'Fixture: a study told in posts', status: 'Planned', colab: 'https://colab.research.google.com/' },
  post: { slug: 'fixture-linked-post', title: 'Fixture: the article about the study', datetime: '2026-05-05' },
  notes: { slug: 'fixture-linked-notes', title: 'Fixture: notes on the study', datetime: '2026-04-04' },
  unfinished: { slug: 'fixture-linked-unfinished', title: 'Fixture: an unfinished article about the study' },
  draftStudy: { slug: 'fixture-linked-draft-study', title: 'Fixture: a draft study' },
  draftPost: { slug: 'fixture-linked-draft-post', title: 'Fixture: a draft article' },
  notice: { title: 'Fixture: a warning', text: 'Fixture: read this first.' },
  // The updates of the older post as its Updates frame must show them, newest first; the file writes them oldest first.
  updates: [
    ['2026-02-07', '7 February 2026', 'Fixture: second update'],
    ['2026-01-05', '5 January 2026', 'Fixture: first update'],
  ],
  figure: { src: '/images/posts/fixture-linked-post-figure.jpg', alt: 'Fixture: a synthetic picture.', caption: 'Fixture: the caption under the picture.' },
  // A short Python block, written in the post as a fenced code block, so the highlighter's colours can be checked.
  code: 'print("fixture code block")',
  // Two equations in LaTeX, one inside a sentence and one on lines of its own, so the build's MathML can be checked.
  math: { inline: 'a^2 + b^2 = c^2', display: '\\ell = -\\log p' },
};

// The "project-link-broken" fixture: one published post names a project that does not exist and another names a draft project. The build
// must refuse both and name both posts and both projects.
export const BROKEN_LINKS = {
  missingPost: 'fixture-post-of-no-project',
  missingProject: 'fixture-no-such-project',
  draftPost: 'fixture-post-of-draft-project',
  draftProject: 'fixture-draft-only',
};

// The "project-text-left" fixture: a project file that still holds text, which no page shows. The build must refuse it and name the project.
export const TEXT_LEFT = 'fixture-project-with-text';

// The profile file of a fixture whose story is still a placeholder, and of one whose story is written. Both keep the real profile's header.
const PLACEHOLDER_PROFILE = { 'profile/profile.md': profileWithStory(PLACEHOLDER_STORY) };
const WRITTEN_PROFILE = { 'profile/profile.md': profileWithStory(WRITTEN_STORY) };

// The fixtures, by name: whether drafts are shown, whether the build must succeed, the invented content files and, where a fixture needs
// one, the files of its public folder. A fixture with no public files has no portrait photo.
export const FIXTURES = {
  // Nothing ready yet: no published post, no photo, a story that is a placeholder. One draft post, one draft research project and one
  // published software project, built like production.
  unpublished: {
    drafts: false,
    expect: 'pass',
    files: {
      ...PLACEHOLDER_PROFILE,
      'posts/fixture-draft-post.md': post({ title: 'Fixture: a draft post', date: '2026-01-01', tags: ['Fixture Tag'], draft: true }),
      'projects/fixture-software.md': project(['title: "Fixture software"', 'kind: software', 'summary: "Fixture summary."', 'status: "Planned"']),
      'projects/fixture-draft-research.md': project([
        'title: "Fixture: a draft experiment"',
        'kind: research',
        'summary: "Fixture summary."',
        'status: "Planned"',
        'colab: "https://colab.research.google.com/"',
        'draft: true',
      ]),
    },
  },
  // Drafts shown, as in dist-test: four posts with shared, merged and new tags, one research experiment with no post yet, one draft
  // research project that one draft post names (that post holds text still to be written), and two software projects. The story is a placeholder and there is no photo, so the unfinished
  // parts show here.
  drafts: {
    drafts: true,
    expect: 'pass',
    files: {
      ...PLACEHOLDER_PROFILE,
      'posts/fixture-newest.md': post({ title: DRAFT_POSTS[0].title, date: '2026-03-03', tags: ['Alpha', 'Beta'], draft: true, project: DRAFT_LINKED.slug,
        // The text still to be written sits in a post, as it does once a project page becomes a post, so the launch checks must find it there.
        body: '<p data-placeholder="fixture-research">Fixture text still to be written.</p>' }),
      'posts/fixture-middle-a.md': post({ title: DRAFT_POSTS[1].title, date: '2026-02-02', tags: ['alpha'] }),
      'posts/fixture-middle-b.md': post({ title: DRAFT_POSTS[2].title, date: '2026-02-02', tags: ['Alpha', 'gamma'], draft: true }),
      'posts/fixture-oldest.md': post({ title: DRAFT_POSTS[3].title, date: '2026-01-01', tags: ['Brand New Tag', 'Beta', 'beta'], body: 'First paragraph.\n\nSecond paragraph.' }),
      'projects/fixture-experiment.md': project(
        [
          `title: "${DRAFT_EXPERIMENT.title}"`,
          'kind: research',
          'summary: "Fixture summary."',
          'status: "Planned"',
          'colab: "https://colab.research.google.com/"',
          'draft: true',
        ],
      ),
      'projects/fixture-tool-b.md': project(['title: "fixture tool b"', 'kind: software', 'summary: "Fixture summary b."', 'status: "Planned"']),
      'projects/fixture-tool-a.md': project(['title: "Fixture tool A"', 'kind: software', 'summary: "Fixture summary a."', 'status: "In use"', 'private: true']),
      'projects/fixture-linked-draft.md': project([
        `title: "${DRAFT_LINKED.title}"`,
        'kind: research',
        'summary: "Fixture summary."',
        'status: "Planned"',
        'draft: true',
      ]),
    },
  },
  // Built like production: a published project with two published posts and one draft post, and a draft project with one draft post.
  'post-linked': {
    drafts: false,
    expect: 'pass',
    files: {
      ...PLACEHOLDER_PROFILE,
      [`posts/${POST_LINKED.post.slug}.md`]: post({
        title: POST_LINKED.post.title,
        date: POST_LINKED.post.datetime,
        tags: ['Fixture Tag'],
        project: POST_LINKED.study.slug,
        body: `First paragraph.\n\n<figure><img src="${POST_LINKED.figure.src}" alt="${POST_LINKED.figure.alt}"><figcaption>${POST_LINKED.figure.caption}</figcaption></figure>\n\n\`\`\`python\n${POST_LINKED.code}\n\`\`\`\n\nThe sides satisfy $${POST_LINKED.math.inline}$ in a sentence.\n\n$$\n${POST_LINKED.math.display}\n$$`,
      }),
      [`posts/${POST_LINKED.notes.slug}.md`]: post({
        title: POST_LINKED.notes.title,
        date: POST_LINKED.notes.datetime,
        tags: ['Fixture Tag'],
        project: POST_LINKED.study.slug,
        extra: [
          'notice:',
          `  title: "${POST_LINKED.notice.title}"`,
          `  text: "${POST_LINKED.notice.text}"`,
          'updates:',
          ...[...POST_LINKED.updates].reverse().flatMap(([date, , text]) => [`  - date: ${date}`, `    text: "${text}"`]),
        ],
      }),
      [`posts/${POST_LINKED.unfinished.slug}.md`]: post({ title: POST_LINKED.unfinished.title, date: '2026-06-06', tags: ['Fixture Tag'], draft: true, project: POST_LINKED.study.slug }),
      [`posts/${POST_LINKED.draftPost.slug}.md`]: post({ title: POST_LINKED.draftPost.title, date: '2026-05-06', tags: ['Fixture Tag'], draft: true, project: POST_LINKED.draftStudy.slug }),
      [`projects/${POST_LINKED.study.slug}.md`]: project([
        `title: "${POST_LINKED.study.title}"`,
        'kind: research',
        'summary: "Fixture summary."',
        `status: "${POST_LINKED.study.status}"`,
        `colab: "${POST_LINKED.study.colab}"`,
      ]),
      [`projects/${POST_LINKED.draftStudy.slug}.md`]: project([
        `title: "${POST_LINKED.draftStudy.title}"`,
        'kind: research',
        'summary: "Fixture summary."',
        'status: "Planned"',
        'draft: true',
      ]),
    },
    publicFiles: { [POST_LINKED.figure.src.replace(/^\//, '')]: FIXTURE_PHOTO },
  },
  // Two published posts whose projects cannot be opened: one names a project that does not exist, one names a draft project.
  'project-link-broken': {
    drafts: false,
    expect: 'fail',
    files: {
      [`posts/${BROKEN_LINKS.missingPost}.md`]: post({ title: 'Fixture: post A', date: '2026-01-01', tags: ['Fixture Tag'], project: BROKEN_LINKS.missingProject }),
      [`posts/${BROKEN_LINKS.draftPost}.md`]: post({ title: 'Fixture: post B', date: '2026-01-02', tags: ['Fixture Tag'], project: BROKEN_LINKS.draftProject }),
      [`projects/${BROKEN_LINKS.draftProject}.md`]: project(['title: "Fixture study"', 'kind: research', 'summary: "Fixture summary."', 'status: "Planned"', 'draft: true']),
    },
  },
  // A project file that still holds text below its front matter: the build must refuse it and name the project.
  'project-text-left': {
    drafts: false,
    expect: 'fail',
    files: {
      [`projects/${TEXT_LEFT}.md`]: project(['title: "Fixture tool"', 'kind: software', 'summary: "Fixture summary."', 'status: "Planned"'], 'Fixture: text from an old project page.'),
    },
  },
  // One published post, and nothing else ready (placeholder story, no photo), built like production: the blog appears with its post and tag.
  'published-post': {
    drafts: false,
    expect: 'pass',
    files: {
      ...PLACEHOLDER_PROFILE,
      'posts/fixture-published-post.md': post({ title: PUBLISHED_POST.title, date: '2026-04-04', tags: [PUBLISHED_POST.tag] }),
    },
  },
  // A portrait photo (synthetic, no metadata) and nothing else ready, built like production: the photo slot appears.
  'with-photo': {
    drafts: false,
    expect: 'pass',
    files: { ...PLACEHOLDER_PROFILE },
    publicFiles: { 'images/photo.jpg': FIXTURE_PHOTO },
  },
  // A written story and nothing else ready, built like production: the Story frame appears beside At a glance.
  'story-written': {
    drafts: false,
    expect: 'pass',
    files: { ...WRITTEN_PROFILE },
  },
  // A post whose title is only spaces: the build must refuse it and say why.
  'no-title': {
    drafts: false,
    expect: 'fail',
    files: {
      'posts/fixture-blank-title.md': post({ title: '   ', date: '2026-01-01', tags: ['Fixture Tag'] }),
    },
  },
  // A post that names a diagram file which does not exist: the build must refuse it and name the file.
  'missing-diagram': {
    drafts: false,
    expect: 'fail',
    files: {
      'posts/fixture-no-diagram.md': post({
        title: 'Fixture: a post with a diagram',
        date: '2026-01-01',
        tags: ['Fixture Tag'],
        extra: ['diagram:', '  file: "fixture-missing.svg"', '  caption: "Fixture caption."'],
      }),
    },
  },
  // A post that names a view file which does not exist: the build must refuse it and name the file.
  'missing-view': {
    drafts: false,
    expect: 'fail',
    files: {
      'posts/fixture-no-view.md': post({
        title: 'Fixture: a post with a view',
        date: '2026-01-01',
        tags: ['Fixture Tag'],
        extra: ['views:', '  - file: "fixture-missing-view.svg"', '    caption: "Fixture caption."'],
      }),
    },
  },
};
