'use strict';

(function () {
	const root = document.documentElement;
	const media = window.matchMedia('(prefers-color-scheme: dark)');

	function getStored() {
		try { return localStorage.getItem('mp-theme'); } catch (e) { return null; }
	}

	function syncToggles() {
		const isDark = root.getAttribute('data-bs-theme') === 'dark';
		document.querySelectorAll('[data-mp-theme-toggle]').forEach((btn) => {
			btn.setAttribute('aria-pressed', String(isDark));
			const label = isDark ?
				(btn.getAttribute('data-label-light') || 'Switch to light mode') :
				(btn.getAttribute('data-label-dark') || 'Switch to dark mode');
			btn.setAttribute('aria-label', label);
			btn.setAttribute('title', label);
		});
	}

	function apply(mode) {
		root.setAttribute('data-bs-theme', mode);
		syncToggles();
	}

	$(document).on('click', '[data-mp-theme-toggle]', function () {
		const next = root.getAttribute('data-bs-theme') === 'dark' ? 'light' : 'dark';
		try { localStorage.setItem('mp-theme', next); } catch (e) {}
		apply(next);
	});

	media.addEventListener('change', (e) => {
		if (!getStored()) {
			apply(e.matches ? 'dark' : 'light');
		}
	});

	$(window).on('action:ajaxify.end', syncToggles);
	$(syncToggles);
}());

(function () {
	const COOKIE = 'mp-lang';

	function currentLang() {
		const lang = (window.config && config.userLang) || document.documentElement.lang || 'en-GB';
		const code = lang.toLowerCase().split('-')[0];
		const option = Array.from(document.querySelectorAll('[data-mp-lang]')).find((item) =>
			item.dataset.mpLang.toLowerCase().split('-')[0] === code);
		return option ? option.dataset.mpLang : 'en-GB';
	}

	function syncLang() {
		const lang = currentLang();
		document.querySelectorAll('[data-mp-lang-current]').forEach((el) => {
			const tag = document.querySelector(`[data-mp-lang="${lang}"] .mp-lang-tag`);
			el.textContent = tag ? tag.textContent : 'EN';
		});
		document.querySelectorAll('[data-mp-lang]').forEach((item) => {
			item.setAttribute('aria-checked', String(item.getAttribute('data-mp-lang') === lang));
		});
	}

	async function saveForMember(lang) {
		if (!window.app || !app.user || !app.user.uid) {
			return;
		}
		try {
			const api = await app.require('api');
			await api.put(`/users/${app.user.uid}/settings`, { settings: { userLang: lang } });
		} catch (e) {}
	}

	$(document).on('click', '[data-mp-lang]', async function () {
		const lang = this.getAttribute('data-mp-lang');
		const secure = location.protocol === 'https:' ? '; Secure' : '';
		const path = (window.config && config.relative_path) || '';
		document.cookie = `${COOKIE}=${lang}; Path=${path || '/'}; Max-Age=31536000; SameSite=Lax${secure}`;
		await saveForMember(lang);
		const url = new URL(location.href);
		const docsRoot = path + '/docs';
		if (url.pathname === docsRoot || url.pathname.startsWith(docsRoot + '/')) {
			const code = ({'en-GB':'en','zh-CN':'zh','pt-BR':'pt-br'})[lang] || lang;
			const parts = url.pathname.slice(docsRoot.length).split('/').filter(Boolean);
			url.pathname = docsRoot + '/' + code + '/' + (parts.slice(1).join('/') || 'intro');
			url.hash = ''; // heading IDs are localized; stay on the translated article
		}
		url.searchParams.set('lang', lang);
		location.assign(url.href);
	});

	$(window).on('action:ajaxify.end', syncLang);
	$(syncLang);
}());

$(document).on('click', '[data-mp-copy]', async function () {
	const button = this;
	const source = document.querySelector(button.getAttribute('data-mp-copy'));
	const label = button.querySelector('.mp-copy-label');
	if (!source || !label) {
		return;
	}
	try {
		await navigator.clipboard.writeText(source.textContent.trim());
		label.textContent = label.getAttribute('data-copied') || 'copied';
		button.classList.add('is-copied');
	} catch (err) {
		label.textContent = label.getAttribute('data-copy-manual') || 'Press Ctrl+C';
		const range = document.createRange();
		range.selectNodeContents(source);
		const selection = window.getSelection();
		selection.removeAllRanges();
		selection.addRange(range);
	}
	setTimeout(() => {
		label.textContent = label.getAttribute('data-copy') || 'copy';
		button.classList.remove('is-copied');
	}, 1800);
});
