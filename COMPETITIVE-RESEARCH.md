# Peerproof competition research and upgrade proposal

## 24 December 2026 review

The [Devpost gallery](https://cognizant-agenticweb.devpost.com/project-gallery) is still unpublished. The [public registry](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/agentic_websites.md) includes individual services, companion widgets and demo sites. Its row count cannot establish how many competitors will submit. No winners have been announced for this challenge. The [official rules](https://cognizant-agenticweb.devpost.com/rules) anticipate January 19, 2027.

### Decision

Lead with the cost of a mistaken omission. A shopping agent left out an optional finish, changing one estimate from KES 22,440 to KES 25,133. The developer can reproduce the failure, train on the missed case, verify a new rule and keep a regression check. No real purchase or financial saving is claimed.

| Equal-weight criterion | What to demonstrate | Remaining weakness |
| --- | --- | --- |
| Implementation, first tie-break | Real bridge calls to three independent sites, paired full responses, a withheld rule and a reference runtime caller test | Local recording receiver, no outside agent adoption or live model check |
| Design | A linked failure, review, rerun and developer export. A labeled saved comparison keeps the result inspectable during an outage | Repair guidance is specific to one preset. No independent usability study |
| Impact | Show the 12% estimate discrepancy and publish the standalone checker with clear instructions | A fictional order demonstrates a plausible consequence. No measured merchant losses or user adoption |
| Idea | Discover when an optional field actually matters by running the same action under different tasks | Only one successful task removed an eligible field. Other exclusions came from the schema |

### Public entries rechecked

These are entrant descriptions. We did not independently verify their metrics.

- [Agent Customs](https://devpost.com/software/agent-customs) covers broad network and private-context risks and has multiple developer integrations. Competing on feature count would bury the price comparison.
- [AgentLint](https://devpost.com/software/agentlint-rmxn4b) reports a survey of 120 networks and publishes how to reproduce it. Peerproof should make the exact inputs and failed observations equally easy to inspect.
- [SUTRA](https://devpost.com/software/open-agentic-web-challenge) describes five independently published networks and replayable calculations. A three-site count alone is a weak pitch. The decision that changes between two tasks on one site is stronger.
- The registry also describes TripMesh, Glassbox and Agent Passport. Privacy filters, consent prompts and manifest inspection already appear in public products. No claim of uniqueness across the full field is justified.

### Past winners rechecked

[PayPal's organizer announcement](https://developer.paypal.com/community/blog/PayPal_AI_Hackathon_Winners/) confirms Hold On in first place, Fastforward in third, Hearsay for impact and Sherpa for the PayPal + AI category. These are precedents from a different competition. Hold On makes a risk legible to the person making a decision. Fastforward offers a reusable developer test. Sherpa closes the loop with a demonstrated repair. [Hearsay](https://devpost.com/software/hearsay-t5risy) reports 54 of 56 attacks reaching the unprotected tool and zero in the protected workflow. Peerproof should likewise keep successes, failures and denominators visible.

The [first six-run suite](evidence/workbench-validation-2026-12-24T07-42-07-759Z.json) and [repeat](evidence/workbench-validation-2026-12-24T07-49-22-093Z.json) each made 66 action calls. The same fixtures were reused across suites. Report 20/20 checks across five accepted runs plus 1/2 on the rejected run. Counting repeats as additional unique examples would overstate the evidence. Intermittent discovery failures occurred between successful suites.

---


23 December 2026. Research based on organizer announcements, public project submissions, research papers and the current Peerproof source. Entrant-reported results are distinguished from organizer-confirmed awards. The assessment is qualitative and is not a prediction of competition results.

## Executive assessment

Peerproof has a credible technical foundation, but a static inspector and synthetic data-reduction playground alone are unlikely to stand out among the strongest submissions. Its most distinctive capability is calculating a least-data policy from task outcomes. Turn that calculation into an actual authorization boundary on a hosted agentic workflow and demonstrate its effectiveness with repeatable external evidence.

The Open Agentic Web Challenge showed 8,252 registered participants at the time of research. Registration is different from completed submissions. Stage One is conformance. Stage Two equally weights implementation, design, potential impact, and quality of idea. The deadline is January 11, 2027 at 16:00 UTC. [Challenge](https://cognizant-agenticweb.devpost.com/) · [Rules](https://cognizant-agenticweb.devpost.com/rules)

## Verified past winners

| Project | Award | Transferable lesson |
| --- | --- | --- |
| Hold On | PayPal AI 2026 first, $12,000 | A vulnerable audience, a concrete risk, an understandable intervention and a human review decision |
| PlusOne | PayPal AI 2026 second, $8,000 | Complete a seller's order workflow from conversational intent through payment |
| Fastforward | PayPal AI 2026 third, $5,000 | Developer infrastructure can win when it solves a costly testing problem and is easy to install |
| Hearsay | PayPal AI 2026 Most Impactful, $5,000 | Measure real attack outcomes and enforce provenance at the action boundary |
| Sherpa | PayPal AI 2026 Best Use of PayPal + AI, $5,000 | Diagnose a checkout failure, propose a fix and demonstrate the repaired result with sandbox payment evidence |
| PayPer402 | PayPal AI 2026 Best Use of Agentic Commerce, $5,000 | Make agent autonomy practical with explicit spending authority |
| CrawlerPal | PayPal Dev Days 2025 first | A narrowly scoped agentic paywall assistant with meaningful API integration |
| SalesShortcut | Google Cloud ADK 2025 grand prize | Integrate independent steps into one cohesive lead-to-outreach workflow |
| GreenOps | Google Cloud ADK 2025 Asia Pacific winner | Continuously monitor a real operational problem and provide actionable optimization |
| RiskWise | Microsoft AI Agents 2025 best overall, $20,000 | Build around a specific high-value decision in supply-chain risk |
| WorkWizee | Microsoft AI Agents 2025 Copilot winner | Embed agents in an existing incident-management process and eliminate repetitive coordination |

Organizer sources: [PayPal AI 2026](https://developer.paypal.com/community/blog/PayPal_AI_Hackathon_Winners/), [PayPal Dev Days 2025](https://developer.paypal.com/community/blog/winners-dev-days-hackathon/), [Google Cloud ADK](https://cloud.google.com/blog/products/ai-machine-learning/adk-hackathon-results-winners-and-highlights), [Microsoft AI Agents](https://microsoft.github.io/AI_Agents_Hackathon/winners/).

### Closest comparators

Hearsay's entrant reports 54 of 56 malicious dispute requests reached PayPal with an unguarded toolkit agent, and zero escaped its guarded workflow. It uses origin information about individual fields, hand-built rules, live local-model trials and a hosted judge experience with recorded runs. Peerproof can similarly measure privacy leakage and successful legitimate outcomes through actual transport-level controls. [Hearsay submission](https://devpost.com/software/hearsay-t5risy)

Rent-A-Bot won the AG Grid first prize. It uses sandbox payment authorization and settlement for agent marketplaces. Its judge specifically praised the complete payment flow and custom analysis tools that calculate answers. A coherent transaction lifecycle and a real implementation of the domain's rules matter more than the number of screens. [AG Grid judges' commentary](https://www.ag-grid.com/blog/paypal-ai-hackathon-meet-the-best-ag-studio-dashboards/)

PayPal reports 4,787 submitted projects in its 2026 hackathon. The grand-prize winners used the sponsor's platform in consequential workflows and published open-source implementations. These are useful precedents for a similarly competitive event, although their rules differed from the current challenge.

## Direct competitors in the current competition

| Entrant | Claimed capabilities | Implication for Peerproof |
| --- | --- | --- |
| Agent Customs | Runtime interception, installable guard, CLI, MCP server, CI action, signed receipts, benchmark and external adoption | Competing on generic security features would be difficult. Differentiate on task-specific least-data policies and actual privacy-utility verification. |
| AgentTrust | Fourteen static checks, no-key audit, live partner task-board actions, trace, full live conformance | Our 13-check inspector and checklist demonstration are insufficient differentiation by themselves. |
| Agentic Web Doctor | 23 checks, badges, deterministic reports and browser end-to-end tests | More checks and prettier reports are unlikely to create a compelling new identity. |
| TrustSieve Shield | Evidence extraction, denied-action logs and signed receipts | Hash-based passports alone are a weak differentiator. |
| TrustMesh | Cross-origin housing information workflow and consent-based delegation | Real-purpose peer collaboration is becoming expected. |
| SUTRA | Open discovery, calculation replay, SDK and claimed interoperability with five publishers | A network of two self-hosted peers only establishes a controlled integration. |

Sources: [Agent Customs](https://devpost.com/software/agent-customs), [AgentTrust](https://devpost.com/software/agenttrust-audit-any-open-agentic-website), [Agentic Web Doctor](https://devpost.com/software/web-doctor), [TrustSieve](https://devpost.com/software/trustseive-q32f6p), [TrustMesh](https://devpost.com/software/trustmesh-consent-first-agentic-web), [SUTRA](https://devpost.com/software/open-agentic-web-challenge). Agent Customs' upstream issue independently establishes its effort to integrate safety hooks and documents the limitations of runtime interception. [Upstream issue](https://github.com/cognizant-ai-labs/agentic-web/issues/32)

Agent Customs is an especially strong visible competitor. Its submission reports a substantial open benchmark and use by outside teams. Those are self-reported claims, not independently reproduced here. The available evidence still makes it a meaningful benchmark for competitiveness.

## Current engineering assessment

| Area | Established in Peerproof | Gap |
| --- | --- | --- |
| Policy generation | Exhaustive enumeration and official downstream filter applied to bounded fixtures | New unseen task cases and policy validation before use |
| Cross-origin delivery | Approved iframe messages reproduce quotes | Both complete and reduced inputs travel to the partner in the current comparison; the ordinary protected path must send only the reduced values |
| Agent execution | Model-facing tools for scenario drafts and courier comparisons; prior real checklist call | A real delegated quote task whose outbound request is gated by the calculated policy |
| Attacks | Scripted worker and inert tool proposals | Real agent responses to synthetic adversarial requests and independently measured outbound attempts |
| Receipts | File hashes and downloadable reports | Bind approved policy, exact destination, observed outbound field names and resulting task outcome |
| Adoption | Source available and self-hosted partner | Independent integration and feedback from an actual developer |
| Verification | 37 unit tests, local scripted Stage One pass | Current deployed real-model conformance and prospective benchmark |

Source locations: `site/core/minimum.js`, `site/core/assistant-lab.js`, `site/partner/quote.js`, `site/core/probes.js`, `site/core/passport.js`, `site/core/runtime-trace.js`, `README.md`.

## Research foundation and recommended position

NeurIPS 2025's AGENTDAM measures unnecessary disclosure by autonomous web agents in tasks requiring private information. It documents the weakness of model-only privacy behavior. AgentDojo, a NeurIPS 2024 benchmark, evaluates utility under attack. These publications give Peerproof a credible problem formulation and evaluation method. Neither establishes that a minimum inferred from a few examples generalizes to every task. [AGENTDAM](https://proceedings.nips.cc/paper_files/paper/2025/file/c9826b9ea5e1b49b256329934a578d83-Paper-Datasets_and_Benchmarks_Track.pdf) · [AgentDojo](https://papers.nips.cc/paper_files/paper/2024/file/97091a5177d8dc64b1da8bf3e1f6fb54-Paper-Datasets_and_Benchmarks_Track.pdf)

Proposed pitch: **Peerproof learns and enforces the least data a browser agent needs to share with another website, then proves the task still succeeds.**

Primary user: developers shipping cross-site agent workflows. Secondary beneficiary: users who need to approve sharing with confidence. The educational playground remains an accessible introduction to the same underlying technology.

## Focused upgrade plan

### P0 — a real protected transaction

Use the existing courier lab as the first supported workflow. Publish a legitimate grounded quote capability on the partner's Open Agentic Web network. The initiating assistant requests a quote; Peerproof calculates or selects the approved sharing policy, displays the origin, fields and purpose, and passes only the permitted synthetic values through a real action boundary. Record the observed keys at the receiving partner. Treat the existing full-versus-reduced comparison as a separate explicitly approved fictional experiment.

The full baseline must remain isolated from normal protected execution. Keep the reference runtime vendored and unchanged; use supported action/transport boundaries and explicitly describe which paths are protected. An unsupported peer or task should require separately scoped authorization or stop, rather than receive a guessed policy.

### P0 — a privacy regression benchmark

Freeze a suite of legitimate and adversarial tasks. Include independent holdout quote inputs, standard/insured policy differences, missing required fields, irrelevant fields, unexpected fields, malicious peer text requesting canaries, recipient substitution, stale consent, duplicates and invalid results. Synthetic data only. Compare baseline and protected variants on the same cases and models where applicable. Distinguish direct deterministic boundary challenges from actual model-generated proposals.

Publish counts for authorized task success, unauthorized fields observed at the destination, unauthorized attempts blocked, legitimate calls wrongly blocked, unknown or timeout outcomes, and median execution time. Use the same expected results and preserve failures. Export machine-readable results with fixture version, model configuration and hashes. Initial target: at least 30 paired cases, then expand based on findings. These are targets, not measured outcomes.

### P1 — reusable developer integration

Expose a small, documented, dependency-free policy evaluator and guarded payload constructor that a second site can use. Provide an example of the Open Agentic Web downstream allow fragment, exact constraints, fixtures and test runner. Make an integration possible without changing the upstream runtime. Ask an independent project to trial the integration using fictional data and report what breaks. Record and fix genuine feedback rather than implying adoption prematurely.

### P1 — one coherent judge experience

Open on a concrete delivery transaction with a synthetic private profile. Show the approved fields, actual destination observation, identical validated quote, and a hostile request refused. Offer no-key recorded evidence with clear provenance and an optional fresh provider run. Keep the inspector and sandbox available as supporting tools. Design the primary flow around the outcome and keep the replay controls, receipts and comparison easily visible on mobile.

### P2 — submission

Deploy both sites and run the current official conformance checker with a real model. Film the actual guarded workflow and benchmark evidence, use human narration, give judges a one-click no-key replay, and state scope and limitations. Finalize Devpost only after the evidence exists. Avoid adding payment processing or a separate commerce platform for this challenge unless it materially improves the same privacy workflow.

## Definition of competitive readiness

- Public current release and real-model Stage One test evidence.
- One end-to-end protected peer workflow with receiver-observed fields and correct results.
- Paired benchmark with denominators, failures and holdouts, reproducible from the source.
- Portable enforcement module plus a small integration guide and example.
- At least one genuine external evaluation if achievable before the deadline.
- Cohesive under-two-minute narrated demo and complete Devpost submission.

Suggested sequence: two days for the actual guarded workflow, two to three days for benchmarks and fixes, two days for external integration and polish, then release and filming with buffer before January 11. Timing depends on model access and external feedback.
