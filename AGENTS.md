# Peerproof contributor instructions

## Project layout

- `site/` is the static website and deployment root. Keep `agent-manifest.json`, `peerproof.network.json`, and `links.json` at its top level, alongside `index.html`.
- `site/peerproof.hocon` is the editable agent network source. Generate `peerproof.network.json` with the official upstream builder and validate it before committing.
- Preserve the vendored `site/runtime/` unchanged. Implement Peerproof behavior in `site/core/`, `site/site-actions.js`, and `site/site.js`.
- `tests/` contains Node tests. The existing static HTML, CSS, and ES module setup needs no package installation or frontend framework.

## Interface and evidence

- Follow [DESIGN.md](DESIGN.md) for layout, responsive behavior, and interaction patterns.
- Keep **Replay Demo (No Key)** available on the audit workspace. Its local fixture must run without model credentials, external requests, or approval dialogs. Clearly label its results as a demo.
- Render untrusted peer text with DOM text APIs. Scores, findings, and evidence must come from the deterministic inspection engine.
- Request consent before contacting a new peer origin, omit credentials, and preserve the existing timeout, size, and redirect safeguards.

## Verification and Git

- Run `npm test`. From the parent workspace, use the official builder with `--check` and serve `peerproof/site` through the upstream CORS-enabled development server.
- Check desktop and mobile widths, keyboard focus, replay, filtering, consent, loading, and error states whenever the audit UI changes.
- Keep local commits attributed to the user's configured Git identity. GitHub pushes are performed by the user.
