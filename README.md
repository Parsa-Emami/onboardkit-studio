# OnboardKit Studio

[Open the live workspace](https://parsa-emami.github.io/onboardkit-studio/) · No account · No install

A local-first onboarding workspace for freelancers and small studios. Enter the project details once, track what’s left before kickoff, and turn those details into six editable drafts.

## Try it in a minute

1. Open the live demo. It starts with a fictional coffee studio project.
2. Open **Project details** and edit the next step.
3. Open **Client portal** to see the change. Download the portal Markdown or use **Print / PDF** so the client can read it outside the app.
4. Open **Documents** to preview any draft, or use **Download full kit** to get all six in one Markdown file.
5. In **Workspace data**, save a JSON backup or start with an empty workspace.

| Document | Use |
| --- | --- |
| Client contract | Review scope, responsibilities and open commercial terms |
| Welcome document | Set expectations for the first days of work |
| Invoice | Prepare a printable draft with lines, dates, currency and total; does not issue an invoice or collect payment |
| Client portal | Preview and export the project handoff; not a hosted private portal |
| Client questionnaire | Ask about goals, constraints, decisions and materials |
| Kickoff agenda | Run a 30-minute kickoff with named outcomes |

Treat documents as editable drafts. Contracts are not signed or legal advice. Review the whole kit before sharing; it includes commercial terms. Share the portal export rather than the JSON backup, which includes private studio notes.

## Run locally

With Node.js 22+ and Python 3 installed:

    python3 -m http.server 8080
    npm test

Open http://localhost:8080. No install step, bundler, external fonts or runtime dependencies. Do not open the HTML directly as a file; serve it over HTTP so browser modules load.

## How it works

- `src/model.mjs`: versioned backup parser, sample workspace, checklist and Markdown generation.
- `src/app.mjs`: browser UI, appearance, downloads and browser storage.
- `styles.css`: responsive bento layout, keyboard focus, reduced motion and portal-only print layout.
- `test/model.test.mjs`: backup validation, export boundaries and static asset checks.
- GitHub Pages serves the static files from `main` at the repository root; `.nojekyll` disables Jekyll processing.

The app doesn’t send project data to a server and has no analytics. Browser storage is not encrypted or synced. A lost or cleared browser profile can lose the workspace, and other pages on the same web origin can access web storage. Use a dedicated origin for real sensitive work, avoid entering secrets, and export backups when needed.

## Inspiration & contributions

An original implementation inspired by [Manoj Pabbireddy’s onboarding-kit reel](https://www.instagram.com/reel/DguCTuzCy3S/) and the layout language of [21st.dev](https://21st.dev/). The first four documents map to the reel (contract, welcome document, invoice, portal); the questionnaire and kickoff agenda are extras. The templates, artwork and UI code in this repository were written for this project; the original files are not included.

A useful first contribution is a reproducible accessibility or browser issue. See [CONTRIBUTING.md](CONTRIBUTING.md). The [MIT license](LICENSE) applies to this repository.
