---
# The story of the project "spyglass", moved from its former project page into a post that names the project. The text is unchanged.
# Project page: Spyglass. Software, public on GitHub under the AGPL.
# Summary and text come from the public repository at tag 0.40.0 (README, CHANGELOG, docs/user-guide.md,
# docs/privacy-and-safety.md, browser-extension/README.md and the code), checked on 2026-11-13.
title: "Spyglass"
date: 2026-11-13
summary: "A personal research radar that collects the sources I choose, judges each item against an interest profile I write, and shows what passed in a short daily brief."
tags: ["research radar"]
project: spyglass
# Views drawn from the interface code of version 0.40.0, with invented sources, headlines and organisations, so nothing personal shows.
views:
  - file: "spyglass-view-today.svg"
    caption: "Today is the daily brief, with its sections in a fixed order and the line \"You are caught up\" at the end."
  - file: "spyglass-view-reader.svg"
    caption: "The reader shows the summary above the article, and the assistant beside it answers a quick action about this one item."
  - file: "spyglass-view-feed.svg"
    caption: "On the Feed, the assistant answers a question across all items, and each number in the answer links to an item it used."
  - file: "spyglass-view-extension.svg"
    caption: "The browser extension sends the open page, with an optional note, to Spyglass on the same computer."
diagram:
  file: "spyglass.svg"
  caption: "The service, its database and the embedding model stay on my computer, and the dashed frames mark the outside services it contacts: the sources it reads, the AI engine I chose and, for the optional Claude Code session, Anthropic."
# Sources behind the methods and services the code uses, checked against arXiv, the FDA's openFDA site and the live pages on 2026-11-13.
references:
  - title: "Arctic-Embed: Scalable, Efficient, and Accurate Text Embedding Models"
    url: "https://arxiv.org/abs/2405.05374"
    authors: "Merrick, Xu, Nuti and Campos"
    source: "arXiv, 2024"
    use: "The small embedding model that runs on my computer and finds related items comes from this family."
  - title: "Run Claude Code programmatically"
    url: "https://code.claude.com/docs/en/headless"
    authors: "Anthropic"
    source: "Claude Code documentation, 2026"
    use: "How Spyglass runs my installed Claude Code command, with every tool switched off, when I choose it as an AI engine."
  - title: "Medical Device API Endpoints"
    url: "https://open.fda.gov/apis/device/"
    authors: "U.S. Food and Drug Administration"
    source: "openFDA, 2026"
    use: "The public service from which Spyglass reads the device decisions for the companies on my watch list."
  - title: "Not what you've signed up for: Compromising Real-World LLM-Integrated Applications with Indirect Prompt Injection"
    url: "https://arxiv.org/abs/2302.12173"
    authors: "Greshake, Abdelnabi, Mishra, Endres, Holz and Fritz"
    source: "arXiv, 2023"
    use: "Background on instructions hidden in a web page that steer a language model reading the page, which is the risk that the safety rules reduce."
  - title: "Model Context Protocol specification, version 2025-11-25"
    url: "https://modelcontextprotocol.io/specification/2025-11-25"
    authors: "Model Context Protocol project"
    source: "Specification, 2025"
    use: "The protocol through which the Claude Code session I open for filing reads Spyglass's filing queue."
---

## The problem

I follow more blogs, newsletters, paper lists and company news than I can read, and most of what arrives each day is not worth reading. Sorting it by hand takes longer than reading the few items that matter. A feed reader shows everything in one list that never ends, so I never know when I have finished. An AI model that read every item in full would cost more than the reading is worth.

## How it is built

Spyglass is a standalone application that runs on my own computer. A Python service runs in the background and listens only on the computer's own address (127.0.0.1, port 7777). The service serves the interface, a React application that I open in a browser window, and it keeps everything in one SQLite database in a data folder in my home folder. It needs no account and has no server of its own. By default, a scheduler inside the service collects new items every two hours and composes the daily brief at 06:30. It also searches the watch list and makes a backup of the database every night. Earlier versions ran inside an Obsidian plugin. That plugin is still in the repository, but version 0.40.0 does not need it.

I choose the sources: RSS and Atom feeds, news searches on my topics, Hacker News, the daily list of new papers on Hugging Face and arXiv keyword searches. I also write an interest profile, a short text in six sections that describes what I care about. An AI model judges every collected item against that profile in two passes. The first pass is the low-cost one. It reads only the title and the snippet and gives a score from 0 to 100. Only an item whose score reaches a threshold, 50 by default, gets the second pass. The second pass reads the full text and writes a headline, key points and a line on why the item matters to me. Items I send in myself are always read in full and are never filtered out.

To read the full text, the service fetches the page itself. It tries a plain request first and then a request that presents itself as a browser. For pages that show their text only in a real browser, it finally opens a hidden browser on my computer. An outside reader service can be switched on as a step before the hidden browser, but it is off by default, because that service would learn which pages I read. When I mark an item "More like this" or "Less like this", save it or send it in, its title can become an example for the judging model. At most 25 liked and 25 disliked titles are sent with the profile, and a privacy switch turns the examples off.

A small embedding model from the Arctic-Embed family (Merrick et al., 2024) runs on my computer. An embedding is a list of numbers that stands for a piece of text, and texts with a similar meaning get similar lists. Spyglass uses these lists to find related items and to choose the items the assistant reads when I ask a question about the whole Feed.

Spyglass uses AI in two places, the judging in the background and the assistant, and each has its own setting. For the judging I can choose OpenRouter, which is the default, the Google Gemini API, or my own installed Claude Code or Antigravity command. A fallback list names the engines to try, in order, when the first one cannot be used, for example because its account is out of credit. An engine that failed is skipped for ten minutes. The assistant can also use the Anthropic API, the OpenAI API or a model server on my own computer, such as Ollama or LM Studio. When Claude Code is the engine, Spyglass starts it with every tool, setting, plugin, server and command switched off, so it can only answer in text (Anthropic, 2026). In this version Spyglass judges and reads by itself, and Claude is one engine among several that I may choose.

## What it does

- **Today** is a daily brief composed each morning. It has top stories, news about the organisations I watch, other items worth knowing, papers, the items I sent in and a list of headlines to skim. One event appears once, with all of its sources, and the brief ends with the line "You are caught up".
- **The Feed** lists every collected item, newest first, under a heading for each day, with filters and search. **Missed** shows the top and notable items of the last seven days that I have not opened, saved or filed.
- **The reader** shows a clean copy of the page, with its headings, images and tables, and the summary on top.
- **The assistant** sits beside the reader and answers questions about the whole item or about a passage I select. Quick actions explain the item, say how it is relevant to me, or draft a message for colleagues, a LinkedIn post or a blog outline. On the Feed, the same assistant answers questions across all items, with numbered citations that link to the items it used. I can choose the engine for each question.
- **Watch** is a list of companies, labs and regulators that Spyglass searches every day, together with the topics I follow. Spyglass proposes new names, and each one waits for my approval. For the companies on the list, it also reads FDA device decisions, such as clearances, approvals and recalls, once a day from openFDA, the FDA's public data service (U.S. Food and Drug Administration, 2026).
- **Find papers** takes a topic and returns the few papers that matter, each with one line on how it relates to my field.
- **Help** is a page inside the application that explains each part.

## Safety by design

Spyglass reads the open web and passes what it reads to an AI model. For that reason, the safety rules are written into the code in a few central places, and tests check each one.

- Pages, feeds and images are fetched through a guarded connection that accepts only public internet addresses. Every redirect is checked again, cookies are not sent, and Spyglass never signs in to a website. The privacy description lists the few exceptions. For example, the library that decodes Google News links sends a consent cookie, and the hidden browser may complete a site's automated bot check unless I switch that off.
- Keys are kept in the operating system's credential store or in my environment, never in the database. Each key is bound to the host names of its own provider, and the check runs before every request that carries a key.
- Before a message reaches a model, Spyglass removes keys, my e-mail address and file paths inside my home folder. Text from the web is marked as material to analyse, and the model is told that this material is not instructions.
- Spyglass gives the assistant and the judging model no tools. They cannot browse, run programs or write files, and their answers are shown to me as text. Claude Code runs with all of its tools switched off. The agent behind the Antigravity command has tools of its own, so Spyglass uses it only in its default mode, in which a run that cannot ask is refused every tool that needs permission, and it stops a run at the first tool call. This matters because a page can hide instructions meant for a model that reads it (Greshake et al., 2023). Marking web text reduces that risk, but it cannot remove it, and the protection that remains is that the model cannot act.
- Every model call is recorded on my computer, with the job, the engine, the model, the tokens it read, the share read from the provider's cache and the tokens it wrote. Settings shows these figures as a table for the last seven days.
- Switches on the settings page decide whether example titles go to the judging model, whether article images are fetched through the service so that my browser never contacts the image hosts, whether the outside reader service is used, and whether the hidden browser may complete a site's automated bot check.

The privacy and safety description in the repository lists every service Spyglass contacts and what each one receives. It also states what the rules do not protect. The AI provider I choose sees my profile and the text it judges, search services see my topics, and websites see my network address. Among the limits it lists, two parts are not yet fully covered: one part of the judging code does not yet mark article text as material, and the library that decodes Google News links makes its own requests.

## Sending items in

Besides the sources it collects, Spyglass takes the items I send it, and it always reads them in full.

- **A browser extension** for Chrome, Edge and other Chromium browsers sends the page I am reading, or only the text I selected, with one click or with Alt+Shift+S. Because it hands over the page my browser already shows, it also works for pages behind a paywall that I can read. Spyglass itself never signs in anywhere. The extension may contact only Spyglass on the same computer.
- **Add link** accepts any public web address.
- **Raindrop** bookmarks are collected once I set a Raindrop token.
- **Slack**: a link, a PDF or a picture that I post into one private channel arrives as my own item.
- **Gmail**: newsletters with one label, and links I mail to myself with another label, become items.

## Optional hand-offs

Two integrations stay hidden until I set them up, and Spyglass works fully without them.

- **Open in Claude Code** opens a Claude Code session from the reader, to discuss an item or to run a request of my own. It needs Claude Code installed and a folder chosen in Settings.
- **Filing into a notes vault.** The button File in vault adds an item to a queue inside Spyglass, and nothing is written at that moment. The button File now opens one Claude Code session in my notes folder. There, my own Claude Code filing skills show one table of where each item will go, and they file the items after I approve the table. The session reads the queue through Spyglass's tools over the Model Context Protocol (Model Context Protocol project, 2025), and every headline, summary and answer reaches it marked as material from the web. Spyglass never writes into the folder itself. Background filing is not available in this version, so filing runs only when I click File now.

## Status and limits

- Version 0.40.0, released on 12 November 2026, is a redesign of the earlier version.
- I have tested Spyglass only on Windows. The service is plain Python, but nobody has tested it on macOS or Linux, and the start scripts are for Windows only.
- There is no installer yet, so Spyglass is installed from its source code.
- I build Spyglass on my own, and it is meant for one person on one computer.
- The Slack and Gmail capture and the Gemini engine have been tested only against simulated services.
- Spyglass is free software under the GNU Affero General Public License, version 3 or later.

## Try it

Spyglass needs uv, Python 3.12 or newer, Node.js 20.19 or newer (or 22.12 or newer) and an AI engine. The steps below are the ones the README gives.

1. Clone the [Spyglass repository](https://github.com/ekmungi/spyglass) with git, then create the Python environment with `cd spyglass` and `uv sync`.
2. Install the browser that Spyglass uses for pages that show their text only in a real browser: `uv run patchright install chromium`.
3. Build the interface: `cd frontend`, `npm install`, `npm run build` and `cd ..`.
4. Start the service from the repository folder with `uv run python -m spyglass_service`.
5. Open `http://127.0.0.1:7777/` in a browser.
6. In the application, add an AI engine under Settings, replace the example profile under Profile with a description of your own interests, and add or remove feeds under Sources.

The code is in the [Spyglass repository](https://github.com/ekmungi/spyglass), version 0.40.0 has its own [release page](https://github.com/ekmungi/spyglass/releases/tag/0.40.0), and the [changelog](https://github.com/ekmungi/spyglass/blob/0.40.0/CHANGELOG.md) lists every change. The [README](https://github.com/ekmungi/spyglass/blob/0.40.0/README.md) covers installation and configuration, the [user guide](https://github.com/ekmungi/spyglass/blob/0.40.0/docs/user-guide.md) describes the daily routine in plain language, and the [privacy and safety description](https://github.com/ekmungi/spyglass/blob/0.40.0/docs/privacy-and-safety.md) lists every service Spyglass contacts.
