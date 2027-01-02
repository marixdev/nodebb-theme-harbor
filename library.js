'use strict';

// Reuse Harmony's server-side behaviour (settings, widget areas, routes).
// require.main resolves from NodeBB's root so this works when the theme is symlinked.
const harmony = require.main.require('nodebb-theme-harmony/library');

const LANG_COOKIE = 'mp-lang';
const nconf = require.main.require('nconf');

const theme = Object.create(harmony);

// Header templates use separate render data, not the page's loggedIn property.
theme.filterMiddlewareRenderHeader = async function (data) {
	data = await harmony.filterMiddlewareRenderHeader.call(this, data);
	const { accountNavigation } = require('./landing');
	const lang = data.req.query.lang || data.res.locals.config?.userLang || 'en-GB';
	data.templateData.mpnAccount = {
		...accountNavigation(lang, nconf.get('relative_path') || ''),
		signedIn: Number(data.req.uid) > 0,
	};
	return data;
};


// Lets guests and members pick a language from the header switcher.
// NodeBB validates req.query.lang against installed languages right after this hook.
function normalizeLanguage(value) {
	if (typeof value !== 'string') return null;
	const lang = value.toLowerCase();
	const codes = Object.keys(categoryNames);
	return codes.find(code => code.toLowerCase() === lang) ||
		codes.find(code => code.toLowerCase().split('-')[0] === lang.split('-')[0]) || null;
}

// Persist explicit, supported URL choices before NodeBB builds page/API data.
theme.applyLanguageCookie = async function (data) {
	const { req, res } = data;
	// A direct localized docs URL is an explicit site-wide language choice.
	const docsRoute = /^\/(?:api\/)?docs\/([a-zA-Z-]+)(?:\/|$)/.exec(req.path);
	const explicit = normalizeLanguage(req.query.lang) || (docsRoute ? normalizeLanguage(docsRoute[1]) : null);
	const stored = normalizeLanguage(req.cookies?.[LANG_COOKIE]);
	if (explicit) {
		req.query.lang = explicit;
		if (explicit !== stored && req.method === 'GET' && !/^\/(?:api\/)?admin(?:\/|$)/.test(req.path)) {
			res.cookie(LANG_COOKIE, explicit, {
				path: nconf.get('relative_path') || '/',
				maxAge: 365 * 24 * 60 * 60 * 1000,
				sameSite: 'lax',
				secure: req.secure || String(nconf.get('url')).startsWith('https:'),
			});
		}
	} else if (stored) {
		req.query.lang = stored;
	}
	return data;
};

// Translate presentation data per request; keep database names and URLs unchanged.
const localizeRelease = require('./localize-release');
const { makeLatestRelease, makeInstallCount } = require('./latest-release');
const latestRelease = makeLatestRelease();
const installCount = makeInstallCount();
const { hooks } = require.main.require('./src/plugins');
const categoryNames = require('./category-translations.json');
const categoryDescriptions = require('./category-descriptions.json');
const knownNames = new Map();
Object.values(categoryNames).forEach(list => list.forEach((name, index) => knownNames.set(name, index)));

theme.localizeCategories = async function (data) {
 if (data.res.locals.isAdminPage) return data;
 const lang = data.req.query.lang || data.res.locals.config?.userLang || 'en-GB';
 const locale = normalizeLanguage(lang) || 'en-GB';
 const names = categoryNames[locale];
 function translateName(value) {
  return typeof value === 'string' && knownNames.has(value) ? names[knownNames.get(value)] : value;
 }
 function localize(value) {
  if (Array.isArray(value)) return value.map(localize);
  if (!value || typeof value !== 'object') return value;
  const copy = {};
  for (const [key, entry] of Object.entries(value)) copy[key] = localize(entry);
  if (value.cid && typeof value.name === 'string') {
   copy.name = translateName(value.name);
   const index = knownNames.get(value.name);
   if (index !== undefined) {
    const description = categoryDescriptions[locale][index];
    if (typeof value.description === 'string') copy.description = description;
    if (typeof value.descriptionParsed === 'string') copy.descriptionParsed = '<p>' + description + '</p>';
   }
  }
  if (typeof value.url === 'string' && /\/category\/\d+/.test(value.url)) {
   if (typeof value.text === 'string') copy.text = translateName(value.text);
   if (typeof value.name === 'string') copy.name = translateName(value.name);
  }
  return copy;
 }
 data.templateData = localize(data.templateData);
 if (typeof data.templateData.title === 'string') data.templateData.title = translateName(data.templateData.title);
 await localizeRelease(data.templateData, locale, markdown => hooks.fire('filter:parse.raw', markdown));
 return data;
};

// Use NodeBB's normal page-routing and authentication middleware. The homepage can be
// switched to /landing in ACP only after the staging deployment is validated.
theme.init = async function (params) {
	await harmony.init.call(this, params);
	const { landingData } = require('./landing');
	const helpers = require.main.require('./src/routes/helpers');
	helpers.setupPageRoute(params.router, '/landing', [], async (req, res) => {
		const [release, count] = await Promise.all([latestRelease(), installCount()]);
		const lang = req.query.lang || res.locals.config?.userLang || 'en-GB';
		const landing = landingData(lang, nconf.get('relative_path') || '', release, count);
		res.render('mpn-landing', { title: landing.texts.homeTitle, description: landing.description, landing });
	});
};

module.exports = theme;
