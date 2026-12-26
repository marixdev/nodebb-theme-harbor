<section class="mp-hero" aria-labelledby="mp-hero-title">
	<div class="mp-hero-copy">
		<div class="mp-hero-meta">
			<span class="mp-eyebrow"><span class="mp-pulse" aria-hidden="true"></span>{{tx("mpanel:eyebrow")}}</span>
			{{{ if mpLatestRelease }}}
			<a class="mp-version-badge" href="https://github.com/marixdev/mini-panel/releases/tag/{mpLatestRelease}" target="_blank" rel="noopener noreferrer"><span class="mp-version-dot" aria-hidden="true"></span>{mpLatestRelease}<i class="fa fa-chevron-right" aria-hidden="true"></i></a>
			{{{ end }}}
			{{{ if mpInstallCount }}}
			<a class="mp-install-count" href="{mpInstallStatsUrl}" target="_blank" rel="noopener noreferrer"><i class="fa fa-download" aria-hidden="true"></i> <span>{{tx("mpanel:hero.installs")}}</span> <strong>{mpInstallCount}</strong></a>
			{{{ end }}}
		</div>
		<h2 id="mp-hero-title" class="mp-hero-title text-balance">{{tx("mpanel:hero.title")}}</h2>
		<p class="mp-hero-lead text-pretty">{{tx("mpanel:hero.lead")}}</p>
		<div class="mp-hero-actions">
			{{{ if loggedIn }}}
			<a class="btn btn-primary" href="{config.relative_path}/compose"><i class="fa fa-pen-to-square" aria-hidden="true"></i> {{tx("mpanel:hero.start-topic")}}</a>
			{{{ else }}}
			<a class="btn btn-primary" href="{config.relative_path}/register"><i class="fa fa-user-plus" aria-hidden="true"></i> {{tx("mpanel:hero.join")}}</a>
			{{{ end }}}
			<a class="btn btn-mp-ghost" href="https://mpanel.biz" target="_blank" rel="noopener"><i class="fa fa-book" aria-hidden="true"></i> {{tx("mpanel:docs")}}</a>
			<a class="btn btn-mp-ghost" href="https://github.com/marixdev/mini-panel" target="_blank" rel="noopener"><i class="fa-brands fa-github" aria-hidden="true"></i> {{tx("mpanel:github")}}</a>
			<a class="btn btn-mp-ghost" href="https://ko-fi.com/marixdev" target="_blank" rel="noopener noreferrer"><i class="fa fa-mug-hot" aria-hidden="true"></i> {{tx("mpanel:support")}}</a>
		</div>
	</div>

	<div class="mp-term" role="group" aria-label="{{tx("mpanel:term.label")}}">
		<div class="mp-term-bar" aria-hidden="true">
			<span class="mp-term-dot"></span><span class="mp-term-dot"></span><span class="mp-term-dot"></span>
			<span class="mp-term-title">root@vps: ~</span>
		</div>
		<div class="mp-term-body">
			<div class="mp-term-line">
				<span class="mp-term-prompt" aria-hidden="true">#</span>
				<code id="mp-install-cmd">curl -fsSL https://mpanel.biz/install.sh | sh</code>
				<button type="button" class="mp-copy" data-mp-copy="#mp-install-cmd" aria-label="{{tx("mpanel:term.copy-label")}}">
					<i class="fa fa-copy" aria-hidden="true"></i><span class="mp-copy-label" data-copy="{{tx("mpanel:term.copy")}}" data-copied="{{tx("mpanel:term.copied")}}" data-copy-manual="{{tx("mpanel:term.copy-manual")}}">{{tx("mpanel:term.copy")}}</span>
				</button>
			</div>
			<div class="mp-term-out"><span class="mp-ok">[ ok ]</span> {{tx("mpanel:term.checksum")}}</div>
			<div class="mp-term-out"><span class="mp-ok">[ ok ]</span> {{tx("mpanel:term.stack")}}</div>
			<div class="mp-term-out"><span class="mp-ok">[ ok ]</span> {{tx("mpanel:term.service")}}</div>
			<div class="mp-term-out"><span class="mp-arrow">&rarr;</span> {{tx("mpanel:term.open")}}</div>
			<div class="mp-term-out mp-term-url"><span class="mp-url">https://&lt;ip-vps&gt;:2610/setup?t=&hellip;</span></div>
		</div>
	</div>
</section>
