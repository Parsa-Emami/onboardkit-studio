# Operations architecture — 2.1.0 release candidate

## Decision

Keep the dependency-free static distribution and existing encrypted update format. Add a typed local record domain, a shared CRUD UI, and a separate return envelope. No infrastructure provider or customer credentials have been selected; do not simulate access control with client-side roles.

## Responsibilities

| Boundary | Owner | Client |
| --- | --- | --- |
| Workspace, project and six generated templates | Create/read/update/delete workspace; edit project fields, generate drafts | Read approved snapshot |
| Contacts, tasks, milestones, deliverables, invoice records, custom documents | CRUD in selected workspace | Not included automatically |
| Client feedback | Review/import and CRUD local records | CRUD session drafts, explicitly export encrypted response |
| Update history | Append revision, mark sent/undo | Read selected revision |
| Identity, synchronization, access control | Not provided | Not provided |

`records.mjs` validates and transforms record arrays without mutation. `book.mjs` owns v4 directory migration and local backup validation. `record-ui.mjs` receives a storage callback rather than reaching into storage itself. Studio writes use the existing localStorage concurrency check and restore the record list if persistence fails. This is a best-effort single-browser write, not a database transaction across tabs. Reader records are ephemeral. Client responses use a fresh AES-256-GCM key and 96-bit IV per envelope, distinct AAD from the outbound update. A matching workspace/revision and an explicit owner review are required before import; this is not sender authentication. Replay deduplication applies to IDs still present locally, not deleted records. No response is sent automatically.

## Limits and privacy

- 60 workspaces, 120 records per workspace, 20 records per response, 100 retained update history rows, 8 MB directory import limit and 256 KB response limit.
- LocalStorage quota can be lower than the application limit. Keep backups private. v4 directory data is not backward compatible with older writers.
- A shared-origin script or access to the browser profile can read stored owner data. For sensitive work use a dedicated HTTPS owner origin protected by the host. Encrypted files cannot be revoked; keys must travel separately.
- Amounts are non-negative decimal strings with up to two fractional digits and a three-letter currency code; there is no tax, currency conversion, accounting ledger or issued invoice engine.
- Generated documents remain drafts. Custom document records are text, not file storage. The existing checklist and history have their own lifecycle; exported history is intentionally not arbitrarily editable.
- Rename of client/project/studio or pruning a recorded revision may prevent importing a response. Verify manually rather than bypassing the match. An imported response with an existing but edited ID is rejected.

## Release checklist

- [ ] Run `npm test` on Node 22/24, including model, migration, round-trip, cross-workspace isolation and wrong-key tests.
- [ ] Run `test/browser_smoke.py` in Chromium from a localhost static server; verify creation, edit, deletion, reload and response handoff.
- [ ] Independently review at 320, 390, 768 and 1440 px, light/dark theme, keyboard navigation and real Safari/Firefox.
- [ ] Exercise restore from v1/v2/v3 backup, quota failure and two-tab conflict. Never use real customer data in fixtures.
- [ ] After merge, verify exact deployed commit and the public owner/client route; tag and publish the approved version.
- [ ] For a production hosted portal, add an authenticated API, relational schema with tenant membership, server-side object authorization on every mutation, database constraints and transactions, audit history, rate limits, backups/restore, and deployment/security acceptance. Do not claim production privacy before those controls are deployed and tested.
