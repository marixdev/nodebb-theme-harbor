<div class="row">
  <div class="col-lg-8">
    <h1 class="h3">Mini Panel Releases</h1>
    {{{ if refreshed }}}<div class="alert alert-success" role="status">The translations were synchronized.</div>{{{ end }}}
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
