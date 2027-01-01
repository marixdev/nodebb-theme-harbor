<div class="container py-4" style="max-width: 42rem">
  <h1>Activate Mini Panel</h1>
  <p>Link your VPS to your Mini Panel Community account. Activation is free.</p>
  {{{ if disabled }}}<div class="alert alert-warning">Activation is temporarily unavailable.</div>
  {{{ else }}}
    {{{ if signedIn }}}
      {{{ if error }}}<div class="alert alert-danger">{error}</div>{{{ end }}}
      <form action="{action}" method="post" class="card card-body gap-3">
        <input type="hidden" name="_csrf" value="{csrf}">
        {{{ if preview }}}
          <p>Only approve a server you own or administer.</p>
          <dl><dt>Operating system</dt><dd>{os}</dd><dt>Server IP</dt><dd>{masked}</dd></dl>
          <input type="hidden" name="code" value="{code}">
          <button type="submit" class="btn btn-primary" name="confirm" value="yes">Confirm activation</button>
        {{{ else }}}
          <label for="mpn-code" class="form-label">Enter the activation code displayed in Mini Panel</label>
          <input id="mpn-code" name="code" required pattern="[a-f0-9]{32}" maxlength="32" autocomplete="off" class="form-control font-monospace">
          <button type="submit" class="btn btn-primary">Review server</button>
        {{{ end }}}
      </form>
    {{{ else }}}
      <a class="btn btn-primary" href="{config.relative_path}/login">Sign in</a>
      <a class="btn btn-outline-secondary" href="{config.relative_path}/register">Create account</a>
      <p class="mt-3">After signing in, return to the activation page.</p>
    {{{ end }}}
  {{{ end }}}
</div>
