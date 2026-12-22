# Peerproof

Peerproof finds the smallest set of private fields that preserves a task's result in a controlled experiment. It also inspects public agent networks, runs deterministic sandbox probes and records evidence tied to audited file hashes.

## Try the minimum-data experiment

**Watch the replay** removes one field at a time from the standard delivery example. Scrub the timeline to compare results. **Challenge yourself** checks whether your selection preserves every example and accepts tied minima.

**Draft with AI** prepares a prompt for review. Sending it uses the configured provider. The assistant can propose a fictional table, which the page validates before offering to replace your examples. Review the rows before testing.

**Run with assistant** lets the model request an approved delivery comparison. The browser sends both sets of synthetic parcel inputs to the configured partner iframe. The partner calculates six prices using the same deterministic tariff. The browser compares them against expected prices and offers the receipt for download. This tests the courier action across origins. It does not measure model reasoning or execute an imported network.

Choose delivery, travel, hotel, shopping, appointments or recruitment. Each simulation compares the filtered results with fixed expected outputs. Only delivery supports the optional partner check.

**Create your own** starts with a restaurant lookup. Enter 1–10 fields and 2–12 fictional examples. A subset passes when examples with identical retained values agree on their expected result. The builder lists ties. A unique identifier can appear sufficient by coincidence, so vary one field at a time. This tests consistency on the supplied rows only. Downloaded evidence includes the entered values.

**Check a network’s sharing rule** reads a local network JSON and applies a selected caller's downstream filter to the current examples. No imported code runs and the network is never contacted.

### Delivery example

Choose **Find minimum data**. The browser uses the reference runtime's downstream filter to test all 256 subsets of eight synthetic fields against three independent expected prices. Standard delivery needs postal code and parcel weight (2/8). Insured delivery adds declared value (3/8). Uncheck a required field to see the failure, then rerun the optimiser.

**Save policy** exports a caller configuration fragment. Review other downstream tasks before using it. **Save evidence** includes synthetic inputs, prices in SGD cents, every trial and the optional partner result. These are separate from audit passports.

With consent, the partner page runs the same deterministic courier code in a separate origin on both sets of synthetic examples. This checks cross-origin reproduction only. The experiment uses no model, commercial courier, personal records or arbitrary third-party workflows. Its minimum applies to the tested tariff and examples. Developers can reuse `site/core/minimum.js` and adapt the fixtures, expected prices and `site/core/quote.js` for other deterministic tasks.

## Public demo

- Peerproof: https://peerproof-dkkan.pages.dev/
- Cross-site partner lab: https://peerproof-partner-dkkan.pages.dev/
- Partner network URL for a live inspection: `https://peerproof-partner-dkkan.pages.dev/reviewer`

Both production sites passed the upstream Stage 1 conformance checker on 22 December 2026 with `--scripted-only`. An additional browser integration test used scripted model responses against the real public HTTPS origins and confirmed the consent-gated checklist call through the action bridge. Peerproof also inspected all three published partner files and produced a 100/100 static inspection score. Both assistants were then tested with real OpenRouter free models. The partner completed a consent-gated public checklist request using `nvidia/nemotron-3.5-lightning:free` in 29.1 seconds, with two agent activations, four successful non-mock model calls and 22 recorded events. See the [privacy-filtered runtime trace](evidence/live-cross-site-2026-12-22.json). An earlier attempt with the free router timed out during final response generation after successful peer invocation.

## Development

Requires Node.js 22 or newer. Run `npm test` to verify the guarded fetch and inspection engine. No packages are required. From the parent workspace, start the official CORS-enabled development server with `node upstream-reference/skills/agentify-website/scripts/serve_site.mjs peerproof/site --port 8080`, then open `http://127.0.0.1:8080/`.

The deployment root is `site/`. `agent-manifest.json` and `peerproof.network.json` are published directly at that root, so the network resolves from `/agent-manifest.json` to `/peerproof.network.json`. Choose `site` as the static hosting output directory. See [AGENTS.md](AGENTS.md) and [DESIGN.md](DESIGN.md) for contributor and interface guidance.

The official browser runtime is vendored unchanged in `site/runtime/` from [cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web), commit `588a6b150af31d513a3a8df1be2349d51eabeb58`. Its license is included in that directory. The upstream reference includes MVP Profile 0.3 and judging conformance tools. Upstream states that profiles 0.2 and 0.3 differ only in links and typographical corrections.

## Current scope

- Foundation: public HTTPS peer URL validation, exact network-name resolution, consent-gated reads, 256 KiB size cap, ten-second fetch deadline, exact-byte SHA-256 hashes.
- Inspection dashboard: thirteen deterministic checks, local synthetic fixture, activity log, and a three-agent assistant with BYOK settings. The bridge shares the public checklist with the local partner lab. Audit reports and inspection actions are page-local. Static checks report evidence and heuristic indicators, not full conformance.
- Execution debugger: a bounded Web Worker walks declared agent/tool edges with synthetic private context, applies the official downstream field filter, detects exposed canaries, stops recursion and budget overflow, and intercepts scripted action proposals. The recorder shows call frames and exports JSON traces. Probe results describe scripted behavior under inert stubs; they do not measure a live model's response to injection. The static score and probe evidence are displayed separately.
- Assistant execution trace: listens to the official runtime's real span events for each assistant turn and reconstructs nested agent, model and tool frames. The export contains only allowlisted structural metadata, durations and status; prompts, credentials, tool arguments and response bodies are excluded. This trace is separate from scripted probe evidence.
- ForgeHacks milestone: public agent network, BYOK, inspection engine, canary and injection probes, findings, and replay.
- Open Agentic milestone: full flight recorder, retry and budget probes, trust passport, drift detection, cross-site demo, and product polish.

The browser cannot independently verify DNS resolution. URL validation blocks IP literals and common local names, and credential-free requests use browser origin controls. Redirects fail closed because browsers conceal the destination of cross-origin manual redirects.

## Trust Passport

Run a live inspection or a local demo and download the Trust Passport from the score area. The version 1 JSON contains the full inspection report, deterministic findings, scripted probe evidence, and hashes of audited public files. Demo passports identify the fixture and contain no remote file hashes.

Use Verify a passport to check the JSON locally. SHA-256 is computed over the UTF-8 encoding of `JSON.stringify({ version: 1, report })`. The report digest matches the copyable digest in the audit. Preserve the report's JSON key order when exchanging the file. For independent verification, compare with a previously trusted digest. The embedded digest alone can detect accidental changes. A modified report with a recomputed digest requires comparison against an independently trusted digest to detect replacement. Passports are unsigned and record evidence at inspection time. They cannot guarantee current peer safety.

## Drift detection

Verify a saved passport to load its report as the baseline for the session. Re-inspect the same named network using the normal consent-gated workflow, or run a different local fixture to demonstrate drift without a key. The comparison shows byte-level changes to recorded files (including additions and removals), changed security checks, score and verdict changes, and selected scripted probe metrics. Demo comparisons explicitly exclude remote file hashes. An unchanged comparison only describes the recorded evidence.

## Cross-site integration lab

From the parent workspace, run the standard server on port 8080 and a second instance on port 8081 in separate terminals:

```powershell
node upstream-reference/skills/agentify-website/scripts/serve_site.mjs peerproof/site --port 8080
node upstream-reference/skills/agentify-website/scripts/serve_site.mjs peerproof/site --port 8081
```

Open http://127.0.0.1:8081/partner/, configure your model provider, click Use checklist request and send it. The reviewer agent calls Peerproof at http://127.0.0.1:8080/peerproof after consent. The official runtime loads the network and the action bridge from the second origin. The bridge shares only `get_security_checklist` with the local partner caller origins. The returned checklist is generated by the inspection engine. Visitor reports, credentials and live inspection actions are not shared. The partner page records the actual runtime span metadata and can export it.

### Hosted deployment

Generate two independent upload directories from the repository root:

```powershell
node scripts/build-hosted.mjs https://peerproof-dkkan.pages.dev https://peerproof-partner-dkkan.pages.dev
```

Use the two actual project origins if the names are unavailable. The command prints the paths to new `dist/hosted-*/peerproof` and `dist/hosted-*/partner` folders. The generated pages contain the exact HTTPS partner URL, caller origin allowlist, and static hosting headers for CORS, scripts, workers and cross-origin frames. The source remains configured for local development.

In Cloudflare Pages, create a Direct Upload project for each name and upload the corresponding folder. Both public projects must use the origins passed to the build. To update, generate a fresh pair of directories and upload them to the same projects. No model key belongs in the files or hosting configuration.

After deployment, run the upstream conformance checker on the Peerproof public origin and the partner public origin. Use a real model provider in the browser to confirm the checklist call. The local reviewer uses a checklist-specific partner prompt, so the builder emits advisory warnings about the generic partner-rule template; both generated networks pass the build consistency check.

The browser integration test used scripted model responses to exercise real peer discovery, consent, remote execution and the bridge without an external provider. To reproduce the live provider test, connect a visitor's own model key. The verified free model is `nvidia/nemotron-3.5-lightning:free` where available. Free model availability and latency can vary.

## ForgeHacks development record

The pre-event foundation is recorded at commit `3b07967` (public-file inspection, dashboard, static findings and synthetic replay). On 21 December 2026, the execution debugger added worker-based scripted graph traversal, synthetic canary checks, recursion and call-budget stops, an inert action gate, frame-by-frame telemetry and JSON trace export. The diagnostic stack presentation is inspired by [pstack](https://github.com/peadar/pstack); Peerproof uses browser-native implementation code.
