<div class="container-lg px-md-4 brand-container mp-topbar">
	<div class="col-12 d-flex align-items-center gap-3 py-3 {{{ if config.theme.centerHeaderElements }}}justify-content-center{{{ end }}}">
		<div component="brand/wrapper" class="d-flex align-items-center gap-2 flex-grow-1 min-w-0">
			<a class="mp-landing-brand text-decoration-none" href="{relative_path}/landing"><img src="{relative_path}/assets/plugins/nodebb-theme-harbor/landing/logo.svg" alt="" width="36" height="26"><span>Mini Panel</span></a>
			{{{ if brand:logo }}}
			<a component="brand/anchor" href="{{{ if brand:logo:url }}}{brand:logo:url}{{{ else }}}{relative_path}/{{{ end }}}" title="{{tx("global:header.brand-logo")}}">
				<img component="brand/logo" alt="{{{ if brand:logo:alt }}}{brand:logo:alt}{{{ else }}}{{tx("global:header.brand-logo")}}{{{ end }}}" class="{brand:logo:display}" src="{{cacheBustedUrl(brand:logo, brand:logo:updatedAt)}}" />
			</a>
			{{{ else }}}
			<a href="{relative_path}/" class="mp-mark d-lg-none text-decoration-none" aria-hidden="true" tabindex="-1">mp</a>
			{{{ end }}}
			<a component="siteTitle" class="text-truncate text-decoration-none" href="{{{ if title:url }}}{title:url}{{{ else }}}{relative_path}/{{{ end }}}">
				<h1 class="mp-site-title mb-0 text-truncate">{config.siteTitle}</h1>
			</a>
			<span class="mp-chip d-none d-md-inline-flex"><span class="mp-pulse" aria-hidden="true"></span>GPL-3.0 &middot; Go</span>
		</div>
		<nav class="mp-toplinks d-none d-md-flex align-items-center gap-1" aria-label="{{tx("mpanel:project-links")}}">
			<a href="{relative_path}/landing">Mini Panel</a>
			<a href="{relative_path}/docs">{{tx("mpanel:docs")}}</a>
			<a href="{relative_path}/categories">{{tx("mpanel:categories")}}</a>
			<a href="https://github.com/marixdev/mini-panel/releases" target="_blank" rel="noopener">{{tx("mpanel:releases")}}</a>
			<a href="https://github.com/marixdev/mini-panel" target="_blank" rel="noopener" aria-label="{{tx("mpanel:github-repo")}}"><i class="fa-brands fa-github" aria-hidden="true"></i></a>
		</nav>
		<div class="dropdown mp-lang">
			<button type="button" class="mp-lang-toggle" data-bs-toggle="dropdown" aria-haspopup="true" aria-expanded="false" aria-label="{{tx("mpanel:change-language")}}" title="{{tx("mpanel:change-language")}}">
				<i class="fa-solid fa-language" aria-hidden="true"></i>
				<span class="mp-lang-code" data-mp-lang-current>EN</span>
			</button>
			<ul class="dropdown-menu dropdown-menu-end p-1 mp-lang-menu" role="menu" style="max-height: 60vh; overflow-y: auto" aria-label="{{tx("mpanel:language")}}">
				<li><button type="button" class="dropdown-item rounded-1 d-flex align-items-center justify-content-between gap-3" role="menuitemradio" data-mp-lang="en-GB" aria-checked="false"><span>English</span><span class="mp-lang-tag">EN</span></button></li>
				<li><button type="button" class="dropdown-item rounded-1 d-flex align-items-center justify-content-between gap-3" role="menuitemradio" data-mp-lang="vi" aria-checked="false"><span>Tiếng Việt</span><span class="mp-lang-tag">VI</span></button></li>
				<li><button type="button" class="dropdown-item rounded-1 d-flex align-items-center justify-content-between gap-3" role="menuitemradio" data-mp-lang="zh-CN" aria-checked="false"><span>简体中文</span><span class="mp-lang-tag">中文</span></button></li>
				<li><button type="button" class="dropdown-item rounded-1 d-flex align-items-center justify-content-between gap-3" role="menuitemradio" data-mp-lang="ja" aria-checked="false"><span>日本語</span><span class="mp-lang-tag">JA</span></button></li>
				<li><button type="button" class="dropdown-item rounded-1 d-flex align-items-center justify-content-between gap-3" role="menuitemradio" data-mp-lang="ko" aria-checked="false"><span>한국어</span><span class="mp-lang-tag">KO</span></button></li>
				<li><button type="button" class="dropdown-item rounded-1 d-flex align-items-center justify-content-between gap-3" role="menuitemradio" data-mp-lang="de" aria-checked="false"><span lang="de">Deutsch</span><span class="mp-lang-tag">DE</span></button></li>
				<li><button type="button" class="dropdown-item rounded-1 d-flex align-items-center justify-content-between gap-3" role="menuitemradio" data-mp-lang="fr" aria-checked="false"><span lang="fr">Français</span><span class="mp-lang-tag">FR</span></button></li>
				<li><button type="button" class="dropdown-item rounded-1 d-flex align-items-center justify-content-between gap-3" role="menuitemradio" data-mp-lang="es" aria-checked="false"><span lang="es">Español</span><span class="mp-lang-tag">ES</span></button></li>
				<li><button type="button" class="dropdown-item rounded-1 d-flex align-items-center justify-content-between gap-3" role="menuitemradio" data-mp-lang="pt-BR" aria-checked="false"><span lang="pt-BR">Português (Brasil)</span><span class="mp-lang-tag">PT</span></button></li>
				<li><button type="button" class="dropdown-item rounded-1 d-flex align-items-center justify-content-between gap-3" role="menuitemradio" data-mp-lang="id" aria-checked="false"><span lang="id">Bahasa Indonesia</span><span class="mp-lang-tag">ID</span></button></li>
				<li><button type="button" class="dropdown-item rounded-1 d-flex align-items-center justify-content-between gap-3" role="menuitemradio" data-mp-lang="ru" aria-checked="false"><span lang="ru">Русский</span><span class="mp-lang-tag">RU</span></button></li>
				<li><button type="button" class="dropdown-item rounded-1 d-flex align-items-center justify-content-between gap-3" role="menuitemradio" data-mp-lang="tr" aria-checked="false"><span lang="tr">Türkçe</span><span class="mp-lang-tag">TR</span></button></li>
				<li><button type="button" class="dropdown-item rounded-1 d-flex align-items-center justify-content-between gap-3" role="menuitemradio" data-mp-lang="th" aria-checked="false"><span lang="th">ไทย</span><span class="mp-lang-tag">TH</span></button></li>
				<li><button type="button" class="dropdown-item rounded-1 d-flex align-items-center justify-content-between gap-3" role="menuitemradio" data-mp-lang="fil" aria-checked="false"><span lang="fil">Filipino</span><span class="mp-lang-tag">FIL</span></button></li>
			</ul>
		</div>
		<button type="button" class="mp-theme-toggle" data-mp-theme-toggle data-label-dark="{{tx("mpanel:theme.to-dark")}}" data-label-light="{{tx("mpanel:theme.to-light")}}" aria-label="{{tx("mpanel:theme.to-dark")}}" aria-pressed="false" title="{{tx("mpanel:theme.to-dark")}}">
			<i class="fa-solid fa-moon mp-icon-moon" aria-hidden="true"></i>
			<i class="fa-solid fa-sun mp-icon-sun" aria-hidden="true"></i>
		</button>
		{{{ if widgets.brand-header.length }}}
		<div data-widget-area="brand-header" class="d-flex gap-2 justify-content-end align-items-center">
			{{{each widgets.brand-header}}}
			{{./html}}
			{{{end}}}
		</div>
		{{{ end }}}
	</div>
</div>
