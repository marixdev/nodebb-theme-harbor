<div class="container py-4">
  <div class="row justify-content-center">
    <div class="col-12 col-md-8 col-lg-6">
      <h1 class="h3 mb-3">Choose your username</h1>
      <p>You can choose a new username or keep your current one.</p>
      {{{ if error }}}<div class="alert alert-danger" role="alert">{error}</div>{{{ end }}}
      <form method="post" action="{formAction}">
        <input type="hidden" name="_csrf" value="{csrf}">
        <div class="mb-3">
          <label class="form-label" for="sso-username">[[user:username]]</label>
          <input class="form-control" id="sso-username" name="username" type="text" value="{username}" maxlength="{maximumLength}" autocomplete="username" required>
        </div>
        <div class="d-flex flex-wrap gap-2">
          <button class="btn btn-primary" type="submit" name="choice" value="save">[[global:save-changes]]</button>
          <button class="btn btn-outline-secondary" type="submit" name="choice" value="keep" formnovalidate>Keep current username</button>
        </div>
      </form>
    </div>
  </div>
</div>
