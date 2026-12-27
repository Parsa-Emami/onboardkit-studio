# Owner and client access

| Route | Purpose | Current access |
| --- | --- | --- |
| [Studio](https://parsa-emami.github.io/onboardkit-studio/) | Create and edit workspaces and prepare updates | Public application shell; workspaces are stored in the browser profile. |
| [Client reader](https://parsa-emami.github.io/onboardkit-studio/client.html) | Open an encrypted `.okit` handoff and draft a response | Public reader; the recipient needs the attachment and its matching unlock key. |

Do not share full Studio backups with clients. They are unencrypted and include all customer data. Do not ask clients for a Studio password: they only need the key for their own update.

## Deploy an owner-only copy

This public repository and its GitHub Pages site do not implement owner sign-in. A JavaScript password screen, a value in local storage, a hidden path, or a password hash bundled in assets cannot restrict access to the publicly served application. GitHub documents [private site publishing for Enterprise Cloud organizations](https://docs.github.com/en/enterprise-cloud@latest/pages/getting-started-with-github-pages/changing-the-visibility-of-your-github-pages-site); it is not a per-route username/password feature for this site.

To keep the client reader public while requiring owner credentials, put a separate Studio copy on an HTTPS host with **server-side access control**. For example, on a cPanel account where [Directory Privacy](https://docs.cpanel.net/cpanel/files/directory-privacy/) is enabled:

1. Choose a separate HTTPS hostname for the Studio. Deploy the static site there, preserving relative paths, with a directory that contains the owner entry point and its assets.
2. Protect that whole directory in the hosting panel. Create a single owner account and set a new unique password directly in the panel, not in chat, source, Git or browser storage. Share neither account nor password.
3. Keep the GitHub Pages client reader link public. In the protected copy, set the reader links and the generated message's reader URL to that public address, so clients are never sent to the protected directory.
4. Verify in a fresh browser profile that unauthenticated requests to the owner page and its protected paths fail, the owner can sign in over HTTPS, and the public reader still opens a test handoff. The GitHub Pages Studio route remains a **public** copy unless hosting is split or that route is replaced separately.
5. Browser storage is scoped to origin. If moving an existing Studio to the private host, export its backup from the old origin, import it after sign-in on the new origin, and verify all workspaces before deleting old local data.

A server-side directory password restricts who can load the private copy. It does not sync, encrypt or migrate the browser's local workspace database. If the true requirement is synchronized private data across browsers, use a separate authenticated service instead.

## Returning feedback

The client may draft feedback in the reader, download a separately encrypted response, and send its unlock key separately. The owner imports it into the selected matching workspace after review. This is not a shared account, a live database, a signed approval or a verified sender identity. Closing/reloading the reader discards drafts. Never store credentials in these records.
