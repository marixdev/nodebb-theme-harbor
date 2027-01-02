<div class="mpn-landing">
	<nav class="lp-nav" aria-label="{landing.texts.community}">
		<a href="{landing.docsUrl}">{landing.texts.docs}</a>
		<a href="{landing.forumUrl}">{landing.texts.forum}</a>
		<a href="{landing.supportUrl}">{landing.texts.supportCenter}</a>
		<a href="{landing.releaseUrl}">{landing.texts.news}</a>
		{{{ if loggedIn }}}
		<a href="{landing.serversUrl}">{landing.texts.servers}</a>
		<a href="{landing.profileUrl}">{landing.texts.profile}</a>
		{{{ else }}}
		<a href="{config.relative_path}/login">{{tx("global:login")}}</a>
		<a href="{config.relative_path}/register">{{tx("global:register")}}</a>{{{ end }}}
	</nav>
	<div class="lp-hero">
		<div class="lp-hero-copy">
			{{{ if landing.version }}}
			<a class="lp-badge" href="{landing.releaseUrl}" aria-label="{landing.texts.label} {landing.version}">
				<span class="lp-badge-dot" aria-hidden="true"></span>
				<span class="lp-badge-ver">{landing.version}</span>
				<span class="lp-badge-news">{landing.texts.news}</span>
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" /></svg>
			</a>
			{{{ end }}}
			<h1 id="mpn-landing-title">{{landing.title}}</h1>
			<p class="lp-tagline">{{landing.tagline}}</p>
			<div class="lp-install">
				<span class="lp-install-prompt" aria-hidden="true">$</span>
				<code data-mpn-install-command>curl -fsSL https://mpanel.biz/install.sh | sh</code>
				<button type="button" class="lp-copy" data-mpn-landing-copy aria-label="{landing.texts.copy}" title="{landing.texts.copy}" data-copied="{landing.texts.copied}">
					<svg class="lp-copy-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></svg>
					<svg class="lp-check-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
				</button>
				<span class="lp-sr-only" role="status" data-mpn-copy-status></span>
			</div>
			<p class="lp-install-note">{{landing.texts.note}}</p>
			<div class="lp-actions">
				{{{ each landing.actions }}}
				<a class="lp-btn {{{ if landing.actions.primary }}}lp-btn-primary{{{ else }}}lp-btn-secondary{{{ end }}}" href="{landing.actions.link}">
					{landing.actions.text}
					{{{ if landing.actions.primary }}}<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" /></svg>{{{ end }}}
				</a>
				{{{ end }}}
			</div>
			<div class="lp-hero-meta">
				<a class="lp-star" href="https://github.com/marixdev/mini-panel" target="_blank" rel="noopener noreferrer">
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.78 5.63L21 9.54l-4.5 4.39 1.06 6.2L12 17.2l-5.56 2.93 1.06-6.2L3 9.54l6.22-.91L12 3Z" /></svg>
					<span>{landing.texts.star}</span>
				</a>
				<a class="lp-star lp-forum" href="{landing.forumUrl}">
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z" /></svg>
					<span>{landing.texts.forum}</span>
				</a>
				<a class="lp-star" href="https://ko-fi.com/marixdev" target="_blank" rel="noopener noreferrer">
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h14v5a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8Zm14 0h2a2 2 0 1 1 0 4h-2M3 21h18"/></svg>
					<span>{landing.texts.support}</span>
				</a>
				{{{ if landing.installCount }}}
				<a class="lp-install-count" href="{landing.installStatsUrl}"><span>{landing.texts.installs}</span> <strong>{landing.installCount}</strong></a>
				{{{ end }}}
			</div>
		</div>
		<figure class="lp-window">
			<div class="lp-window-bar" aria-hidden="true"><span></span><span></span><span></span><div class="lp-window-url">https://server:2610/monitor</div></div>
			<div class="lp-window-body"><img src="{landing.heroImage}" alt="{landing.texts.shot}" loading="eager" fetchpriority="high" decoding="async"></div>
		</figure>
	</div>
	{{landing.body}}
	<section class="lp-sponsors">
		<h2>{landing.texts.vps}</h2>
		<a href="https://www.datapacket.net/" rel="sponsored noopener">
			<img src="{landing.assetsRoot}/datapacket.png" alt="" width="42" height="28" loading="lazy"><span>DataPacket</span>
		</a>
	</section>
	<footer class="lp-footer">
		<a href="{landing.forumUrl}">{landing.texts.forum}</a>
		<a href="{landing.supportUrl}">{landing.texts.supportCenter}</a>
		<a href="https://t.me/minipanelbiz" target="_blank" rel="noopener noreferrer">Telegram</a>
		<a href="https://ko-fi.com/marixdev" target="_blank" rel="noopener noreferrer">{landing.texts.support}</a>
		<a href="https://github.com/marixdev/mini-panel" target="_blank" rel="noopener noreferrer">GitHub</a>
	</footer>
</div>
