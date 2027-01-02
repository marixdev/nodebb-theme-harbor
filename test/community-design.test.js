'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const sass = require('sass');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('forum category page begins with a real heading, no promotional hero, landing keeps its hero', () => {
  assert.doesNotMatch(read('templates/categories.tpl'), /mpanel\/hero|mp-hero-title/);
  assert.match(read('templates/categories.tpl'), /<h1 class="mp-section-title">/);
  assert.match(read('templates/mpn-landing.tpl'), /id="mpn-landing-title"/);
  assert.match(read('templates/partials/header/brand.tpl'), /landing\/logo.svg/);
});
test('community and landing share both global palettes, font and color variables', () => {
  const css = sass.compileString(read('scss/mpanel.scss') + '\n' + read('scss/landing.scss')).css;
  assert.match(css, /:root\s*\{[^}]*--lp-bg: #fbfbfd/s);
  assert.match(css, /:root\[data-bs-theme=dark\]\s*\{[^}]*--lp-bg: #0e1017/s);
  assert.match(css, /--bs-body-font-family: var\(--sl-font-system\)/);
  assert.match(css, /--bs-btn-bg: var\(--lp-btn\)/);
  assert.match(css, /--bs-dropdown-bg: var\(--lp-surface\)/);
});
