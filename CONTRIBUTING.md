# Contributing

Use fictional clients and keep backups, handoff attachments and keys out of the repository. Include test steps (and before/after screenshots for UI changes).

- Run `npm test`. This checks template output, isolation, migration, parsing and encrypted handoffs.
- Optional browser smoke: install Python Playwright and its Chromium, serve the repository, then run `python3 test/browser_smoke.py`. Override the server with `ONBOARDKIT_URL`; use a dedicated test origin. Set `DESIGN_SCREENSHOT_DIR` to capture desktop and mobile review images.
- Bump browser asset query versions in both HTML entry points for each release. Preserve static relative paths.
- Add no network vendor, runtime tracker, or data upload to the Pages build.
