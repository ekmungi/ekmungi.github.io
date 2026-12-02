// Site tests for the layout on phones and tablets: what the built HTML and stylesheets can show without a browser. The widths
// themselves (no sideways scroll, text size, tap targets as drawn) are checked in a browser; these tests keep the rules in place.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { allHtmlFiles } from '../helpers.mjs';
import { builtCss, flatRules } from '../css-helpers.mjs';

// The narrowest screen the site is checked at, in CSS pixels.
const PHONE_WIDTH = 360;
// The smallest height a link or button gets on a phone or tablet, in CSS pixels.
const TAP_SIZE = 44;
// The width below which the pages are laid out for a phone or tablet.
const NARROW = /\(max-width:\s*860px\)/;

/**
 * The style rules of one build, from its stylesheet files and the styles the build inlines into each page, with Astro's scoping
 * attributes removed from the selectors and no spaces around ">".
 * @param {string} outDir - the build output folder ("dist" or "dist-test").
 * @returns {{ selector: string, body: string, context: string[] }[]} every rule with the media conditions around it.
 */
function rulesOf(outDir) {
  const inline = allHtmlFiles(outDir).flatMap((file) => [...readFileSync(file, 'utf8').matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((match) => match[1]));
  return flatRules([builtCss(outDir), ...inline].join('\n')).map((rule) => ({
    ...rule,
    selector: rule.selector.replace(/\[data-astro-cid-[^\]]*\]/g, '').replace(/\s*>\s*/g, '>'),
  }));
}

/**
 * Split a rule's body into its declarations.
 * @param {string} body - the text between a rule's braces.
 * @returns {{ property: string, value: string }[]} one entry per declaration.
 */
function declarations(body) {
  return body
    .split(';')
    .map((part) => part.split(':'))
    .filter((parts) => parts.length >= 2)
    .map(([property, ...value]) => ({ property: property.trim().toLowerCase(), value: value.join(':').trim() }));
}

/** True when a rule's selector list holds the given selector. */
const selects = (rule, selector) => rule.selector.split(',').map((part) => part.trim()).includes(selector);

/** A length such as "480px" or "30rem" as pixels, or null when the value is not one plain length. */
function pixels(value) {
  const match = value.replace(/\s*!important$/, '').match(/^(\d+(?:\.\d+)?)(px|rem)$/);
  return match ? Number(match[1]) * (match[2] === 'rem' ? 16 : 1) : null;
}

/**
 * The declarations that apply to a selector, from the rules whose media conditions pass the filter.
 * @param {ReturnType<typeof rulesOf>} rules - the rules of a build.
 * @param {string} selector - the selector to look for.
 * @param {(context: string[]) => boolean} where - which conditions count.
 * @returns {Map<string, string>} property to value, later rules winning.
 */
function declared(rules, selector, where) {
  const found = new Map();
  for (const rule of rules.filter((candidate) => selects(candidate, selector) && where(candidate.context))) {
    for (const { property, value } of declarations(rule.body)) found.set(property, value);
  }
  return found;
}

const narrow = (context) => context.some((condition) => NARROW.test(condition));
const base = (context) => context.length === 0;

test('every page of both builds tells a phone to lay it out at the width of its screen', () => {
  for (const outDir of ['dist', 'dist-test']) {
    for (const file of allHtmlFiles(outDir)) {
      const viewport = parse(readFileSync(file, 'utf8')).querySelector('meta[name="viewport"]');
      assert.ok(viewport, `${file} has a viewport tag`);
      assert.equal(viewport.getAttribute('content'), 'width=device-width, initial-scale=1', file);
    }
  }
});

test('no stylesheet fixes a width or a minimum width wider than a phone screen', () => {
  const tooWide = [];
  for (const rule of rulesOf('dist-test')) {
    // A rule that only applies to a wide window may be as wide as that window allows.
    if (rule.context.some((condition) => /\(min-width:/.test(condition))) continue;
    for (const { property, value } of declarations(rule.body)) {
      if (!['width', 'min-width', 'flex-basis'].includes(property)) continue;
      const size = pixels(value);
      if (size !== null && size > PHONE_WIDTH) tooWide.push(`${rule.selector} { ${property}: ${value} }`);
    }
  }
  assert.deepEqual(tooWide, []);
});

test('pictures and video never run wider than their column, and code and tables scroll inside their own box', () => {
  const rules = rulesOf('dist');
  for (const selector of ['img', 'video']) {
    assert.equal(declared(rules, selector, base).get('max-width'), '100%', `${selector} has max-width: 100%`);
  }
  for (const selector of ['pre', 'table']) {
    assert.equal(declared(rules, selector, base).get('overflow-x'), 'auto', `${selector} scrolls in its own box`);
  }
  assert.equal(declared(rules, 'table', base).get('display'), 'block', 'a table can only scroll in its own box as a block');
});

test('body text is 18 px and no screen width makes it smaller', () => {
  const rules = rulesOf('dist');
  assert.equal(declared(rules, 'body', base).get('font-size'), '18px');
  const shrunk = rules
    .filter((rule) => rule.context.length > 0 && (selects(rule, 'body') || selects(rule, 'html')))
    .filter((rule) => declarations(rule.body).some(({ property }) => property === 'font-size' || property === 'font'));
  assert.deepEqual(shrunk.map((rule) => rule.selector), []);
});

test('on a narrow screen the name, the footer link and the home page links are tall enough to tap', () => {
  const rules = rulesOf('dist');
  for (const selector of ['.brand', '.foot a', '.elsewhere a']) {
    const size = pixels(declared(rules, selector, narrow).get('min-height') ?? '');
    assert.ok(size !== null && size >= TAP_SIZE, `"${selector}" has min-height of ${TAP_SIZE} px or more below 860 px, got ${size}`);
  }
});

test('on a narrow screen each paper title link has room to be tapped without touching its neighbour', () => {
  const rules = rulesOf('dist');
  // A title is a link in running list text, so its height comes from vertical padding (about 19 px of text plus twice the padding),
  // and the list items are spaced so that one link's padded area ends before the next begins (27 px line plus the space below it).
  for (const list of ['.publications', '.papers']) {
    const padding = pixels(declared(rules, `${list} a`, narrow).get('padding-block') ?? '');
    assert.ok(padding !== null && 19 + 2 * padding >= TAP_SIZE, `"${list} a" is ${TAP_SIZE} px or more to tap below 860 px, got padding ${padding}`);
    const gap = pixels(declared(rules, `${list} li`, narrow).get('margin-bottom') ?? '');
    assert.ok(gap !== null && 27 + gap >= TAP_SIZE, `"${list} li" leaves room below each link, got ${gap}`);
  }
});

test('the tap sizes apply only below 860 px, so the wide layout keeps its look', () => {
  const rules = rulesOf('dist');
  for (const selector of ['.brand', '.foot a', '.elsewhere a']) {
    assert.equal(declared(rules, selector, base).get('min-height'), undefined, `"${selector}" has no min-height in a base rule`);
  }
});
