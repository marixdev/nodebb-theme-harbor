'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const benchpress = require('benchpressjs');
const sass = require('sass');
const { landingData, locales, accountNavigation } = require('../landing');
const assetList = new Set(require('../landing/assets.json'));
const template = fs.readFileSync(path.join(__dirname, '../templates/mpn-landing.tpl'), 'utf8');
benchpress.registerHelper('tx', key => key);

test('all 14 original landing pages render through NodeBB Benchpress with local links and twelve tabs', async () => {
	assert.equal(locales.length, 14);
	assert.equal(assetList.size, 168);
	for (const locale of locales) {
		const landing = landingData(locale, '/forum', 'v1.5.0', 1234);
		assert.ok(assetList.has(landing.monitor));
		assert.equal(landing.docsUrl, '/forum/docs/' + locale + '/intro');
		assert.equal(landing.forumUrl, '/forum/categories');
		const html = await benchpress.compileRender(template, { landing, config: { relative_path: '/forum' }, loggedIn: false });
		assert.equal((html.match(/role="tab"/g) || []).length, 12, locale);
		assert.equal((html.match(/role="tabpanel"/g) || []).length, 12, locale);
		assert.equal((html.match(/class="lp-feature"/g) || []).length, 17, locale);
		assert.match(html, /v1\.5\.0/);
		assert.match(html, /256 (?:MiB|Mio|МиБ)/);
		assert.match(html, /class="lp-btn lp-btn-primary"/);
		assert.match(html, /href="\/forum\/docs\//);
		assert.doesNotMatch(html, /__MPN_BASE__|<Tabs>|<TabItem|https:\/\/forum\.mpanel\.biz/);
		for (const match of html.matchAll(/(?:src|data-mpn-src)="\/forum\/docs-assets\/([^"]+)"/g)) {
			assert.ok(assetList.has(match[1]), match[1]);
		}
	}
});
test('all users can find support and signed-in users can find profile and CD keys in all supported languages', async () => {
	const header = fs.readFileSync(path.join(__dirname, '../templates/partials/header/brand.tpl'), 'utf8');
	const langCodes = { en: 'en-GB', zh: 'zh-CN', 'pt-br': 'pt-BR' };
	for (const locale of locales) {
		const dictionary = require('../languages/' + (langCodes[locale] || locale) + '/mpanel.json');
		benchpress.registerHelper('tx', key => key.startsWith('mpanel:') ? dictionary[key.slice(7)] || key : key);
		const landing = landingData(locale, '/forum');
		const data = { landing, config: { relative_path: '/forum', theme: {} }, relative_path: '/forum' };
		const html = await benchpress.compileRender(template, { ...data, loggedIn: true });
		const account = accountNavigation(locale, '/forum');
		const topbar = await benchpress.compileRender(header, { ...data, mpnAccount: { ...account, signedIn: true } });
		assert.ok(html.includes('href="/forum/my-servers">' + dictionary['my-servers'] + '</a>'), locale);
		assert.ok(html.includes('href="/forum/me">' + dictionary.profile + '</a>'), locale);
		assert.ok(topbar.includes('href="/forum/my-servers">' + dictionary['my-servers'] + '</a>'), locale);
		const supportLink = 'href="/forum/support">' + dictionary['support-center'] + '</a>';
		assert.ok(html.includes(supportLink), locale);
		assert.ok(topbar.includes(supportLink), locale);
		assert.ok((await benchpress.compileRender(template, { ...data, loggedIn: false })).includes(supportLink), locale);
		assert.ok((await benchpress.compileRender(header, { ...data, mpnAccount: { ...account, signedIn: false } })).includes(supportLink), locale);
		assert.doesNotMatch(html, /global:profile|mpanel:profile|mpanel:my-servers|href="\/forum\/(?:login|register)"/);
		assert.doesNotMatch(await benchpress.compileRender(template, { ...data, loggedIn: false }), /href="\/forum\/my-servers"/);
		assert.doesNotMatch(await benchpress.compileRender(header, { ...data, mpnAccount: { ...account, signedIn: false } }), /href="\/forum\/my-servers"/);
	}
	benchpress.registerHelper('tx', key => key);
});
test('locale normalization, zero count and unavailable data', () => {
	assert.equal(landingData('zh-CN').locale, 'zh');
	assert.equal(landingData('pt-BR').locale, 'pt-br');
	assert.equal(landingData('../../etc').locale, 'en');
	assert.equal(landingData('vi', '', 'not-a-version', 0).installCount, '0');
	assert.equal(landingData('vi', '', 'not-a-version', -1).version, null);
	assert.equal(landingData('vi', '', '', null).installCount, null);
	assert.throws(() => landingData('en', '" onerror="x'));
});
test('ported stylesheet compiles with local fonts and both color modes', () => {
	const css = sass.compile(path.join(__dirname,'../scss/landing.scss')).css;
	assert.match(css, /data-bs-theme/);
	assert.match(css, /lp-window/);
	assert.match(css, /lp-gallery/);
	assert.doesNotMatch(css, /fonts\.googleapis\.com/);
});
