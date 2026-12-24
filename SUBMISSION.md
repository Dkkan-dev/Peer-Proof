# Peerproof

## Elevator pitch

Test what another website actually needs for a task. Peerproof turns matching results into a sharing rule and withholds it when a fresh example breaks the rule.

## Inspiration

A railing estimator lists finish as optional. What happens when a shopping agent leaves it out? For a bronze railing, the price stayed the same. For a mill finish, it changed by 2,693 Kenyan shillings. An agent developer needs to know which task a rule can safely cover.

## What it does

Peerproof discovers published read-only actions on Open Agentic Web sites. You approve a destination, review fictional records and choose whether to run the comparison. The browser tests smaller combinations of fields against the original structured response. A candidate must also pass on examples held out of the search. You can download the evidence even when Peerproof withholds the rule.

## How I built it

The browser reads the manifest and connects through the reference ActionBridgeClient. Peerproof excludes fields outside the schema, rejects invalid combinations locally and tries the remaining subsets in order of size. It compares complete JSON results, including fields beyond the price shown on screen.

A successful run produces an allow.to_downstream.sly_data fragment for the calling agent. I tested the fragment with the reference runtime's remote dispatcher and a local recording receiver. The caller sent product, width and height. The name, phone, email and extra test marker stayed out of the request. Developers must separately filter direct action arguments and keep private values out of free text.

## What worked

I tested the [production site](https://peerproof-dkkan.pages.dev/) against five independently hosted sites using fictional inputs. Seven of ten runs preserved all 28 verification responses for those runs. Three other runs each changed one response. Peerproof withheld all three rules.

| Task | Full input | Optional field omitted |
| --- | ---: | ---: |
| Mill finish estimate | KES 22,440 | KES 25,133 |
| Sampling plan with a stricter risk limit | 74 samples | 54 samples |
| GPU estimate with four concurrent requests | 55.97 GB | 47.37 GB |

For each failure, I moved the missed case into training and checked four new examples. All twelve matched. Those twelve are included in the 28 above. The sampling and GPU rules each dropped another optional field. GuardRail CI and Dalbit Express needed every supplied action field. The three fictional contact fields on the original shopping examples stayed local because of the schema.

Two scripted callers then used the repaired sampling and GPU rules. The reference dispatcher filtered private fields, and a local adapter sent the approved arguments to the independent sites. Four additional paired calls reproduced the full responses. This is a developer integration test. No outside team has reported adopting it.

In a separate exploratory run, a sixth site returned a negative consistency verdict on a full input. Peerproof treated it as a failed baseline and stopped. This exposed a limitation in handling actions where a negative answer is a valid result.

## Developer tool

I built a standalone Node.js checker. Developers save a reviewed baseline, run the task again and compare the new evidence locally. A failed comparison, a changed manifest or a wider rule blocks the check. I verified it rejected the failed run and accepted the repaired run. The checker uses no packages or external service. An on-demand browser monitor can rerun both saved tasks against live sites.

## Challenges and limits

Optional fields can change the answer. An unavailable website can also interrupt a test. Peerproof distinguishes incomplete evidence from a verified rule. The browser depends on each website's published effect declarations and availability. These results cover specific inputs and sites. They do not establish universal privacy protection.

## What's next

Have another developer evaluate the integration in their own agent and measure how often changing services force a rule review.

## Built with

JavaScript, HTML, CSS, Node.js, the Open Agentic Web browser runtime and Cloudflare Pages.

## Try it

Choose **Test mixed finishes**, approve discovery, review the examples and select **Run privacy test**. Select **Review a revised test** and run it again. If the independent service is unavailable, choose **Replay a failed quote and its fix**. The [Evidence section](https://peerproof-dkkan.pages.dev/#examples) also includes the two other repairs. The [checker](https://peerproof-dkkan.pages.dev/check-rule.mjs) is available directly. No model key is needed.

---

## Entrant checklist before publishing

Verify the final [website](https://peerproof-dkkan.pages.dev/) and [source](https://github.com/Dkkan-dev/Peer-Proof) contain this version. Attach the rule and failure screenshots, add the entrant's spoken explanation to the [demo](DEMO.md), publish the video and check the [challenge rules](https://cognizant-agenticweb.devpost.com/rules). Remove this checklist from the public entry.
