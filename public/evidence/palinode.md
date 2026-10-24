# Palinode: systems and vertical-slice notes

Fictional sample evidence for the Foundry frontend concept. This artifact demonstrates the detail expected of a submission; it is not a claim that an external production project or repository exists. Environment photography is mood reference only.

## Product and current scope

A rain-soaked mystery told through unreliable recordings.

A night-shift archivist compares conflicting recordings of the same street. The prototype includes a full dialogue scene, a working tape comparison interface and one explorable block. A 2D artist would create a small set of environmental story details; a composer would build two layered cues. Dialogue drafts are reviewed by the writer, not published directly from a model.

## Implementation state represented in the sample

The tape comparison mechanic and first branching interview are playable.

Stage: prototype. Stack: Godot, Ink, Krita.

## System boundaries

The primary interaction is isolated from data persistence. User actions pass through typed operations, with explicit states for pending work, validation failure, completed work and retry. Saved state must be restored before a session can continue. A failed write must leave the previously committed state intact.

For multiplayer work, shared interactions need a single authoritative owner, stable object identifiers and idempotent requests. A reconnect restores the latest agreed state before it accepts another input. Asset integration keeps collision, materials and source attribution alongside the reviewed source files.

## Next milestone

Finish a ten-minute narrative demo with a complete ending.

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

Sample review date: 20 October 2026. Accountable owner persona: sana. The review scope is the next milestone above. These are sample notes, not independent verification by Foundry.
