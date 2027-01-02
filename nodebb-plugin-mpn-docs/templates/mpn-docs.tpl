<div class="mpn-doc-shell" data-mpn-docs data-doc-query="{query}" data-copy="{text.copy}" data-copied="{text.copied}">
  <nav class="mpn-doc-sidebar" aria-label="{text.docs}">
    <details class="mpn-doc-mobile-menu" open>
      <summary>{text.docs}</summary>
      <div class="mpn-doc-groups">
        {{{ each groups }}}
        <details class="mpn-doc-group" open>
          <summary>{groups.label}</summary>
          <ul>
            {{{ each groups.items }}}
            <li><a href="{groups.items.href}" {{{ if groups.items.selected }}}aria-current="page"{{{ end }}}>{groups.items.title}</a></li>
            {{{ end }}}
          </ul>
        </details>
        {{{ end }}}
      </div>
    </details>
  </nav>
  <div class="mpn-doc-main">
    <div class="mpn-doc-title" id="mpn-doc-top"><h1>{title}</h1></div>
    {{{ if !searching }}}
    <details class="mpn-doc-mobile-toc">
      <summary>{text.toc}</summary>
      <ul><li><a href="#mpn-doc-top">{text.overview}</a></li>{{{ each toc }}}<li {{{ if toc.child }}}class="mpn-doc-toc-child"{{{ end }}}><a href="#{toc.id}">{toc.title}</a></li>{{{ end }}}</ul>
    </details>
    {{{ end }}}
    <article class="mpn-doc-article" lang="{articleLang}">
      {{{ if searching }}}
        <p class="mpn-doc-query">{query}</p>
        {{{ if results.length }}}
        <ul class="mpn-doc-results">{{{ each results }}}<li><a href="{results.href}">{results.title}</a><p>{results.description}</p></li>{{{ end }}}</ul>
        {{{ else }}}<p>{text.empty}</p>{{{ end }}}
      {{{ else }}}
        {{{ if fallback }}}<div class="mpn-doc-callout mpn-doc-note">{text.fallback}</div>{{{ end }}}
        {{html}}
        <nav class="mpn-doc-pagination" aria-label="{text.docs}">
          {{{ if previous }}}<a href="{previous.href}"><span><i class="fa fa-arrow-left" aria-hidden="true"></i> {text.previous}</span><strong>{previous.title}</strong></a>{{{ end }}}
          {{{ if next }}}<a href="{next.href}"><span>{text.next} <i class="fa fa-arrow-right" aria-hidden="true"></i></span><strong>{next.title}</strong></a>{{{ end }}}
        </nav>
      {{{ end }}}
    </article>
  </div>
  {{{ if !searching }}}
  <nav class="mpn-doc-toc" aria-label="{text.toc}">
    <h2>{text.toc}</h2>
    <ul>
      <li><a href="#mpn-doc-top">{text.overview}</a></li>
      {{{ each toc }}}<li {{{ if toc.child }}}class="mpn-doc-toc-child"{{{ end }}}><a href="#{toc.id}">{toc.title}</a></li>{{{ end }}}
    </ul>
  </nav>
  {{{ end }}}
</div>
