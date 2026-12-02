// Astro configuration for ekmungi.github.io: static output, a fixed site address, file-style URLs and a CSS target old enough for Safari 15.
import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import { publicDir as chosenPublicDir } from './src/lib/content-dir.ts';
import { mathPlugin } from './src/lib/math.ts';

// The browsers the built CSS must work in. Safari before 16.4 ignores media queries written in the range syntax ("width<=860px"),
// which the CSS minifier writes when every target supports it, so naming Safari 15 keeps breakpoints as "max-width".
const CSS_TARGETS = ['chrome100', 'edge100', 'firefox100', 'safari15'];

export default defineConfig({
  // Public address of the site; used for absolute links and the sitemap.
  site: 'https://ekmungi.github.io',
  // public/ in every real build; a site test may publish the files of a fixture folder instead (see src/lib/content-dir.ts).
  publicDir: chosenPublicDir(),
  build: {
    // 'preserve' keeps each page at the path of its source file, so /privacy.html stays a single
    // file while every folder index.astro still becomes <folder>/index.html.
    format: 'preserve',
  },
  markdown: {
    // Code blocks in posts are coloured at build time by the built-in highlighter. A light theme matches the light pages;
    // the default dark theme would put a black box in the middle of the text.
    shikiConfig: { theme: 'github-light' },
    // Equations are written in LaTeX, $...$ in a sentence and $$...$$ on lines of their own. Astro's Markdown processor reads them when
    // its math feature is on, and the plugin in src/lib/math.ts sets each one as MathML, which browsers display natively: the page needs
    // no script, no KaTeX stylesheet and no extra font. An equation KaTeX cannot read stops the build.
    processor: satteri({ features: { math: true }, mdastPlugins: [mathPlugin] }),
  },
  vite: {
    build: {
      cssTarget: CSS_TARGETS,
    },
  },
});
