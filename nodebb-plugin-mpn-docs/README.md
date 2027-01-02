# Mini Panel documentation integration (development)

Uses the source of truth in `marixdev/mpn-docs` and the 14 changelogs in `marixdev/mini-panel`. No MDX is evaluated in NodeBB: the build reads Markdown with YAML front matter, converts the known Changelog component to its corresponding source text and imports only tracked screenshot paths. HTML is sanitised at build and render time. The landing-page MDX is deliberately excluded. Source routes and languages remain stable in a generated `legacy` map for later redirects. The plugin shows an English fallback if a translated article is missing, rather than silently changing its language.

## Build and deploy on staging

```sh
npm ci --ignore-scripts
npm test
npm run snapshot -- /path/to/mpn-docs /path/to/mini-panel /path/to/new/snapshot
```

`MPN_DOCS_SNAPSHOT` points to an absolute, deployment-controlled directory or symlink with `manifest.json` and `assets/`. Generate a new directory each time, then atomically update the symlink; keep the previous snapshot available. If validation fails, a running NodeBB instance retains the previous loaded snapshot. Do not make the directory writable by the forum process or public upload handlers. Do not delete old snapshot directories while workers are still serving them. The build never writes installation binaries or release files.

Routes: `/docs`, `/docs/:locale/:section?/:page?`, `/docs-assets/:locale/:name`, `/docs-sitemap.xml`. The grouped documentation navigation follows the original Mini Panel Starlight documentation. The shared Harbor header controls the language of the whole community; direct locale URLs also synchronize the shared preference. Search, responsive navigation, table of contents, code copy controls, previous/next page, and screenshots are integrated. Production runs at domain root (`relative_path` empty); non-root deployments require URL rewrite tests. Link access, SEO hreflang/canonical/redirects, native theme layout and copy controls still require browser-level validation. Existing Astro site remains untouched until verified migration. Its repository is no longer a build dependency.

The Harbor test workflow also builds an actual snapshot against the current source repositories and attaches it as a CI artifact. This is a staging artifact only; automatic deployment on source changes remains a separate release gate.
