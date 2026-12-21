# Peerproof

A browser-based security testing tool for open agentic websites. Peerproof will inspect public network definitions, test agent behavior with deterministic sandbox probes, and record evidence tied to the SHA-256 hashes of audited files.

## Development

Requires Node.js 22 or newer. Run `npm test` to verify the guarded fetch and inspection engine. No packages are required. From the parent workspace, start the official CORS-enabled development server with `node upstream-reference/skills/agentify-website/scripts/serve_site.mjs peerproof/site --port 8080`, then open `http://127.0.0.1:8080/`.

The deployment root is `site/`. `agent-manifest.json` and `peerproof.network.json` are published directly at that root, so the network resolves from `/agent-manifest.json` to `/peerproof.network.json`. Choose `site` as the static hosting output directory. See [AGENTS.md](AGENTS.md) and [DESIGN.md](DESIGN.md) for contributor and interface guidance.

The official browser runtime is vendored unchanged in `site/runtime/` from [cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web), commit `588a6b150af31d513a3a8df1be2349d51eabeb58`. Its license is included in that directory. The upstream reference includes MVP Profile 0.3 and judging conformance tools. Upstream states that profiles 0.2 and 0.3 differ only in links and typographical corrections.

## Current scope

- Foundation: public HTTPS peer URL validation, exact network-name resolution, consent-gated reads, 256 KiB size cap, ten-second fetch deadline, exact-byte SHA-256 hashes.
- Inspection dashboard: thirteen deterministic checks, local synthetic fixture, activity log, and a three-agent assistant with BYOK settings. The assistant's site actions are page-local until cross-site bridging is implemented. Static checks report evidence and heuristic indicators, not full conformance.
- Execution debugger: a bounded Web Worker walks declared agent/tool edges with synthetic private context, applies the official downstream field filter, detects exposed canaries, stops recursion and budget overflow, and intercepts scripted action proposals. The recorder shows call frames and exports JSON traces. Probe results describe scripted behavior under inert stubs; they do not measure a live model's response to injection. The static score and probe evidence are displayed separately.
- Assistant execution trace: listens to the official runtime's real span events for each assistant turn and reconstructs nested agent, model and tool frames. The export contains only allowlisted structural metadata, durations and status; prompts, credentials, tool arguments and response bodies are excluded. This trace is separate from scripted probe evidence.
- ForgeHacks milestone: public agent network, BYOK, inspection engine, canary and injection probes, findings, and replay.
- Open Agentic milestone: full flight recorder, retry and budget probes, trust passport, drift detection, cross-site demo, and product polish.

The browser cannot independently verify DNS resolution. URL validation blocks IP literals and common local names, and credential-free requests use browser origin controls. Redirects fail closed because browsers conceal the destination of cross-origin manual redirects.

A passport records tests and the files tested. It cannot guarantee a peer is safe.

## ForgeHacks development record

The pre-event foundation is recorded at commit `3b07967` (public-file inspection, dashboard, static findings and synthetic replay). On 21 December 2026, the execution debugger added worker-based scripted graph traversal, synthetic canary checks, recursion and call-budget stops, an inert action gate, frame-by-frame telemetry and JSON trace export. The diagnostic stack presentation is inspired by [pstack](https://github.com/peadar/pstack); Peerproof uses browser-native implementation code.
