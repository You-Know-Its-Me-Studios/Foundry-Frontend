# Rust Country: systems and vertical-slice notes

Fictional sample evidence for the Foundry frontend concept. This artifact demonstrates the detail expected of a submission; it is not a claim that an external production project or repository exists. Environment photography is mood reference only.

## Product and current scope

Manage a desert repair crew one difficult contract at a time.

Your crew repairs surveying machines while a moving dust front changes the route home. The tactical repair system, parts inventory and first three machines are implemented. Recruitment is paused while we test the economy internally. When the next scope is agreed, we expect to reopen a technical art role with a fixed asset budget.

## Implementation state represented in the sample

Three repair encounters, a parts inventory and the dust-front simulation are working.

Stage: active development. Stack: Unreal Engine, C++.

## System boundaries

The primary interaction is isolated from data persistence. User actions pass through typed operations, with explicit states for pending work, validation failure, completed work and retry. Saved state must be restored before a session can continue. A failed write must leave the previously committed state intact.

For multiplayer work, shared interactions need a single authoritative owner, stable object identifiers and idempotent requests. A reconnect restores the latest agreed state before it accepts another input. Asset integration keeps collision, materials and source attribution alongside the reviewed source files.

## Next milestone

Complete an internal economy test over five connected contracts.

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

Sample review date: 20 October 2026. Accountable owner persona: alex. The review scope is the next milestone above. These are sample notes, not independent verification by Foundry.
