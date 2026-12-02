# Changelog

All notable changes to this project are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [0.5.0] - 2026-12-03

### Added

- Each project's page at `/projects/<name>/` lists its blog posts, newest first, under a header with the project's name, summary, status and links. A post names its project under `project:`, and the Blog page, the tag pages and the post page show the project's name, linked to that page. The build fails when a post names a project that does not exist, or a draft project while the post is published.
- A post about a project can show a warning box, dated updates, views of the interface, a "How it works" diagram and references, as the project pages did.
- Two posts: "Spyglass 0.83: redesigned around what I follow", on the current public release of Spyglass, and "The evolution of the Folio viewer", on the viewer in which I read and comment on the documents Claude Code writes for me.
- A picture with a caption in a post, written as a `<figure>` with a `<figcaption>`, fills the width of the text with rounded corners, and its caption is set smaller and grey below it.
- Code in a post, written as a fenced block, is coloured at build time with a light theme that matches the page, in place of the default dark theme.
- An equation in a post or a project page, written in LaTeX between `$` signs in a sentence or between `$$` lines on its own, is set at build time as MathML by KaTeX, so the page needs no script, stylesheet or font for it. An equation KaTeX cannot read stops the build with a message that names the equation and its file.
- Tests for the layout on phones and tablets.

### Changed

- The ten project pages are now blog posts, with their text unchanged. A project file holds only the fields of its header and its tile, and the build fails with a message to move any text, notice, updates, views, diagram or references into a post.
- Diagrams and interface views scale to the width of the text. On a screen narrower than 860 pixels a link under each opens it at full size on a page of its own.
- On phones and tablets the name, the footer link, the home page links and the paper titles are at least 44 pixels high to tap, and the tag pills, the tag frame and the main links have larger tap areas.
- The Spyglass summary describes version 0.83.0.
- The public allow-list `SITE.publicRepos` includes `face-detection-classification`, which is public on GitHub, so the site may link to it.

### Fixed

- Pictures, video, code blocks and tables no longer widen a page on a narrow screen.

## [0.4.11] - 2026-11-13

### Changed

- The Spyglass page describes version 0.40.0, which is public on GitHub. Spyglass is now a standalone research radar that runs on my computer and is used in a browser window: I choose the sources and write an interest profile, an AI model judges each item against the profile in two passes, and a short daily brief, a Feed, a reader with an assistant, Watch and Find papers show the result. The page has new sections on safety by design, on sending items in (including the browser extension) and on the optional hand-offs to Claude Code, a status section that names the limits, and the install steps from the Spyglass README. The status reads "Public on GitHub", and the page links to the repository, the release, the changelog, the README, the user guide and the privacy and safety description.
- The Spyglass diagram is redrawn: the sources, the local service with two-pass judging, the brief, the reader and the assistant, the AI engine of my choice and the optional Claude Code session, with a dashed boundary for everything that leaves my computer.
- The references now match what the page describes. The nearest-neighbour vote, the hosted reader service and their references are removed, because version 0.40.0 no longer uses the vote and keeps the reader service switched off by default. References for the openFDA device service and for hidden instructions in web pages are added.

### Added

- Four views of the Spyglass interface, drawn with invented data: the daily brief, the reader with the assistant, the assistant on the Feed with numbered citations, and the browser extension.
- `spyglass` on the list of public repositories the site may link to.

## [0.4.10] - 2026-11-05

### Changed

- The YouTube Transcribe page has plain wording: caption fragments, a thesis-first opening, chains of clauses joined by "so" and a citation joined by a semicolon are replaced by plain statements in complete sentences. Every fact, number, citation and reference is unchanged.

## [0.4.9] - 2026-11-04

### Changed

- The AI Meeting Notes page has plain wording: contrasts built on "rather than", long chained sentences and sentences that only announce the next one are replaced by plain statements in complete sentences. Every fact, number, citation and reference is unchanged.

## [0.4.8] - 2026-11-03

### Changed

- The Smart Memory page has plain wording: a slogan-like summary, a setup sentence before the open question, run-on captions and chains of clauses joined by "so" are replaced by plain statements in complete sentences. Every fact, number, citation and reference is unchanged.

## [0.4.7] - 2026-11-02

### Changed

- The Spyglass page has plain wording: thesis-first openings, idioms such as "the fetch ladder" and "learns my taste", and chains of clauses joined by "so" are replaced by plain statements. Every fact, number, citation and reference is unchanged.

## [0.4.6] - 2026-11-01

### Changed

- The Jeeves page presents Jeeves as a strategic initiative: one Claude Code plugin whose skills serve four ventures, AI product strategy for medical devices, research and learning, writing and publishing, and building my own tools. It describes version 3.1.0 and has the problem, a section on why it is a strategic initiative, a "How it is built" section on skills and the router, the shared protocols and checks, and the vault, then what it does in each venture. It shows three views drawn from the plugin's code with an invented project: the review viewer's overview page, a document with a comment that Claude answered, and the start of work on a project in Claude Code. A layer diagram shows the four ventures over the shared protocols, vault skills and vault, and seven references cover the Claude Code documentation on plugins and skills, STORM, Karpathy's training recipe and LLM-wiki note, the PARA method and MarkItDown. The code stays private, so the page has no repository link. Three independent reviews against the code corrected six overstated claims, the drift of a rewrite that removed AI tells, and details of the drawings: the count of waiting comments, the memo icon, the reading view's top bar and the status of Claude's reply.

## [0.4.5] - 2026-10-30

### Added

- A Jeeves View page. Jeeves View is an Obsidian plugin that opens notes as pages you edit like documents, with comments that Claude can read and answer. The page describes version 0.1.8 and says it is an early version. It has the problem, a "How it is built" section on the safe round trip from Markdown to page and back, comments that stay attached as the text changes, and the local MCP server Claude uses, then what it does. It shows four views drawn from the plugin's code and its demo page with an invented note: a note as a page, the comments column, a table being edited and the settings for Claude's connection. It also has a diagram and four references: the W3C Web Annotation Data Model, the MCP transport specification, sql.js and Obsidian's documentation on views. The code stays private, so the page has no repository link. An independent review against the code corrected an overstated claim about merging edits, the place of the comment database, the order of the header icons and several smaller wordings first.

## [0.4.4] - 2026-10-30

### Changed

- The Smart Memory page presents it as a learning project and a work in progress: the first version works, most of a redesign is built, and its use case is still open next to commercial memory services and the LLM-wiki approach. It has the problem, a "How it is built" section, what it does, a diagram of how sessions become cards and distilled memories, and six references: Generative Agents, MemGPT, Zep, Mem0, Karpathy's LLM-wiki note and Supermemory. The code stays private, so the page has no repository link. An independent review against the code corrected three false statements first: memories are grouped by project, links to vault notes are not built yet, and every search query also goes to the hosted embedding model.
- The privacy test for private projects now refuses links to my own GitHub account rather than every GitHub link, so other people's public work on GitHub can be cited. A private project's page still links out only from its References frame and does not mention GitHub.

## [0.4.3] - 2026-10-30

### Changed

- The Notion Obsidian Theme page is a design and features overview. It credits Obsidianotion by Diego Eis, the theme it is forked from, and explains the palette, the type and the bundled fonts. It shows seven drawings made from the theme's CSS with an invented note: a note in light and in dark mode, the two palettes with their values, the type scale and fonts, and the two halves of the Style Settings panel. A theme has no data flow to diagram, so the palettes and the type scale take the diagram's place. It has four references: Obsidianotion, Style Settings, the SIL Open Font License and Obsidian's CSS variables. An independent review against the theme's CSS corrected the colours and sizes first, so the page and the drawings show only what the theme applies; the page background, for one, stays Obsidian's own.

## [0.4.2] - 2026-10-30

### Changed

- The Spyglass page says at the top that Spyglass is under heavy development and names the version it describes (0.32.0). It has a new text: the problem, a "How it is built" section, and what it does. A redesign is under way, so the page names where it is heading and leaves out views of the dashboard, which the redesign changes most. It has a diagram of what stays on the computer and what goes to hosted models, and five references: the Arctic-Embed paper, Cover and Hart on nearest-neighbour classification, Jina AI's Reader, the MCP specification and the Claude Code documentation on programmatic runs. The code stays private, so the page has no repository link. An independent review against the released code corrected three false statements and a protocol version before publishing.
- The privacy test for private projects now lets a page link outside the site from its References frame only, and still refuses any link to GitHub or mention of it. Before, a private project's page could not cite any source.

## [0.4.1] - 2026-10-30

### Changed

- The YouTube Transcribe page has a new text: the problem, a "How it is built" section, and what it does. It also has four views of the plugin drawn from its code with an invented example video, a diagram of how a link becomes a note, and four references: yt-dlp, YouTube's help page on automatic captions, a Google paper on the speech recognition behind them, and the Claude Code documentation on skills. The page says plainly that transcripts come from YouTube's own captions, so a video without captions cannot be transcribed. An independent review against the code (plugin 0.5.0, engine 0.14.0) corrected nine claims before publishing.
- The settings views on the AI Meeting Notes and YouTube Transcribe pages show Obsidian's settings as a dialog with a close button only, as Obsidian draws them.

## [0.4.0] - 2026-10-30

### Added

- A project page can show views of the project's interface in a "What it looks like" frame, between the text and the "How it works" diagram. The project lists SVG files from `src/assets/diagrams/` under `views:`, each with a caption, and the page shows them two to a row on a wide screen. A view the folder does not hold stops the build.
- A project page can open with a warning box above everything else, set under `notice:` with a `title` and a `text`. The box uses three new colour tokens (`--warn-bg`, `--warn-rule`, `--warn-ink`), kept for warnings alone, and its text meets the same 4.5 to 1 contrast as the rest of the site.
- The AI Meeting Notes page opens with a warning box: record only with the consent of everyone in the meeting, and no liability is accepted for recordings made without it.
- The AI Meeting Notes page has a new text: the problem, a "How it is built" section, and what it does. It also has four views of the plugin drawn from its code with invented names, a diagram that shows where audio leaves the computer, and five references to AssemblyAI's documentation and articles and to the W3C Web Audio API. The old summary said the plugin writes an AI summary, which it does not, so the summary is corrected.

### Changed

- The Obsidian Database project page is removed.

### Fixed

- Every build, the dev server and the fixture builds now clear Astro's content cache (`--force`), so a change to a content schema reaches every entry. Before this, entries from unchanged files kept their old shape, and the local build failed the same way the first 0.3.0 deploy did.

## [0.3.1] - 2026-10-30

### Changed

- The Smart Search page explains its built-in MCP server: how Claude Code reaches the same index as the desktop app, which tools the server offers, and that Smart Search replaced the earlier Smart Search MCP. The MCP specification is added to its references.
- The separate Smart Search MCP project page is removed. That tool was retired when Smart Search replaced it in March 2026.

## [0.3.0] - 2026-10-30

### Added

- A project page can show a "How it works" diagram in a full-width frame below its text. The project names an SVG from `src/assets/diagrams/` with `diagram:` (a `file` and a `caption`), and the SVG is placed in the page as drawn, so its labels use the site's font. On a phone the diagram scrolls sideways inside its frame, and the page itself does not. A diagram the folder does not hold stops the build.
- A project page can end with a References frame, listing the papers the project builds on. Each one has a linked title, its authors and source, and a line on what the project takes from it. The project lists them under `references:`, and every reference needs a web address.
- The Smart Search page has a new text: the problem it solves, a "How it is built" section that explains how the six papers behind its methods shaped each step, what it does, a diagram of how it indexes files and answers a search, and the references. The text was checked against the code of version 0.15.1 by an independent review, and the references were checked against Crossref and arXiv.

### Changed

- Lists in a project's text keep the same line length as its paragraphs.
- Frame titles carry the class `frame-title`, so a heading inside the frame text is not mistaken for the frame's title.

### Fixed

- The publishing build no longer restores Astro's content cache from an earlier run. The cache kept project entries from before the `references` field existed, so the first push of this version failed to build while the tests passed.

## [0.2.1] - 2026-10-23

### Fixed

- The publishing build installed nothing, because `package-lock.json` lacked two entries (`@emnapi/core`, `@emnapi/runtime`) that newer npm versions require. The lockfile now has them, and a unit test checks that the lockfile resolves every dependency it declares.

## [0.2.0] - 2026-10-23

The site can go live before the portrait photo, the profile story and the first blog post exist.

### Changed

- Unfinished sections stay hidden in published pages. Without `public/images/photo.jpg` the landing page shows its text only. While the profile story is still a placeholder, the profile page leaves out the Story frame and At a glance uses the full row. Until the first post is published, the top menu, the landing page and the 404 page do not link to the blog. Each part appears on its own as soon as its content exists. The dev server and the test build still show the unfinished parts, marked with `data-placeholder`.
- The launch gate checks that nothing unfinished is visible: no `data-placeholder` marks, no draft or example titles, no link to a page that is not built, no link to the blog while no post is published, and no image with metadata. It no longer asks for a portrait photo, a published post or a written story.

## [0.1.0] - 2026-10-21

Astro rebuild. The old Jekyll site is replaced by a new Astro 7 site.

### Added

- A landing page with the portrait slot, short introduction and links to the sections.
- A profile page with an at-a-glance block, experience, publications, patents, mentoring and education, and one page for each research theme.
- A projects section with a list and one page for each project, covering research experiments and software, with a link to the repository only where the repository is public.
- A blog with a post list, one page for each post and one page for each tag. Tag pages are ordinary pages, so filtering works without JavaScript.
- The privacy policy at `/privacy.html`, with the text kept word for word.
- A top bar with one-line hints, a footer, the colour and type rules, and fonts served from the site's own files. Links inside running text are underlined, and the current top-bar link is marked by weight and an underline as well as colour. The stylesheet keeps its breakpoints in the `max-width` form, so the layout also works in Safari before 16.4.
- A meta description and the basic Open Graph tags (title, description, address and type) on every page, and a 404 page in the site's look.
- Paper titles in another language than English carry that language, so screen readers pronounce them correctly.
- Content files checked at build time: dates must be written `YYYY-MM-DD`, post and project titles and summaries must not be blank, and links to repositories outside the public list are refused.
- Privacy checks: the build is checked against private lists kept outside the repository. The check covers built pages, repository files and file names, and it also finds entries written with HTML entities or invisible characters.
- A launch gate, `npm run check:launch`, which fails while the production build still has placeholders, draft titles, no published post or no portrait photo, or while any image in the build or its sources carries metadata (Exif, XMP or IPTC in a JPEG, text or Exif chunks in a PNG, EXIF or XMP chunks in a WebP). `npm test` and `npm run test:ci` run the same image check.
- `npm run test:ci`, which runs the builds and every test that needs no private file.
- A GitHub Actions workflow that runs `npm run test:ci` and the launch gate and then publishes the site to GitHub Pages on a push to `master`. Only one publishing run happens at a time, the checkout keeps no access token, every action is pinned to a full commit SHA, Dependabot proposes updates weekly, and each job has only the permissions it needs.
- A README with instructions for adding posts and projects, previewing the site and running the checks.

### Removed

- The Jekyll site files and their build output.
