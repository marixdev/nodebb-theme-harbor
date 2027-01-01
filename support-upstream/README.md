# Mini Panel Ticketding fork preparation

Upstream: https://github.com/cloudron-io/nodebb-plugin-ticketding
Pinned upstream commit: `39ce44fa30b8535aba835213d32111e09fc8c588`.
License: AGPL-3.0, upstream attribution and NOTICE must be preserved.

The independent repository requested for Mini Panel support must be created as a GitHub fork before publishing releases. Until that action is available, this staging patch contains only the Mini Panel integration; do not install it as a second copy alongside the upstream plugin. It has not been deployed.

```sh
git clone https://github.com/cloudron-io/nodebb-plugin-ticketding.git
git -C nodebb-plugin-ticketding checkout 39ce44fa30b8535aba835213d32111e09fc8c588
git -C nodebb-plugin-ticketding apply /path/to/mpn-support.patch
cd nodebb-plugin-ticketding
npm test
```

The patch adds the account/activation-scoped support API, explicitly private staff category validation, and tests. Native topic author is the dedicated bridge user rather than the end user to prevent an accidental native topic move by the requester; true account and VPS association are stored separately. The patch surfaces the actual account UID in the staff dashboard and adds a private account support portal; verify both end to end before production. No attachment or automatic diagnostic upload is enabled. See the patched TECHNICAL.md for configuration and release gates.
