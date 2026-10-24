# Relay: interface and architecture review

Fictional sample evidence for the Foundry frontend concept. This artifact demonstrates the detail expected of a submission; it is not a claim that an external production project or repository exists. Environment photography is mood reference only.

## Product and current scope

A visual workspace for reviewing AI agent workflows.

Relay makes an agent run inspectable before it becomes automation. The node editor can connect research, drafting and evaluation steps, and the sample runner exposes the inputs and outputs of each step. We need a workflow programmer to make retries understandable and a designer to improve the evaluation inspector. Human approval remains a deliberate step before any external action.

## Implementation state represented in the sample

A node editor, deterministic local runner and input/output inspector have been implemented.

Stage: prototype. Stack: React, TypeScript, Python.

## System boundaries

The primary interaction is isolated from data persistence. User actions pass through typed operations, with explicit states for pending work, validation failure, completed work and retry. Saved state must be restored before a session can continue. A failed write must leave the previously committed state intact.

The interface keeps source records separate from their derived presentation. Stable identifiers connect records; selection is held in the route or form state. Changes are committed only after validation, and the review view uses the same persisted state as the main workflow.

## Next milestone

Demonstrate a three-step workflow with a recoverable failed evaluation.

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

Sample review date: 20 October 2026. Accountable owner persona: morgan. The review scope is the next milestone above. These are sample notes, not independent verification by Foundry.
