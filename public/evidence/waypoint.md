# Waypoint: interface and architecture review

Fictional sample evidence for the Foundry frontend concept. This artifact demonstrates the detail expected of a submission; it is not a claim that an external production project or repository exists. Environment photography is mood reference only.

## Product and current scope

Compare local model evaluations before changing a workflow.

Waypoint stores repeatable evaluation sets and shows where a prompt revision changes behavior. The sample prototype can import JSON cases, compare two result sets and annotate a human review. We need an AI workflow coordinator to design a useful evaluation rubric. Recruitment is paused until the initial rubric review is complete.

## Implementation state represented in the sample

JSON import, result comparison and review annotations are implemented.

Stage: prototype. Stack: Python, React, Local models.

## System boundaries

The primary interaction is isolated from data persistence. User actions pass through typed operations, with explicit states for pending work, validation failure, completed work and retry. Saved state must be restored before a session can continue. A failed write must leave the previously committed state intact.

The interface keeps source records separate from their derived presentation. Stable identifiers connect records; selection is held in the route or form state. Changes are committed only after validation, and the review view uses the same persisted state as the main workflow.

## Next milestone

Agree on a review rubric with explicit failure categories.

The first contribution begins with a review of the represented implementation. Agree on a small deliverable, record what is out of scope, and identify who reviews it. A contributor should not need to infer acceptance from a vague visual preference.

## Acceptance checks

1. Complete the primary interaction with the expected input and verify the persisted result.
2. Exercise the empty state, interruption and retry without losing current input.
3. Verify keyboard or controller navigation, visible focus and readable status labels.
4. Review the contribution against its scope, inspect source changes and record known limitations.
5. Hand over the relevant source, decisions and verification notes with the agreed credit.

## AI workflow and human review

AI may propose code, documentation or design alternatives. The contributor records generated material and checks its sources. A named human reviewer owns integration, behavior, accessibility and rights review. Private project material is not supplied to external tools without agreement. No model is called by this Foundry demonstration.

## Review record

Sample review date: 20 October 2026. Accountable owner persona: kit. The review scope is the next milestone above. These are sample notes, not independent verification by Foundry.
