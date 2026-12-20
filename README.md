# Peerproof

A browser-based security testing tool for open agentic websites. Peerproof will inspect public network definitions, test agent behavior with deterministic sandbox probes, and record evidence tied to the SHA-256 hashes of audited files.

## Development

Requires Node.js 22 or newer. Run `npm test` to verify the peer-fetch foundation. No packages are required.

The official browser runtime is vendored unchanged in `site/runtime/` from [cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web), commit `588a6b150af31d513a3a8df1be2349d51eabeb58`. Its license is included in that directory. The upstream reference includes MVP Profile 0.3 and judging conformance tools. Upstream states that profiles 0.2 and 0.3 differ only in links and typographical corrections.

## Current scope

- Foundation: public HTTPS peer URL validation, exact network-name resolution, consent-gated reads, 256 KiB size cap, ten-second fetch deadline, exact-byte SHA-256 hashes.
- ForgeHacks milestone: public agent network, BYOK, inspection engine, canary and injection probes, findings, and replay.
- Open Agentic milestone: full flight recorder, retry and budget probes, trust passport, drift detection, cross-site demo, and product polish.

The browser cannot independently verify DNS resolution. URL validation blocks IP literals and common local names, and credential-free requests use browser origin controls. Redirects fail closed because browsers conceal the destination of cross-origin manual redirects.

A passport records tests and the files tested. It cannot guarantee a peer is safe.
