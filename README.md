# Peerproof

Peerproof tests which fields a public Open Agentic Web action needs to preserve a task's result. It produces a downstream sharing rule only when the smallest matching training subset also preserves every verification response.

Choose a task, approve discovery, review the fictional inputs and approve the live test. No model key is needed. The optional assistant can explain the latest report.

[Open Peerproof](https://peerproof-dkkan.pages.dev/) · [Explore three recorded comparisons](https://peerproof-dkkan.pages.dev/#examples) · [Download the rule checker](https://peerproof-dkkan.pages.dev/check-rule.mjs)

## Production verification on 24 December 2026

The [production browser suite](evidence/workbench-validation-2026-12-24T08-25-36-483Z.json) and [production caller checks](evidence/caller-reuse-2026-12-24T08-25-39-606Z.json) covered five independent sites. Seven of ten compiler runs preserved all 28 of their verification responses. Three other runs each changed one response and withheld their rules. Two scripted caller configurations used the repaired rules for four additional inputs. All four filtered calls matched the full responses. These checks made 130 compiler calls and eight additional calls for the four paired comparisons. All inputs were fictional.

[Stage 1 initially timed out](evidence/stage1-production-2026-12-24-initial.txt) waiting for the assistant's request. Both [the retry](evidence/stage1-production-2026-12-24-retry.txt) and [confirmation](evidence/stage1-production-2026-12-24-confirmed.txt) passed on the same deployment. Responses were scripted. Live model inference and third-party adoption remain unverified.

## What changed when we omitted finish?

On The Olan, a bronze railing estimate stayed the same without a finish. A mill estimate changed. A rule trained only on bronze failed when we introduced mill at verification time. Peerproof withheld the rule.

| Task | Supplied action fields | Verified fields | Fresh matches | Calls |
| --- | ---: | ---: | ---: | ---: |
| Olan bronze | 4 | 3 | 4/4 | 12 |
| Olan mill | 4 | 4 | 4/4 | 12 |
| GuardRail CI savings | 3 | 3 | 4/4 | 10 |
| Dalbit Express delivery | 5 | 5 | 4/4 | 10 |
| Olan mixed finishes | 4 | Withheld | 1/2 | 8 |
| Olan revised mixed task | 4 | 4 | 4/4 | 14 |

[Browser evidence from 24 December](evidence/workbench-validation-2026-12-24T07-42-07-759Z.json) includes the inputs, responses, trial decisions and rule display state. A locally served browser called three independent HTTPS sites with scripted consent. The 66 calls exclude discovery and screenshot setup. The name, email and phone were outside each schema and never entered action arguments. In this first suite, only the bronze run demonstrated removal of an additional eligible field in a verified rule.

## Independent validation beyond pricing

Choose **Check a sampling plan** or **Size a GPU for multiple requests**. Review the mixed inputs and approve the test. When the result changes, select **Review a revised test**. The failed example moves into training and four previously unused inputs replace the original verification records.

| Site and task | Action fields supplied | Verified rule | Verification |
| --- | ---: | --- | ---: |
| LotGate Oracle, standard | 4 | p1, p2 | 4/4 |
| LotGate Oracle, stricter limit | 4 | p1, p2, beta | 4/4 |
| LotGate Oracle, mixed | 4 | Withheld | 3/4 |
| ModelSpec Atlas, single request | 3 | modelId | 4/4 |
| ModelSpec Atlas, four requests | 3 | modelId, concurrency | 4/4 |
| ModelSpec Atlas, mixed | 3 | Withheld | 3/4 |
| Promise Math, tolerance | 4 | Baseline stopped | No comparison |

The [extended suite](evidence/extended-2026-12-24T07-57-13-012Z.json) made 84 action calls. These are fictional settings, not measurements of actual hardware or inspection performance. In the mixed cases, omitting the tighter risk limit changed the reported sample count from 74 to 54. Omitting concurrency changed the memory estimate from 55.97 GB to 47.37 GB. These are task settings. Email and customer reference were excluded by schema in every case. Promise Math returned a valid negative answer to a consistency check. The compiler conservatively treats any top-level ok=false as unsuccessful and stopped after four full calls. That case does not demonstrate a failed omission.

The [browser repair and handoff](evidence/caller-reuse-2026-12-24T07-59-18-835Z.json) repeated both mixed cases, then retained beta and concurrency while still omitting alpha and kvQuant. All eight new verification comparisons matched. Two scripted caller configurations loaded the UI exports into the reference dispatcher. A local adapter mapped the projected private fields to validated arguments on fresh external bridges. Four additional full-versus-filtered responses matched. This tests live reuse without an outside developer or a model. The run used 24 repeated calls, 40 repair calls and 8 handoff calls. Do not count repeated inputs as additional unique examples.

## Check a rule in continuous integration

On a verified live report, open **Check future runs in CI**. Save the baseline and [download the checker](workbench/check-rule.mjs). Keep the approved baseline under review. Rerun the same task and download the fresh evidence.

```powershell
node check-rule.mjs baseline.json peerproof-live-policy.json
```

Exit code 0 means the destination, action, manifest hash and field set agree, and each reported pair matches. Exit code 1 blocks review failures, including replays. This local check trusts the files and cannot prove their origin, freshness or coverage. It does not check absolute price stability between runs. The full evidence contains fictional contact data. The baseline includes only identifiers, the manifest hash and field names.

## Run locally

Use Node 22 or later. The application uses the vendored runtime unchanged. For building and browser checks, place the challenge reference toolkit alongside this repository as ../upstream-reference. Run from the Peerproof repository in PowerShell.

```powershell
npm test
$build = node scripts/build-workbench.mjs
$builder = "../upstream-reference/skills/agentify-website/scripts/build_network.mjs"
node $builder "$build/peerproof.hocon" --manifest "$build/agent-manifest.json"
node $builder "$build/peerproof.hocon" --manifest "$build/agent-manifest.json" --check
node ../upstream-reference/skills/agentify-website/scripts/serve_site.mjs $build --port 8200
```

Open http://127.0.0.1:8200/ or use another terminal for the checks below. The verifier approves the three listed sites, makes live requests and saves timestamped evidence. Screenshots add setup runs and a cancellation test. Site availability and results can change. Append --replay to the screenshot command for a local run with a recorded Olan fixture. Replay writes no new live evidence.

```powershell
node scripts/verify-workbench.mjs http://127.0.0.1:8200 --screenshots
node ../upstream-reference/conformance/check_site.mjs http://127.0.0.1:8200/ --local-site --scripted-only

# Run the fixed synthetic tests on LotGate Oracle, ModelSpec Atlas and Promise Math
node scripts/verify-extended.mjs standard single strict batch mixedRisk mixedLoad tolerance

# Exercise the UI and dispatcher on LotGate Oracle and ModelSpec Atlas
node scripts/verify-extended.mjs --reuse mixedRisk mixedLoad

# Recheck both saved tasks on demand against the reviewed repair reports
node scripts/verify-extended.mjs --monitor mixedRisk mixedLoad
```

For production, run the following from the same directory. The first command checks the three saved examples in desktop and mobile layouts. The next two contact independent websites with fictional examples and the last runs the official scripted check.

```powershell
node scripts/verify-workbench.mjs https://peerproof-dkkan.pages.dev --library
node scripts/verify-workbench.mjs https://peerproof-dkkan.pages.dev
node scripts/verify-extended.mjs --production --reuse mixedRisk mixedLoad
node ../upstream-reference/conformance/check_site.mjs https://peerproof-dkkan.pages.dev/ --scripted-only
```

The extended commands use scripted consent for the named sites and default to the local build on port 8200. The monitor runs only when invoked. It refuses a changed manifest before sending task inputs and exits nonzero on unavailable sites, changed rules or failed verification. It retests the same fictional inputs and checks full-versus-filtered equality. It does not detect a price change that affects both responses equally.

On 24 December the first [monitor run](evidence/monitor-2026-12-24T08-01-50-130Z.json) could not open either bridge. Separate retries verified [Atlas](evidence/monitor-2026-12-24T08-02-12-756Z.json) and [LotGate](evidence/monitor-2026-12-24T08-04-24-697Z.json) with four matches each. These are repeated checks of the same inputs.

The active source is in [workbench](workbench/) and [live-policy.js](site/core/live-policy.js). Deploy the generated build directory. The earlier courier study remains in site/ for reproducibility.

## Apply an exported rule

1. Run the bronze preset and download the evidence. Review the destination, action, examples, manifest hash, verification pairs and result.policy. Evidence contains the original fictional records, including local fields. Keep it out of downstream messages.
2. Use a dedicated calling agent for this task. Copy the following verified fragment into that caller's tool definition alongside its name and instructions. Preserve any other allow settings and review all downstream destinations that caller can reach.

```json
{ "allow": { "to_downstream": { "sly_data": ["product_id", "width_m", "height_m"] } } }
```

3. Supply the record as private sly_data. Keep message text free of private values. The runtime filters this channel on remote dispatch. Direct action arguments are separate. Build them with filterSlyData(record, allowedDownstreamSly(callerSpec)) from site/runtime/kernel.js and validate against the destination schema before calling.
4. Run `node --test tests/agent-handoff.test.mjs`. The [consumer example](examples/bronze-agent.mjs) uses the actual reference dispatcher and a local recording receiver. It checks the approved task and field list, rejects mill requests and inspects the delivered payload. No independent third-party agent installation or live model inference was tested.
5. Recheck after any task, schema or site change. Treat exports as review material. A verified flag alone cannot authenticate a file.

## Limits

Use fictional data only. Discovery trusts published read and bridge declarations. The live catalogs tested here exposed no excluded entries. Mixed effects and duplicate names are tested locally. Peerproof searches up to six supplied top-level fields with one to four training and one to four verification records, capped at 64 action attempts. It skips schema-invalid candidates, compares complete JSON responses ignoring object key order and stops at the first smallest training match. Holdouts are reserved for verification. A changed response or unresolved comparison prevents a validated rule. Results apply only to the tested examples. Nested values, free text and other data channels need separate review.
