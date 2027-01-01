# Product landing page on NodeBB

The original Mini Panel splash page was imported from mpn-web revision
`f597b7060e67d1f2f16871644e856d19468bd540`. This directory contains the reviewed,
committed presentation data for all 14 locales. The original palette, responsive
layouts, product facts, features, screenshot gallery, architecture, compatibility,
CTAs and sponsor are preserved. No Astro/Starlight runtime, Google Fonts request,
or access to the old website repo is required.

The NodeBB theme provides the normal `/landing` and `/api/landing` page routes.
Use the existing language and theme controls; landing links are local
(`/categories` for forum, `/docs/:locale/...` for docs). Screenshots are served by
the documentation module's verified snapshot; deploy the new snapshot first.
The installation command still uses the existing separately served install.sh;
do not serve or modify it using NodeBB's upload directories.

For staging, install the theme and docs plugin, build the independent docs snapshot
from marixdev/mpn-docs plus mini-panel, configure MPN_DOCS_SNAPSHOT, rebuild NodeBB,
then visit /landing and /landing?lang=vi. To switch the root route after testing:
ACP > Settings > General > Home page route > Custom > landing. Keep /categories
as the community entry. Roll back by selecting categories again. Check the forum
and all 14 language routes, mobile/desktop, login, docs, image loading, copy,
keyboard gallery access, reverse-proxy routing and former website URL redirects
before making the domain migration. No production config changes are in this branch.

`scripts/import-landing.mjs` is the historical one-time conversion tool; future
landing edits belong here, not in mpn-web. The generator expects the docs plugin's
YAML dependency installed and Node.js 24. Runtime data are trusted theme files;
no user input is rendered as raw markup.
