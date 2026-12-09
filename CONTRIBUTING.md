# Contributing

Start with the live demo and a fresh browser profile. Please use fictional data in issues, screenshots and fixtures. For bug reports, include the browser, the steps, and what you expected to see.

Fork the repo, keep your change focused, run `npm test`, and include before/after screenshots for visual changes. Preserve exports, keyboard interactions and the no-network behavior. Avoid external assets or runtime dependencies unless there is a documented reason.

Useful next contributions: browser automation for import/export, a second language, and additional printable layouts. Keep cloud sync and invoicing outside the first version.

When releasing an asset update, bump the `v` query on the changed browser assets in `index.html` and the model import in `src/app.mjs`. Bump the entry module URL when any imported module changes so existing tabs don’t reuse its old module graph.
