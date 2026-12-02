// Unit tests for the equation plugin: an equation becomes MathML that keeps its LaTeX, a display equation is set as a block, and an
// equation KaTeX cannot read stops the build with a message that names it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mathPlugin, renderMath } from '../../src/lib/math.ts';

test('an equation inside a sentence becomes inline MathML that keeps its LaTeX', () => {
  const html = renderMath('a^2 + b^2 = c^2', false);
  assert.match(html, /<math[^>]*>/);
  assert.doesNotMatch(html, /display="block"/);
  assert.match(html, /<annotation encoding="application\/x-tex">a\^2 \+ b\^2 = c\^2<\/annotation>/);
});

test('an equation on lines of its own becomes block MathML', () => {
  assert.match(renderMath('\\ell = -\\log p', true), /<math[^>]*display="block"/);
});

test('MathML output carries none of KaTeX\'s HTML layout, so no stylesheet is needed', () => {
  assert.doesNotMatch(renderMath('\\frac{1}{2}', true), /katex-html/);
});

test('an equation KaTeX cannot read throws an error that names the equation, the file and the reason', () => {
  assert.throws(() => renderMath('\\fracc{1}{2}', false, '/posts/broken.md'), /KaTeX could not read the equation "\\fracc\{1\}\{2\}" in \/posts\/broken\.md: .*Undefined control sequence/);
});

test('the plugin turns a display math node and an inline math node into HTML nodes holding their MathML', () => {
  const context = { fileURL: new URL('file:///site/posts/example.md') };
  const block = mathPlugin.math({ type: 'math', value: 'x' }, context);
  const inline = mathPlugin.inlineMath({ type: 'inlineMath', value: 'y' }, context);
  assert.equal(block.type, 'html');
  assert.match(block.value, /display="block"/);
  assert.equal(inline.type, 'html');
  assert.match(inline.value, /<annotation encoding="application\/x-tex">y<\/annotation>/);
});

test('the plugin names the file of a broken equation', () => {
  const context = { fileURL: new URL('file:///site/posts/my%20post.md') };
  assert.throws(() => mathPlugin.inlineMath({ type: 'inlineMath', value: '\\nosuch' }, context), /in \/site\/posts\/my post\.md:/);
});
