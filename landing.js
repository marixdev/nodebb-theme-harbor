'use strict';

const locales = ['en', 'vi', 'zh', 'ja', 'ko', 'de', 'fr', 'es', 'pt-br', 'id', 'ru', 'tr', 'th', 'fil'];
const pages = Object.fromEntries(locales.map(locale => [locale, require('./landing/' + locale + '.json')]));
const labelLocales = { en: 'en-GB', zh: 'zh-CN', 'pt-br': 'pt-BR' };
const accountLabels = Object.fromEntries(locales.map(locale => [locale, require('./languages/' + (labelLocales[locale] || locale) + '/mpanel.json')]));

function normalizeLandingLocale(value) {
	if (typeof value !== 'string') return 'en';
	const lower = value.toLowerCase();
	if (lower === 'zh-cn') return 'zh';
	if (lower === 'en-gb' || lower === 'en-us') return 'en';
	if (lower === 'pt') return 'pt-br';
	return locales.includes(lower) ? lower : 'en';
}

function accountNavigation(lang, base = '') {
	const locale = normalizeLandingLocale(lang);
	const labels = accountLabels[locale];
	return { profileUrl: base + '/me', serversUrl: base + '/my-servers', supportUrl: base + '/support', profile: labels.profile, servers: labels['my-servers'], support: labels['support-center'] };
}

function landingData(lang, base = '', release, count) {
	const locale = normalizeLandingLocale(lang);
	if (typeof base !== 'string' || (base && !/^\/[a-zA-Z0-9_/-]+$/.test(base))) throw new Error('Invalid NodeBB relative path');
	const page = pages[locale];
	const account = accountNavigation(locale, base);
	const replaceBase = value => value.replaceAll('__MPN_BASE__', base);
	const docsRoot = base + '/docs/' + locale;
	const formattedCount = Number.isSafeInteger(count) && count >= 0 ? new Intl.NumberFormat(page.lang).format(count) : null;
	return {
		...page,
		profileUrl: account.profileUrl,
		serversUrl: account.serversUrl,
		supportUrl: account.supportUrl,
		texts: { ...page.texts, profile: account.profile, servers: account.servers, supportCenter: account.support },
		body: replaceBase(page.body),
		actions: page.actions.map(a => ({ ...a, link: replaceBase(a.link), primary: a.variant === 'primary' })),
		heroImage: base + '/docs-assets/' + page.monitor,
		assetsRoot: base + '/assets/plugins/nodebb-theme-harbor/landing',
		docsUrl: docsRoot + '/intro',
		releaseUrl: docsRoot + '/changelog',
		installStatsUrl: docsRoot + '/install/#installation-statistics',
		forumUrl: base + '/categories',
		landingUrl: base + '/landing?lang=' + encodeURIComponent(page.lang === 'en' ? 'en-GB' : page.lang),
		version: /^v\d+\.\d+\.\d+$/.test(release || '') ? release : null,
		installCount: formattedCount,
	};
}

module.exports = { landingData, normalizeLandingLocale, locales, accountNavigation };
