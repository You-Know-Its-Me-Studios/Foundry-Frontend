# Inès Laurent: contribution case study

Fictional portfolio example for the local Foundry concept. This document is sample material, not a verified credential or a claim about the person pictured in a supplied reference portrait.

## Responsibility

Sample discipline: Product design. The contribution uses Figma, Design systems, Svelte with Figma, Svelte, Claude. The working scope is limited to one reviewable interaction and its supporting documentation.

## Problem and first pass

The initial experience did not explain an interrupted operation. I mapped the state before the action, the pending state, its recoverable error, and the successful persisted result. The first pass recorded the current input separately from the committed result so retry could preserve a person’s work.

## Review and iteration

A sample review found that the error message identified a failed operation but did not give a useful next action. I changed the message to explain retry, retained the input, and added a visible pending state that prevents duplicate submission. Keyboard review also exposed a focus-order issue in the secondary action, which was moved after the primary control.

## Handover

The handover includes the state map, acceptance notes, source attribution and a short list of unresolved tradeoffs. A reviewer should inspect the implementation, reproduce the failure case, and verify the same saved result after reload. Proposed weekly commitment in this sample: 8 hours; actual scheduling is agreed separately from a listed timezone.

## AI responsibility

AI suggestions were used as drafts. The contributor remains responsible for the decisions, review and included source material. No external repository, customer or shipped-product claim is made by this sample.


## Discipline-specific contribution record

Component state comparison

A design-system study showing keyboard behavior, long labels and error states beside implementation notes.

The comparison keeps labels and descriptions readable at increased text size. An annotated keyboard map covers selection, focus return and a partially edited component. The review notes explain why a state exists instead of treating the catalog as a visual inventory.
