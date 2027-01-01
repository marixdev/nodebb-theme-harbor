<div class="container-fluid py-3">
  <div class="d-flex flex-wrap gap-3 align-items-center mb-4">
    <form action="{searchUrl}" method="get" class="d-flex gap-2 flex-grow-1" role="search"><input type="search" class="form-control" name="q" value="{query}" placeholder="Search documentation" aria-label="Search documentation"><button class="btn btn-outline-primary">Search</button></form>
    <details class="border rounded p-2"><summary>Language</summary><ul class="list-unstyled mb-0">{{{ each languages }}}<li><a href="{languages.href}" {{{ if languages.current }}}aria-current="true"{{{ end }}}>{languages.label}</a></li>{{{ end }}}</ul></details>
  </div>
  <div class="row g-4">
    <nav class="col-lg-3" aria-label="Documentation"><details open class="border rounded p-3"><summary class="fw-bold mb-2">Documentation</summary><ul class="list-unstyled mb-0">{{{ each links }}}<li class="py-1 {{{ if links.child }}} ps-3{{{ end }}}"><a href="{links.href}" class="{{{ if links.selected }}}fw-bold{{{ end }}}" {{{ if links.selected }}}aria-current="page"{{{ end }}}>{links.title}</a></li>{{{ end }}}</ul></details></nav>
    <main class="col-lg-7"><article class="mpn-doc-article">
      {{{ if searching }}}
        <h1>Search results</h1><p>{query}</p>
        <ul class="list-unstyled">{{{ each results }}}<li class="mb-3"><a class="fw-bold" href="{results.href}">{results.title}</a><p>{results.description}</p></li>{{{ end }}}</ul>
      {{{ else }}}
        <h1>{title}</h1>
        {{{ if fallback }}}<div class="alert alert-info">This article is not available in the selected language. The English version is shown.</div>{{{ end }}}
        {{html}}
        <div class="d-flex justify-content-between gap-3 mt-4 border-top pt-3">
          {{{ if previous }}}<a href="{previous.href}">← {previous.title}</a>{{{ end }}}
          {{{ if next }}}<a class="ms-auto" href="{next.href}">{next.title} →</a>{{{ end }}}
        </div>
      {{{ end }}}
    </article></main>
    <nav class="col-lg-2" aria-label="On this page"><div class="sticky-top"><h2 class="h6">On this page</h2><ul class="list-unstyled small">{{{ each toc }}}<li class="mb-2"><a href="#{toc.id}">{toc.title}</a></li>{{{ end }}}</ul></div></nav>
  </div>
</div>
