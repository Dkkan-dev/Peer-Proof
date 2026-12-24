# Peerproof demo

[101-second silent browser edit](dist/Peerproof-production-demo.mp4). Record your explanation in your own voice. The browser runs the compiler against recorded inputs and responses with a fixture schema and scripted consent. The main walkthrough uses labeled playback. The closing comparison is captured from the production Evidence section. The [original live run](evidence/workbench-validation-2026-12-24T07-42-07-759Z.json) includes both the failure and the repair.

| Time | Screen | Suggested narration |
| --- | --- | --- |
| 0:00–0:08 | Home | Leaving out one optional field raised a customer's quote by about twelve percent. How would a shopping agent catch that? |
| 0:08–0:16 | Task | I built Peerproof for developers connecting agents to other websites. This replay uses real responses from a railing estimator and fictional orders. |
| 0:16–0:26 | Review | The action accepts four fields. Name, email and phone never enter the request. The interesting question is whether the finish affects the answer. |
| 0:26–0:35 | Failure | Peerproof tried smaller field sets. On two bronze orders, dropping finish worked. Then I checked a mill finish. |
| 0:35–0:45 | Quotes | Look at the second price. Without finish, the quote goes up by 2,693 Kenyan shillings. Peerproof refuses to issue that rule. |
| 0:45–0:51 | Repair | I move that failed order into training so the next rule learns from it. |
| 0:51–0:59 | Fixtures | Here are four new orders. I test each size in both finishes and approve a new comparison. |
| 0:59–1:09 | Revised result | The revised rule keeps finish. All four complete responses match. The evidence download keeps the original failure alongside the fix. |
| 1:09–1:20 | Rule | A developer can apply this rule to the calling agent's private data. I also tested the reference dispatcher with a local receiver to check exactly what crossed. |
| 1:20–1:30 | Regression check | Save a reviewed rule and compare it with the next run. The checker flags changes before a developer adopts them. |
| 1:30–1:41 | Production evidence | I found the same problem in inspection plans and GPU estimates. Both repairs passed all eight new checks. You can replay all three cases without a key. |

Review [failure](dist/guided-film-failure.png), [repair](dist/guided-film-repaired.png) and [developer tools](dist/guided-integration.png). Local media files in dist are excluded from Git. Before publication check the video for third-party names and marks, obtain any required permission or remove them, add the entrant's narration and confirm the final duration remains below two minutes.
