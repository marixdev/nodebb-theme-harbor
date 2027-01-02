<div class="container py-4">
  <div class="d-flex align-items-center justify-content-between mb-4"><h1>My Servers</h1><a class="btn btn-primary" href="{config.relative_path}/activate">Activate server</a></div>
  {{{ if unavailable }}}<div class="alert alert-warning">Activation is temporarily unavailable.</div>{{{ end }}}
  <p class="text-secondary">Your activation keys remain valid offline. Disconnecting a device only removes its access to account-linked support.</p>
  <div class="row g-3">
    {{{ each servers }}}
      <div class="col-12 col-md-6 col-lg-4"><div class="card card-body gap-2">
        <h2 class="h5">{servers.os}</h2>
        <p class="text-secondary mb-0">{servers.masked}</p>
        <div><span class="small text-secondary">CD-Key</span><p class="font-monospace mb-0">{servers.cdKey}</p></div>
        {{{ if servers.connected }}}
          <span class="badge text-bg-success align-self-start">Connected</span>
          <form method="post" action="{config.relative_path}/my-servers/revoke">
            <input type="hidden" name="_csrf" value="{csrf}">
            <input type="hidden" name="id" value="{servers.id}">
            <button class="btn btn-sm btn-outline-danger" type="submit">Disconnect support access</button>
          </form>
        {{{ else }}}
          <span class="text-secondary">Support access disconnected</span>
        {{{ end }}}
      </div></div>
    {{{ end }}}
  </div>
  {{{ if !servers.length }}}<p class="text-secondary">No servers linked to your account yet.</p>{{{ end }}}
</div>
