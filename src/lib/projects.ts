// Display helpers for the projects pages: the status line, the A-to-Z order of projects, the order and date format of updates, and where a
// project's tile leads, which is the post the project names when it names one.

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

/** The project facts that decide where its tile leads and whether it has a page of its own. */
interface PostLinkFacts {
  id: string;
  data: { post?: string; draft?: boolean };
}

/** The post facts the check of a project's post reads. */
interface PostFacts {
  id: string;
  data: { draft?: boolean };
}

/**
 * Tell whether a project has a page of its own at /projects/<id>/. A project that names a post has none: its story is the post.
 * @param project - a project, or any object with an optional `data.post`.
 * @returns false when the project names a post, otherwise true.
 */
export function hasOwnPage(project: { data: { post?: string } }): boolean {
  return project.data.post === undefined;
}

/**
 * The address a project's tile leads to.
 * @param project - the project's file name (`id`) and its optional `post`.
 * @returns /blog/<post>/ when the project names a post, otherwise /projects/<id>/.
 */
export function projectHref(project: { id: string; data: { post?: string } }): string {
  const { post } = project.data;
  return post === undefined ? `/projects/${project.id}/` : `/blog/${post}/`;
}

/**
 * Find every project whose tile would lead to a post that cannot be opened.
 * Every project is checked, drafts included, so a wrong name fails every build the same way. A post that does not exist is always
 * a problem. A draft post is a problem only for a published project: the production build leaves the draft post out, so the published
 * tile would lead to a page that is not built. A draft project may name a draft post, because neither is in the production build.
 * @param projects - every project, drafts included; the list is not changed.
 * @param posts - every post, drafts included; the list is not changed.
 * @returns one plain-English message per problem, in the order of the projects; empty when every named post can be opened.
 */
export function postLinkProblems(projects: readonly PostLinkFacts[], posts: readonly PostFacts[]): string[] {
  const postsById = new Map(posts.map((post) => [post.id, post]));
  return projects.flatMap((project) => {
    const name = project.data.post;
    if (name === undefined) return [];
    const post = postsById.get(name);
    if (post === undefined) {
      return [`The project "${project.id}" names the post "${name}", which is not in src/content/posts. Write the file name of a post there, without .md.`];
    }
    if (post.data.draft && !project.data.draft) {
      return [
        `The project "${project.id}" is published, but the post it names, "${name}", is a draft, so its tile would lead to a page that is not built. Publish the post, or mark the project draft: true.`,
      ];
    }
    return [];
  });
}
