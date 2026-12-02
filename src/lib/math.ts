// Equations in posts: a plugin for Astro's Markdown processor (Sätteri) that sets each $...$ and $$...$$ as MathML at build time with
// KaTeX, so a page needs no script, stylesheet or font to show it. An equation KaTeX cannot read stops the build, and the message names
// the equation and its file.
import katex from 'katex';
import type { MdastPluginDefinition } from 'satteri';

/** What the error message says when the processor does not tell the plugin which file it is reading. */
const UNKNOWN_FILE = 'a Markdown file';

/**
 * Set one equation as MathML.
 * @param tex - the equation in LaTeX, without its dollar signs.
 * @param display - true for an equation on lines of its own, false for one inside a sentence.
 * @param where - the file the equation is in, for the error message.
 * @returns the MathML markup, wrapped in KaTeX's span.
 * @throws an Error naming the equation and the file when KaTeX cannot read the equation.
 */
export function renderMath(tex: string, display: boolean, where: string = UNKNOWN_FILE): string {
  try {
    return katex.renderToString(tex, { output: 'mathml', displayMode: display, throwOnError: true });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`KaTeX could not read the equation "${tex}" in ${where}: ${reason}`);
  }
}

/**
 * The file a document came from, for error messages.
 * @param url - the document's file URL, when the processor gives one.
 * @returns the file's path, or a general phrase when there is none.
 */
const fileOf = (url: URL | undefined): string => (url ? decodeURIComponent(url.pathname) : UNKNOWN_FILE);

/**
 * The plugin, for Sätteri's `mdastPlugins`. Each math node becomes an HTML node holding its MathML, so the rest of the pipeline passes it
 * through unchanged. It needs Sätteri's `math` feature, which turns the dollar signs into math nodes.
 */
export const mathPlugin: MdastPluginDefinition = {
  name: 'katex-mathml',
  math: (node, context) => ({ type: 'html', value: renderMath(node.value, true, fileOf(context.fileURL)) }),
  inlineMath: (node, context) => ({ type: 'html', value: renderMath(node.value, false, fileOf(context.fileURL)) }),
};
