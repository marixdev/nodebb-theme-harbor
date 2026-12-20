'use strict';

const translations = require('./release-translations/1.3.9.json');

const releaseUrl = 'https://github.com/marixdev/mini-panel/releases/tag/v1.3.9';
const compareUrl = 'https://github.com/marixdev/mini-panel/compare/v1.3.8...v1.3.9';

function escapeHtml(value) {
	return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

function link(url, label) {
	return '<a href="' + escapeHtml(url) + '">' + escapeHtml(label) + '</a>';
}

function renderPilot(topic, locale) {
	if (Number(topic?.tid) !== 33 || Number(topic.mainPid) !== 39 || !Array.isArray(topic.posts)) {
		return;
	}
	const translation = translations[locale];
	const post = topic.posts.find(item => Number(item?.pid) === 39);
	if (!translation || typeof translation.change !== 'string' ||
		typeof post?.content !== 'string' || !post.content.includes(releaseUrl)) {
		return;
	}

	const original = post.content;
	const date = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' })
		.format(new Date('2026-12-20T06:51:45Z'));
	const docs = original.match(/<a\b[^>]*\bhref="(https:\/\/mpanel\.biz\/[^"<>\s]*)"[^>]*>How to change a website type<\/a>/i)?.[1];
	const links = [
		link(releaseUrl, translation.release),
		link(compareUrl, translation.changelog),
	];
	if (docs) {
		links.unshift(link(docs.replaceAll('&amp;', '&'), translation.docs));
	}
	post.content = '<div lang="' + escapeHtml(locale) + '"><p><strong>' + escapeHtml(translation.released) +
		': <time datetime="2026-12-20">' + escapeHtml(date) + '</time></strong></p><h3>' +
		escapeHtml(translation.added) + '</h3><ul><li>' + escapeHtml(translation.change) + '</li></ul><p>' +
		links.join(' · ') + '</p><p><code>mpn update -apply</code></p><details><summary>' +
		escapeHtml(translation.original) + '</summary><div lang="en">' + original + '</div></details></div>';
};

module.exports = async function localizeRelease(topic, locale, parseMarkdown) {
	if (topic?.releaseLocalizedByPlugin || Number(topic?.cid) !== 1 || !Array.isArray(topic.posts) || !Object.hasOwn(translations, locale)) {
		return;
	}
	if (Number(topic.tid) === 33) {
		renderPilot(topic, locale);
		return;
	}

	const title = topic.titleRaw || topic.title;
	const version = typeof title === 'string' ? /^Mini Panel v(\d+\.\d+\.\d+)$/.exec(title)?.[1] : null;
	const post = topic.posts.find(item => Number(item?.pid) === Number(topic.mainPid));
	if (!version || typeof post?.content !== 'string' || !post.content.trim()) {
		return;
	}

	// The locale is checked against the bundled pilot dictionary before loading it.
	const archive = require('./release-translations/archive/' + locale + '.json');
	const markdown = Object.hasOwn(archive, version) ? archive[version] : null;
	if (!markdown) {
		return;
	}
	const rendered = await parseMarkdown(markdown);
	if (typeof rendered !== 'string' || !rendered.trim() || rendered.trim() === markdown.trim()) {
		return;
	}
	const translation = translations[locale];
	const github = 'https://github.com/marixdev/mini-panel/releases/tag/v' + version;
	post.content = '<div lang="' + escapeHtml(locale) + '">' + rendered +
		'<p>' + link(github, translation.release) + '</p><details><summary>' +
		escapeHtml(translation.original) + '</summary><div lang="en">' + post.content + '</div></details></div>';
};
