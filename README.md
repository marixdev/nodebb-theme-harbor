# Harbor Community

A clean, terminal-inspired NodeBB child theme of **Harmony**, built for the [Mini Panel community](https://forum.mpanel.biz/).

[Hướng dẫn tiếng Việt](README.vi.md)

## Features

- Light/dark modes with readable mobile account menus.
- Language switcher with 14 locales.
- Localized names and descriptions for Mini Panel's twelve standard categories, including headings and breadcrumbs.
- Responsive navigation, project introduction and copyable installation command.
- Bundled JetBrains Mono fonts; no external font CDN required.
- Uses the site's existing logo, users and posts. No category seed or database migration is run.

## Requirements

Tested with **NodeBB 4.16.9**, **Node.js 24** and **Harmony 3.3.15**. Harmony 3.3.15 is an explicit dependency installed by npm. This repository is a theme, not a complete NodeBB installation.

## Install

Back up the NodeBB database, uploads and private configuration first. Run commands as the **NodeBB website/service user** from the NodeBB directory; do not run npm as root.

```sh
cd /path/to/nodebb
npm install --save https://github.com/marixdev/nodebb-theme-harbor.git
./nodebb build
```

In **Admin → Appearance → Themes**, activate **Harbor Community**, rebuild and restart NodeBB.

- Standard NodeBB loader: `./nodebb restart`.
- systemd or a hosting panel: restart the NodeBB application through its service manager. The NodeBB admin restart button may not restart a directly launched process.
- Mini Panel: restart the forum's Node.js application through its website runtime controls. Saving the existing Node version, entry and memory settings can restart the app; keep those values unchanged.

The demo uses `/home/mpnforum/htdocs` and `forum-start.cjs`; these are deployment examples, not required paths. Keep the entry file used by your own service. The theme needs no database password, SMTP password or OAuth secret.

If NodeBB's configuration is outside the application directory, add `--config=/absolute/path/config.json` to NodeBB commands. After activation, check the home page, categories, topics, login, mobile account menus and all 14 languages. Clear browser cache if old CSS remains.

## Fixed revisions and upgrades

Use a reviewed commit to reproduce an exact deployment:

```sh
npm install --save https://github.com/marixdev/nodebb-theme-harbor.git#FULL_COMMIT_SHA
./nodebb build
```

Replace `FULL_COMMIT_SHA` with the desired repository commit, then restart the service. Save the deployment's `package.json` and `package-lock.json` in your own deployment repository. Back up before upgrading. Keep customizations in a fork instead of editing `node_modules`, which npm may overwrite.

## Migration from the old name

The previous private deployment name was `nodebb-theme-mpanel`. Install Harbor Community alongside it, activate the new theme, build and restart. Verify the forum before removing the old package. Theme switching does not move posts or change accounts and category URLs.

## Localization and branding

The switcher saves a guest language cookie and also attempts to save signed-in users' language preference. Supported codes: `en-GB`, `vi`, `zh-CN`, `ja`, `ko`, `de`, `fr`, `es`, `pt-BR`, `id`, `ru`, `tr`, `th`, `fil`. Harbor includes Filipino translations for its own interface and category labels. NodeBB core strings without a Filipino translation use the upstream English fallback.

| Content | Source |
| --- | --- |
| UI/hero strings | `languages/<locale>/mpanel.json` |
| Category names | `category-translations.json` |
| Category descriptions | `category-descriptions.json` |
| Project links/branding | `templates/partials/header/brand.tpl`, `templates/partials/sidebar-left.tpl`, `templates/partials/mpanel/hero.tpl` |

The `mpanel` translation namespace is retained for compatibility; it is unrelated to the package name.

The category dictionaries contain the Mini Panel community's twelve standard categories. Aligned array positions describe the same category in each language. Categories are matched by a known name, **not their numeric ID**. Unknown categories retain their own text. To add translations, add aligned entries to every language in both dictionary files, then redeploy.

Translations apply to public rendered page data and page JSON used by NodeBB navigation. Database names, slugs, URLs and admin edit values stay unchanged. User-written posts, topic titles, database exports and unrelated API/socket consumers are not automatically translated.

## Release notes

The News & Releases archive uses the published `v1.3.9` Mini Panel changelog translations for historical releases. The Harbor archive supplements v1.3.8 in each non-English locale and keeps the existing v1.3.9 pilot. It matches the Mini Panel release topic title in category 1, renders only its first post, and includes the original English text in a disclosure. Other topics and replies keep their stored content. A missing translation falls back to the existing post.

## Rollback

Activate **Harmony** in Admin → Appearance → Themes, rebuild and restart. If the admin page is inaccessible:

```sh
cd /path/to/nodebb
./nodebb reset -t nodebb-theme-harmony
./nodebb build
```

Restart using the service manager that normally runs NodeBB. Add the `--config` option above when using an external config file.

## License

MIT. See [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Built on [NodeBB Harmony](https://github.com/NodeBB/nodebb-theme-harmony). Font licenses remain in `public/fonts/jbmono/`.
