// The SVG drawings in src/assets/diagrams, read as text so a page can place each one as drawn and its labels use the site's font. Only
// Astro pages and components import this file, because import.meta.glob works only inside a build; plain Node tests cannot load it.

// Every drawing, keyed by its path from this file. Read as text only: no drawing is copied into the build as a file of its own, so a
// drawing that only a draft post names leaves nothing behind in the production build.
const DIAGRAMS = import.meta.glob<string>('../assets/diagrams/*.svg', { query: '?raw', import: 'default', eager: true });

/**
 * Read one drawing from src/assets/diagrams. A file the post names but the folder does not hold stops the build, rather than leaving an
 * empty frame on the page.
 * @param file - the file name the post gives, such as "smart-search.svg".
 * @param postId - the post that names it, for the message.
 * @param what - what the file is, for the message ("diagram", "view").
 * @returns the SVG markup.
 */
export function diagramSvg(file: string, postId: string, what: string): string {
  const svg = DIAGRAMS[`../assets/diagrams/${file}`];
  if (svg === undefined) {
    throw new Error(`The post "${postId}" names the ${what} "${file}", which is not in src/assets/diagrams.`);
  }
  return svg;
}
