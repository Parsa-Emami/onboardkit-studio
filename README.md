# OnboardKit Studio

## Start here

| Who | Open | What it does |
| --- | --- | --- |
| **Workspace owner / مدیر استودیو** | [Open the Studio](https://parsa-emami.github.io/onboardkit-studio/) | Manage workspaces, documents and updates in your browser. This GitHub Pages copy is public and has no sign-in. |
| **Client / مشتری** | [Open a client update](https://parsa-emami.github.io/onboardkit-studio/client.html) | Open an encrypted `.okit` attachment with the matching unlock key sent separately. No account required. |

[Access and private hosting guide](docs/ACCESS.md) · [How to send an update](#studio--client-in-one-pass)

A local-first onboarding Studio for freelancers and small teams. Keep a separate workspace per client or project, turn the same details into six editable drafts, and prepare an update without putting client data on your public site.

## Studio → client, in one pass

1. Open **New workspace**, name the client and project, then fill in **Project**. Use the directory to switch workspaces and the overview to track kickoff.
2. In **Documents**, search, filter, preview, copy, print or download a draft. The six modules are Client contract, Welcome document, Invoice, Client portal, Client questionnaire and Kickoff agenda.
3. In **Client updates**, write a note and select **Review client view**. The preview shows the exact fields the attachment contains. Download the encrypted `.okit` file.
4. Send the attachment and the stable **Client reader** address using your preferred channel. Send that revision’s unlock key **separately**. You can copy a message draft; nothing is sent automatically.
5. If you sent it, select **Mark sent**. This is your manual record, not a delivery or read receipt. Each new revision is a separate file and key. The recipient does not need an account.

The portal’s snapshot includes project name, client, studio, status, goal, scope, deliverables, timeline, next step and your update note. It excludes private notes, billing fields, contact and checklist. Review the included project fields before sharing; never assume a free-text field is safe to share.

## Operations and client feedback (2.1 candidate)

The **Operations** section offers create, read/search, edit and delete for contacts, tasks, milestones, deliverables, invoice records, custom text documents and feedback. Each record belongs to one workspace. Fields, allowed statuses, dates and invoice amounts are validated; a failed storage write does not silently commit record changes. Up to 120 records per workspace. These records do not replace the six generated templates and are not automatically shared.

The client opens an encrypted update and can create, read, edit and delete up to 20 feedback drafts in that page. Download an encrypted response, send its separate key, and have the owner open **Operations → Review response** within the matching workspace. The owner reviews and explicitly imports it. Responses must match the client, project, studio and a retained update revision/timestamp. Reimporting identical existing records is a no-op; conflicting IDs are rejected. Changes to an already imported response are not synchronized. Send a new feedback record for follow-ups. Feedback drafts disappear on reload or close; no client credentials or account are created.

See [architecture and acceptance](docs/OPERATIONS.md) for data ownership, limits, release checks and the requirements for a true hosted portal.

## Data boundaries

- GitHub Pages hosts only the app and its static files. No client data, files, keys, backend credentials, accounts, tracking or uploads.
- Your workspace directory is stored in this browser profile. Anybody with access to the profile or a script on the same origin can read it; avoid storing secrets and use a dedicated origin for real sensitive work. Backups are unencrypted and include private notes. **Do not send your backup to clients.**
- One fresh AES-256-GCM key and 96-bit nonce are generated per encrypted handoff. The unlock key is not saved by the Studio; copy it before closing. The reader decrypts locally and does not persist the file, key or plaintext. Anyone with both can open the file; sender identity is not verified cryptographically, and sent files cannot be revoked.
- No live sync, notifications, email delivery, authentication, e-signing or payment collection. Invoice records are tracking entries only. Encrypted responses protect content in transit as attachments but do not prove sender identity. Documents are drafts, not executed contracts or issued invoices.
- The new directory imports single-workspace v1/v2 data on the same origin. It also imports older JSON backups. Importing a backup replaces the current directory after confirmation. There is no multi-device sync. The Studio supports up to 60 local workspaces and keeps the latest 100 handoffs per workspace. Directory schema v4 migrates v3 without dropping existing workspace fields or history. Older app versions cannot safely open v4 backups.

## Run locally

Requires Node 22+ and Python 3. There are no app dependencies or build steps.

    python3 -m http.server 8080
    npm test

Open `http://localhost:8080`. The reader requires a secure context (HTTPS or localhost). On GitHub, Pages serves the static files from the root of `main`. Keep project snapshots and backups out of the repository.

### Architecture

- `src/model.mjs`: draft templates, checklist, legacy backup schema.
- `src/book.mjs`: workspace directory, migration, scoped client snapshots, version history.
- `src/handoff.mjs`: versioned encrypted update files with explicit data limits and strict reader validation.
- `src/records.mjs` and `src/record-ui.mjs`: validated record domain and shared CRUD interface.
- `src/response.mjs`: separate encrypted client-response protocol and workspace matching.
- `src/app.mjs` and `src/reader.mjs`: separate entry points for workspace authoring and read-only snapshot viewing with editable session feedback.
- `styles.css`: original themes, responsive grid, motion preferences, focused print layouts.

References: [Vercel theme](https://21st.dev/@serafimcloud/themes/vercel) for neutral theme tokens; [Rolling List](https://21st.dev/@daiwiikharihar/components/rolling-list) for checklist motion; [Homarr](https://21st.dev/community/apps/homarr) for dashboard layout; [Papra](https://21st.dev/community/apps/papra) for document search; [Auralis](https://21st.dev/@amanshakya307/components/auralis) for the atmospheric hero, recreated here with lightweight CSS. No code, branding or assets were copied. The four original template types were inspired by [Manoj Pabbireddy’s onboarding reel](https://www.instagram.com/reel/DguCTuzCy3S/).

[Contributing](CONTRIBUTING.md) · [MIT](LICENSE)
