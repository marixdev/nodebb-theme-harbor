'use strict';

// Delegated events survive NodeBB's ajaxify navigation.
$(document).on('click', '[data-mpn-landing-copy]', async function () {
	const btn = this;
	const region = btn.closest('.lp-install');
	const code = region.querySelector('[data-mpn-install-command]');
	const status = region.querySelector('[data-mpn-copy-status]');
	try {
		await navigator.clipboard.writeText(code.textContent.trim());
		btn.dataset.state = 'copied';
		status.textContent = btn.dataset.copied;
		clearTimeout(btn.mpnCopyTimer);
		btn.mpnCopyTimer = setTimeout(() => {
			delete btn.dataset.state;
			status.textContent = '';
		}, 2000);
	} catch (_) {
		const range = document.createRange();
		range.selectNodeContents(code);
		const selection = window.getSelection();
		selection.removeAllRanges();
		selection.addRange(range);
	}
});

function selectLandingTab(tab, focus = false) {
	const gallery = tab.closest('.lp-gallery');
	if (!gallery) return;
	for (const other of gallery.querySelectorAll('[role="tab"]')) {
		const selected = other === tab;
		other.setAttribute('aria-selected', String(selected));
		other.tabIndex = selected ? 0 : -1;
		const panel = document.getElementById(other.getAttribute('aria-controls'));
		if (!panel) continue;
		panel.hidden = !selected;
		if (selected) {
			const image = panel.querySelector('img[data-mpn-src]');
			if (image) {
				image.src = image.dataset.mpnSrc;
				delete image.dataset.mpnSrc;
			}
		}
	}
	if (focus) tab.focus();
}
$(document).on('click', '.mpn-landing .lp-gallery [role="tab"]', function () {
	selectLandingTab(this);
});
$(document).on('keydown', '.mpn-landing .lp-gallery [role="tab"]', function (event) {
	const tabs = [...this.closest('[role="tablist"]').querySelectorAll('[role="tab"]')];
	const index = tabs.indexOf(this);
	let target;
	switch (event.key) {
	case 'ArrowLeft': target = tabs[(index + tabs.length - 1) % tabs.length]; break;
	case 'ArrowRight': target = tabs[(index + 1) % tabs.length]; break;
	case 'Home': target = tabs[0]; break;
	case 'End': target = tabs[tabs.length - 1]; break;
	default: return;
	}
	event.preventDefault();
	selectLandingTab(target, true);
});
