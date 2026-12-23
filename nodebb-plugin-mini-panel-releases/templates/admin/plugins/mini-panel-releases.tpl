<div class="row">
  <div class="col-lg-8">
    <h1 class="h3">Mini Panel Releases</h1>
    {{{ if refreshed }}}<div class="alert alert-success" role="status">The translations for {refreshedTag} were synchronized.</div>{{{ end }}}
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
    <p>Select a published release to refresh its translations from the latest Mini Panel changelog on GitHub. The English post and replies are unchanged.</p>
    {{{ if refreshFailed }}}<div class="alert alert-danger" role="alert">Synchronization failed. The previous translations are retained. Check the release and try again, or check the NodeBB logs.</div>{{{ end }}}
    {{{ if releaseTags.length }}}
    <form method="post" action="{refreshUrl}">
      <input type="hidden" name="_csrf" value="{csrf}">
      <div class="mb-3">
        <label for="release-tag" class="form-label">Release version</label>
        <select id="release-tag" name="tag" class="form-select" required>
          {{{ each releaseTags }}}
          <option value="{releaseTags.tag}">{releaseTags.tag}</option>
          {{{ end }}}
        </select>
      </div>
      <button type="submit" class="btn btn-primary">Sync translations</button>
    </form>
    {{{ else }}}
    <p class="text-muted">No linked release topics yet. Published releases will appear here after synchronization.</p>
    {{{ end }}}
  </div>
</div>
