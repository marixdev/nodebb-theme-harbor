<div class="container py-4">
  <h1 class="h3">Disconnect {provider}</h1>
  {{{ if canUnlink }}}
  <p>Confirm your forum password to disconnect this sign-in method.</p>
  <form method="post" action="{action}">
    <input type="hidden" name="_csrf" value="{csrf}">
    <label class="form-label" for="deauth-password">[[user:password]]</label>
    <input id="deauth-password" class="form-control mb-3" type="password" name="password" autocomplete="current-password" required>
    <button class="btn btn-danger" type="submit">Disconnect {provider}</button>
  </form>
  {{{ else }}}
  <p>Set a forum password and make sure password sign-in is enabled before disconnecting {provider}.</p>
  {{{ end }}}
</div>
