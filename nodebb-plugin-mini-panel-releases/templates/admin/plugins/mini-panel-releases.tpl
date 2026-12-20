<div class="row">
  <div class="col-lg-8">
    <h1 class="h3">Mini Panel Releases</h1>
    {{{ if refreshed }}}<div class="alert alert-success" role="status">The translations were synchronized.</div>{{{ end }}}
    <section class="mb-4">
      <h2 class="h5">GitHub webhook</h2>
      <p>Payload URL <code>{webhookUrl}</code></p>
      <p>On GitHub, select <code>application/json</code> and the <strong>Releases</strong> event.</p>
      {{{ if newSecret }}}
      <div class="alert alert-success">
        <label for="github-webhook-secret" class="form-label">Copy this one-time key into the GitHub webhook Secret field.</label>
        <input id="github-webhook-secret" class="form-control font-monospace" type="text" value="{newSecret}" readonly autocomplete="off">
      </div>
      {{{ else }}}
        {{{ if webhookConfigured }}}
        <p>A webhook key is configured. GitHub and NodeBB must use the same key.</p>
        {{{ else }}}
        <form method="post" action="{generateUrl}">
          <input type="hidden" name="_csrf" value="{csrf}">
          <button type="submit" class="btn btn-primary">Generate webhook key</button>
        </form>
        {{{ end }}}
      {{{ end }}}
    </section>
    <h2 class="h5">Changelog translations</h2>
    <p>Refresh the translated changelog for an existing topic from a commit in the Mini Panel repository.</p>
    <form method="post" action="{refreshUrl}">
      <input type="hidden" name="_csrf" value="{csrf}">
      <div class="mb-3">
        <label for="release-tag" class="form-label">Release tag</label>
        <input id="release-tag" name="tag" class="form-control" placeholder="v1.4.0" pattern="v[0-9]+\.[0-9]+\.[0-9]+" required>
      </div>
      <div class="mb-3">
        <label for="source-commit" class="form-label">Source commit SHA</label>
        <input id="source-commit" name="commit" class="form-control font-monospace" pattern="[a-f0-9]{40}" minlength="40" maxlength="40" required>
      </div>
      <button type="submit" class="btn btn-primary">Sync translations</button>
    </form>
  </div>
</div>
