// Display helpers for the projects pages: the status line, the A-to-Z order of projects, the order and date format of updates, where a
// project's tile leads, which posts belong to a project, and the check that every post names a project that exists.
import { sortByDateDesc } from './content.ts';

/** The project facts that decide the status line. */
interface StatusFacts {
  repo?: string;
  private?: boolean;
  status: string;
}

/**
 * The status line shown on a project tile and page.
 * It is worked out from the project's own facts, so a tile can never say "Public on GitHub" without a repo link
 * or show a link beside "Code private". The written `status` is used only when the project has neither.
 * @param project - the project's `repo`, `private` and `status` fields.
 * @returns "Public on GitHub" when there is a repo, "Code private" when the project is private, otherwise the written status.
 */
export function statusLabel(project: StatusFacts): string {
  if (project.repo) return 'Public on GitHub';
  if (project.private) return 'Code private';
  return project.status;
}

/**
 * Order projects A to Z by title, ignoring case.
 * @param projects - projects, or any objects with `data.title`; the list is not changed.
 * @returns a new, sorted array holding the same projects.
 */
export function sortByTitle<T extends { data: { title: string } }>(projects: T[]): T[] {
  return [...projects].sort((a, b) => a.data.title.localeCompare(b.data.title, 'en', { sensitivity: 'base' }));
}

/**
 * Order a project's updates newest first.
 * @param updates - updates with a `date`; the list is not changed.
 * @returns a new, sorted array holding the same updates.
 */
export function sortUpdatesDesc<T extends { date: Date }>(updates: T[]): T[] {
  return [...updates].sort((a, b) => b.date.getTime() - a.date.getTime());
}

/**
 * Write a date as "21 October 2026".
 * A date written as 2026-10-21 in a content file is read as midnight UTC, so the calendar day is taken in UTC as well.
 * Otherwise a visitor west of Greenwich would see the day before.
 * @param date - the date of an update.
 * @returns the day, the month name in English and the year.
 */
export function formatDay(date: Date): string {
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** The post facts the project helpers read. */
interface ProjectPostFacts {
  id: string;
  data: { project?: string; draft?: boolean };
}

/** The project facts the check of a post's project reads. */
interface ProjectFacts {
  id: string;
  data: { draft?: boolean };
}

/**
 * The address a project's tile leads to: the project's list of posts, for every project.
 * @param project - the project's file name (`id`).
 * @returns /projects/<id>/.
 */
export function projectHref(project: { id: string }): string {
  return `/projects/${project.id}/`;
}

/**
 * The address of the page that shows one drawing of a post (a view or its diagram) at its drawn width. The link under each drawing on a
 * post page leads there, because on a phone the drawing in the post is scaled down to the text column.
 * @param postId - the post's file name (`id`).
 * @param file - the drawing's file name in src/assets/diagrams, such as "smart-search.svg".
 * @returns /blog/<post>/<file name without .svg>/.
 */
export function drawingHref(postId: string, file: string): string {
  return `/blog/${postId}/${file.replace(/\.svg$/, '')}/`;
}

/**
 * The posts that belong to one project, newest first; posts of the same day are ordered by title A to Z, ignoring case.
 * @param projectId - the project's file name, which its posts give in their `project` field.
 * @param posts - posts, or any objects with `data.project`, `data.date` and `data.title`; the list is not changed.
 * @returns a new array holding only the posts that name the project.
 */
export function postsOfProject<T extends { data: { project?: string; title: string; date: Date } }>(projectId: string, posts: readonly T[]): T[] {
  return sortByDateDesc(posts.filter((post) => post.data.project === projectId));
}

/**
 * Find every post that names a project its link cannot lead to.
 * Every post is checked, drafts included, so a wrong name fails every build the same way. A project that does not exist is always a
 * problem. A draft project is a problem only for a published post: the production build leaves the draft project out, so the post's link
 * to its project would lead to a page that is not built. A draft post may name a draft project, because neither is in the production build.
 * @param posts - every post, drafts included; the list is not changed.
 * @param projects - every project, drafts included; the list is not changed.
 * @returns one plain-English message per problem, in the order of the posts; empty when every named project can be opened.
 */
export function projectLinkProblems(posts: readonly ProjectPostFacts[], projects: readonly ProjectFacts[]): string[] {
  const projectsById = new Map(projects.map((project) => [project.id, project]));
  return posts.flatMap((post) => {
    const name = post.data.project;
    if (name === undefined) return [];
    const project = projectsById.get(name);
    if (project === undefined) {
      return [`The post "${post.id}" names the project "${name}", which is not in src/content/projects. Write the file name of a project there, without .md.`];
    }
    if (project.data.draft && !post.data.draft) {
      return [
        `The post "${post.id}" is published, but the project it names, "${name}", is a draft, so its project link would lead to a page that is not built. Publish the project, or mark the post draft: true.`,
      ];
    }
    return [];
  });
}

/**
 * Find every project file that still holds text below its front matter. A project has no page of its own any more: its story is told in
 * its posts, so text left in a project file would never be shown. Stopping the build keeps such text from being lost without notice.
 * @param projects - every project, drafts included, with the Markdown body as getCollection gives it; the list is not changed.
 * @returns one plain-English message per project that holds text; empty when every project file is front matter only.
 */
export function projectTextProblems(projects: readonly { id: string; body?: string }[]): string[] {
  return projects
    .filter((project) => (project.body ?? '').trim() !== '')
    .map((project) => `The project "${project.id}" still holds text, which no page shows. Move it into a post in src/content/posts that names the project.`);
}
