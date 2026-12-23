# Mini Panel Releases for NodeBB

This standalone NodeBB 4.16 plugin publishes stable GitHub releases from `marixdev/mini-panel` and renders the translated changelog for the pinned source commit. It keeps the original English post, its timestamp and replies intact. A missing translation uses English. A release's publication date is recorded in the body. NodeBB records the actual topic creation time.

Install the package from this directory, activate it in NodeBB, build and restart. Add this block to the NodeBB configuration. Use the ID of the forum's dedicated release account and the publication cutoff at which automation takes over.

```json
{
  "miniPanelReleases": {
    "categoryId": 1,
    "authorUid": 3,
    "publishAfter": "2026-12-20T06:51:46Z",
    "poll": true
  }
}
```

The release account needs permission to create topics in the category and must not be subject to the approval queue. Assign a single NodeBB application worker for publication. On the Mini Panel forum, the application's systemd service already runs a single process.

- **Push delivery.** POST `{"tag":"v1.4.0"}` to `/api/v3/plugins/mini-panel-releases/sync` with the release account's NodeBB bearer token. This is suitable for the existing GitHub Actions secret. Repeated requests return the linked topic.
- **GitHub webhook.** Generate a key in **Admin → Plugins → Mini Panel Releases** and copy the one-time value to GitHub. A manually configured `webhookSecret` in the private NodeBB config takes precedence. Subscribe to Releases and post `application/json` to `/mini-panel-releases/github`. The plugin verifies the GitHub signature on the raw request, checks the event and repository, and fetches canonical release data from GitHub.
- **Recovery.** A five-minute poll discovers stable releases at or after `publishAfter` even if push delivery fails. Set `poll: false` to disable it. An optional `githubToken` increases the API rate limit. Anonymous public raw file downloads use no token.
- **Updating a translation after release.** In **Admin → Plugins → Mini Panel Releases**, select an existing release version (newest first) and click **Sync translations**. The plugin resolves the current `main` branch to an immutable commit automatically, extracts only that version's translated changelog sections and preserves existing translations when a locale is missing. No SHA is required. The same operation is available to administrator tokens through the sync endpoint with `{"tag":"v1.4.0","refresh":true}`. The previous optional `commit` property remains supported for explicit administrator overrides. Automatic publication still uses the original release tag.
- **Migrating from Harbor.** For the first start, set `harborArchive` to the absolute path of Harbor's existing `release-translations` directory. The plugin links the 26 matching release topics and imports their translations into NodeBB storage. It never posts historical topics during import. After verification, remove `harborArchive`. Harbor's fallback hook must defer when `releaseLocalizedByPlugin` is set while both implementations are present.

Use `npm test` to check the release parser, fallback rules and idempotent retry behavior. Keep the storage records when rolling back the plugin so that a later upgrade can reuse existing topic links.
