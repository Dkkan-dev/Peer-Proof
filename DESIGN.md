# Peerproof interface design

## Visual thesis

A calm, precise security workbench with a restrained indigo accent, crisp typography, and clearly distinguished evidence and risk states.

## Content plan

1. **Workspace:** Peerproof navigation, audit title, exact network URL, Run inspection, and Replay Demo (No Key). The first viewport opens directly on the workflow.
2. **Overview:** A score ring, passed and flagged check counts, file count, and the verdict for the selected audit. Present these as one contiguous summary with a single border.
3. **Evidence:** Filterable findings and a chronological activity log. Findings expand to show the reason and suggested fix. On mobile, the activity log follows findings.
4. **Agent assistant:** Optional BYOK chat below the audit workspace, with clear provider disclosure and settings access.

## Interaction thesis

- Replay reveals fixture activity in sequence, with a clear in-progress state and a final code-computed report.
- Sticky navigation and focused section links keep the audit context available as the user moves through evidence.
- Subtle hover, focus, expansion, and score transitions clarify actionable controls. Respect reduced-motion preferences.

## Visual system

- Default light surfaces with a navy navigation rail, optional persistent dark mode, and a single indigo action accent. Green and red communicate passed and flagged states.
- Use a system sans-serif stack, readable labels, consistent spacing, and slim dividing rules. Reserve outlined containers for inputs and genuinely interactive elements.
- Prioritize findings and evidence over decorative illustrations, marketing banners, and repeated headings.
- Keep desktop results and activity side by side. At narrow widths use a single-column workspace, reachable controls, wrapping URLs, and touch-friendly targets.

## States and accessibility

- Distinguish idle, running, completed, denied, and failed states. Use explicit text with color cues and accessible status announcements.
- Keep the replay clearly labelled as local synthetic evidence, with no external requests or API key. Display live audit results only after consent and successful inspection.
- Support keyboard operation, visible focus, expandable findings, and reduced motion. Verify at 1440px desktop and 390px mobile widths.
