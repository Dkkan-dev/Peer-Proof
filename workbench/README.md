# Live sharing-policy compiler

This is the rebuilt, independent-site workbench. The older courier playground remains in the existing site directory.

## Run the new workbench

From the Peerproof repository root:

1. Run `node scripts/build-workbench.mjs` and note its output directory under `dist/`.
2. Run the official upstream builder on that directory's `peerproof.hocon` with `--manifest <directory>/agent-manifest.json`.
3. Serve the built directory using the upstream `serve_site.mjs` development server.

Public preview: https://policy-workbench.peerproof-dkkan.pages.dev/

Choose a public preset or enter a specific public Open Agentic Web site root. Approve manifest and action-catalog discovery. Select a read-only action, enter synthetic training and holdout fixtures, review the destination and run the compiler. No model key is needed for the live tests. The optional assistant can explain completed results if a model is connected.

The compiler compares the complete structured responses against full-input baselines. It enumerates field subsets in increasing size, rejects schema-invalid subsets locally, calls valid candidates through the reference ActionBridgeClient and verifies its smallest matching candidate against unseen holdout inputs. The generated rule uses the reference runtime's downstream sly_data syntax. An unresolved trial or holdout failure prevents export of a purportedly validated rule.

The published action schema defines eligible remote arguments. Other fixture fields are held back locally. The workbench uses synthetic data and deliberately excludes irreversible and write actions. A destination's declared read-only status is not an independently verified security guarantee.

The December 23 preview predates the guided repairs. Build locally to test the price, sampling and GPU examples. See the repository README for live verification, offline replay and agent integration instructions.
