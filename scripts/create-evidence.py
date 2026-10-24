"""Create substantive, explicitly fictional local sample evidence from fixture facts."""
import ast
from pathlib import Path

root = Path(__file__).resolve().parents[1]
seed = (root / 'src/services/seed.ts').read_text(encoding='utf-8')
output = root / 'public/evidence'
output.mkdir(parents=True, exist_ok=True)
rows = seed.split('const projectRows: SeedProject[] = [', 1)[1].split('\n];', 1)[0]
for line in rows.splitlines():
    if not line.strip():
        continue
    project_id, name, category, stage, owner, tagline, overview, completed, milestone, stack, cover = ast.literal_eval(line.strip().rstrip(','))
    body = f'''# {name}: {'systems and vertical-slice notes' if category == 'game' else 'interface and architecture review'}

Fictional sample evidence for the Foundry frontend concept. This artifact demonstrates the detail expected of a submission; it is not a claim that an external production project or repository exists. Environment photography is mood reference only.

## Product and current scope

{tagline}

{overview}

## Implementation state represented in the sample

{completed}

Stage: {stage}. Stack: {', '.join(stack)}.

## System boundaries

The primary interaction is isolated from data persistence. User actions pass through typed operations, with explicit states for pending work, validation failure, completed work and retry. Saved state must be restored before a session can continue. A failed write must leave the previously committed state intact.

{'For multiplayer work, shared interactions need a single authoritative owner, stable object identifiers and idempotent requests. A reconnect restores the latest agreed state before it accepts another input. Asset integration keeps collision, materials and source attribution alongside the reviewed source files.' if category == 'game' else 'The interface keeps source records separate from their derived presentation. Stable identifiers connect records; selection is held in the route or form state. Changes are committed only after validation, and the review view uses the same persisted state as the main workflow.'}

## Next milestone

{milestone}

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

Sample review date: 20 October 2026. Accountable owner persona: {owner}. The review scope is the next milestone above. These are sample notes, not independent verification by Foundry.
'''
    (output / f'{project_id}.md').write_text(body, encoding='utf-8')

people = seed.split('const people:', 1)[1].split('= [', 1)[1].split('\n];', 1)[0]
for line in people.splitlines():
    if not line.strip():
        continue
    person_id, name, headline, disciplines, skills, tools, hours, zone = ast.literal_eval(line.strip().rstrip(','))
    (output / f'portfolio-{person_id}.md').write_text(f'''# {name}: contribution case study

Fictional portfolio example for the local Foundry concept. This document is sample material, not a verified credential or a claim about the person pictured in a supplied reference portrait.

## Responsibility

Sample discipline: {', '.join(disciplines)}. The contribution uses {', '.join(skills)} with {', '.join(tools)}. The working scope is limited to one reviewable interaction and its supporting documentation.

## Problem and first pass

The initial experience did not explain an interrupted operation. I mapped the state before the action, the pending state, its recoverable error, and the successful persisted result. The first pass recorded the current input separately from the committed result so retry could preserve a person’s work.

## Review and iteration

A sample review found that the error message identified a failed operation but did not give a useful next action. I changed the message to explain retry, retained the input, and added a visible pending state that prevents duplicate submission. Keyboard review also exposed a focus-order issue in the secondary action, which was moved after the primary control.

## Handover

The handover includes the state map, acceptance notes, source attribution and a short list of unresolved tradeoffs. A reviewer should inspect the implementation, reproduce the failure case, and verify the same saved result after reload. Proposed weekly commitment in this sample: {hours} hours; actual scheduling is agreed separately from a listed timezone.

## AI responsibility

AI suggestions were used as drafts. The contributor remains responsible for the decisions, review and included source material. No external repository, customer or shipped-product claim is made by this sample.
''', encoding='utf-8')
print('Created 12 project evidence files and 16 fictional portfolio case studies.')
