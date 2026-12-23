'use strict';

// Reuse Harmony's server-side behaviour (settings, widget areas, routes).
// require.main resolves from NodeBB's root so this works when the theme is symlinked.
const harmony = require.main.require('nodebb-theme-harmony/library');

const LANG_COOKIE = 'mp-lang';

const theme = Object.create(harmony);

// Lets guests and members pick a language from the header switcher.
// NodeBB validates req.query.lang against installed languages right after this hook.
theme.applyLanguageCookie = async function (data) {
	const { req } = data;
	const lang = req.cookies && req.cookies[LANG_COOKIE];
	if (!req.query.lang && Object.hasOwn(categoryNames, lang)) {
		req.query.lang = lang;
	}
	return data;
};

// Translate presentation data per request; keep database names and URLs unchanged.
const localizeRelease = require('./localize-release');
const latestRelease = require('./latest-release').makeLatestRelease();
const { hooks } = require.main.require('./src/plugins');
const categoryNames = require('./category-translations.json');
const categoryDescriptions = require('./category-descriptions.json');
const knownNames = new Map();
Object.values(categoryNames).forEach(list => list.forEach((name, index) => knownNames.set(name, index)));

theme.localizeCategories = async function (data) {
 if (data.res.locals.isAdminPage) return data;
 const lang = data.req.query.lang || data.res.locals.config?.userLang || 'en-GB';
 const code = typeof lang === 'string' ? lang.toLowerCase().split('-')[0] : '';
 const locale = Object.keys(categoryNames).find((candidate) => candidate.split('-')[0] === code) || 'en-GB';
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
 if (Array.isArray(data.templateData.categories)) {
  data.templateData.mpLatestRelease = await latestRelease();
 }
 if (typeof data.templateData.title === 'string') data.templateData.title = translateName(data.templateData.title);
 await localizeRelease(data.templateData, locale, markdown => hooks.fire('filter:parse.raw', markdown));
 return data;
};

module.exports = theme;
