// Fictional sample content, used only by the mock seed.
export const contributorCopy: Record<
  string,
  { bio: string; title: string; description: string; review: string }
> = {
  morgan: {
    bio: "I build exploration games and the tools that keep small teams moving. My current focus is Afterlight’s traversal and co-op systems. I can review code and unblock engine work; I’m looking for collaborators who are comfortable showing unfinished work early.",
    title: "Two-player instrument interaction",
    description:
      "An Unreal interaction study covering replicated instrument state, reconnect behavior and a reviewed integration plan.",
    review:
      "The initial authority model allowed a reconnecting player to repeat an interaction. The revised design makes the host own the state transition and uses a stable interaction ID. The handover includes a two-client test matrix.",
  },
  avery: {
    bio: "I design tools that help people understand complicated work. Recently I mapped a research workflow from capture to synthesis and prototyped a keyboard-first navigation system. I’m interested in thoughtful software and game interfaces with room for user testing.",
    title: "Research synthesis flow",
    description:
      "A keyboard-first prototype, task map and review notes for a source-linked research tool.",
    review:
      "The first review found that removing a source stranded keyboard focus. The revised flow moves focus to the next source and announces the remaining count. Empty, partially linked and complete decision records each have documented states.",
  },
  jules: {
    bio: "I help small teams keep scope, credit and communication clear. On Foundry I also review community reports in the moderator preview. My project work centers on practical QA plans and release checklists.",
    title: "A release checklist a small team can use",
    description:
      "A scoped production plan connecting acceptance checks, review owners and release blockers.",
    review:
      "The checklist separates issues that block release from follow-up work, assigns one accountable reviewer to each check and includes a rollback rehearsal. A review log records why each deferred issue was accepted.",
  },
  noor: {
    bio: "I make modular environments in Blender and bring them into Unreal. I like a small kit with a clear material budget more than an asset list that keeps growing. For Afterlight I’d start with the observatory’s ruined arches, test the silhouette in engine, then expand the kit after review.",
    title: "Coastal ruin modular kit",
    description:
      "A three-piece environment kit study with trim-sheet planning, collision notes and an Unreal lighting review.",
    review:
      "The kit uses a shared trim sheet and three snap-compatible pieces. The first review checks silhouette from the traversal route, collision at climbing edges and texel density in the target lighting. Final files include naming and export conventions.",
  },
  eli: {
    bio: "My strongest work is the boundary between a frontend and its data model. I’ve built typed graph editors and offline queues, and I’m interested in Relay’s retry and inspection tools. I prefer a written acceptance checklist before implementation and a small integration pass at the end.",
    title: "Recoverable graph execution",
    description:
      "A typed graph-editor case study focused on failed-node inspection and idempotent retry.",
    review:
      "The design distinguishes a failed step from a canceled downstream step. Retry reuses the step identifier and preserves the original input snapshot. A deterministic sample runner exercises interruption before and after persistence.",
  },
  imani: {
    bio: "I record and design sounds for interactive environments. I work in Reaper and FMOD, with an interest in places that change gradually rather than announce every state with a cue. A clear asset list and an early in-engine listen are useful starting points for me.",
    title: "A shoreline that changes with the tide",
    description:
      "A reactive ambience design with layer rules, loudness targets and an FMOD integration map.",
    review:
      "The ambience separates wind, distant surf and close water movement into independent layers. Tide height controls transitions with a long crossfade so simulation changes do not produce abrupt seams. The review includes headphone and small-speaker listening notes.",
  },
  leo: {
    bio: "I animate characters and mechanical interactions, with enough engine experience to check the handoff myself. My recent sample work is on Mossbound’s root movement and interaction timing. I can take a short animation set from rough motion through integration if the rig and naming rules are agreed first.",
    title: "Root interaction animation set",
    description:
      "A compact animation plan covering anticipation, movement and a readable settled state in Godot.",
    review:
      "The motion study gives each root a readable anticipation before it changes shape. The integration pass checks contact with the puzzle grid and avoids movement that looks interactable after the state has settled. Export notes specify loop boundaries and event markers.",
  },
  sana: {
    bio: "I write branching scenes where choices change what a character understands. Palinode’s tape comparison is my current prototype. I use AI to explore alternate outlines, then rewrite and track the final dialogue myself. I’d welcome an artist who likes environmental details with narrative consequences.",
    title: "The archivist’s first interview",
    description:
      "An Ink scene outline with contradiction tracking, choice intent and a continuity review.",
    review:
      "Each choice has an intent and a visible consequence in the next exchange. A continuity table records what the archivist and interview subject know at each branch. The revision removes a clue that could be learned twice without acknowledgment.",
  },
  rowan: {
    bio: "I maintain small tools that should keep working when a service is unavailable. Rust and Python are my usual starting points; the interface gets the same care as the data path. Quiet Hours is in maintenance now, and I’m looking for a precise accessibility contribution rather than a redesign.",
    title: "Timezone overlap without hidden assumptions",
    description:
      "A handover-planning study that separates location, working windows and date-dependent offsets.",
    review:
      "The review distinguishes a location timezone from a declared working interval. Date-sensitive examples cover an offset transition and a handover that crosses midnight. The interface explains when no shared working window exists rather than suggesting an impossible call.",
  },
  mei: {
    bio: "I turn an uncertain interaction into a test plan someone else can reproduce. My work combines exploratory testing, Playwright and accessibility checks. I’m available for a short beta pass when the build, issue template and decision owner are clear.",
    title: "Interrupted import test matrix",
    description:
      "A QA artifact covering partial imports, storage failures, recovery and keyboard navigation.",
    review:
      "The matrix tests interruption before the first record, between records and after commit. Each report includes the fixture, steps, expected persisted state and recovery result. Keyboard checks cover error summary focus and the retry action.",
  },
  alex: {
    bio: "I draw environments and interface assets with a consistent visual grammar. Rust Country is a repair game I’m developing around readable machines and a limited palette. I’m comfortable handing over layered source files and documenting how a set can expand without changing its style.",
    title: "Repair manual visual system",
    description:
      "A 2D art study for machine silhouettes, repair diagrams and a constrained interface palette.",
    review:
      "Each machine’s damaged part is recognizable in silhouette and in its repair diagram. The review checks the palette at the smallest intended display size and distinguishes condition with line treatment as well as color. Layered files include a reusable labeling guide.",
  },
  dara: {
    bio: "I write gameplay systems in Godot, especially interactions whose rules are easy to see and hard to exploit. On Tidemark I’m developing the tidal-pool simulation. I’d like an audio collaborator who can prototype against changing simulation values before producing the full asset set.",
    title: "Tidal-pool behavior model",
    description:
      "A systems study covering species responses, simulation timing and a reproducible scenario seed.",
    review:
      "Species respond to temperature, shelter and nearby populations through bounded state changes. Fixed-step simulation and a scenario seed make a reported ecosystem collapse reproducible. The review identifies which values need audio hooks and which should stay internal.",
  },
  kit: {
    bio: "I coordinate AI-assisted work by making the evaluation and handover explicit. I can write the Python glue, but my main interest is deciding what a useful result looks like and how a team notices a failure. Waypoint is my prototype for comparing those review decisions.",
    title: "Evaluation rubric for a research workflow",
    description:
      "A review plan separating source quality, claim support and human approval from model output fluency.",
    review:
      "The rubric scores supported claims separately from presentation. Reviewers record source evidence and a concrete failure category rather than a single overall impression. The comparison view keeps disagreement visible so the rubric can be revised before automation.",
  },
  ines: {
    bio: "I design and implement small interface systems in Figma and Svelte. Patchwork began as a way to keep component behavior and accessibility decisions together. I’m looking for a frontend collaborator who enjoys the unglamorous states: long labels, empty collections and interrupted edits.",
    title: "Component state comparison",
    description:
      "A design-system study showing keyboard behavior, long labels and error states beside implementation notes.",
    review:
      "The comparison keeps labels and descriptions readable at increased text size. An annotated keyboard map covers selection, focus return and a partially edited component. The review notes explain why a state exists instead of treating the catalog as a visual inventory.",
  },
  owen: {
    bio: "I compose small, adaptable scores for games. I tend to work from a playable scene and a conversation about pacing, then supply stems with clear transition notes. My availability is limited, so a two-cue scope with an agreed review schedule suits me better than an open-ended soundtrack.",
    title: "Two cues for an unreliable archive",
    description:
      "A composition plan with stem roles, transition points and a review method for interactive pacing.",
    review:
      "The archive cue holds a stable harmonic layer while a second stem responds to conflicting recordings. Transition notes specify phrase boundaries and fallback behavior if dialogue ends early. Review uses a scene timing sheet and compares each cue at its intended mix level.",
  },
  tess: {
    bio: "I help a team turn a playable build into a release candidate. Orbit Salvage’s current work is beta triage, controller testing and a repeatable packaging checklist. I prefer a narrow test pass with decisions recorded as we go, so contributors can see which reports changed the build.",
    title: "Beta triage and release rehearsal",
    description:
      "A production case study linking reproducible bugs, release criteria and a final packaging review.",
    review:
      "The triage board connects each blocker to an owner, a reproduction case and a verification build. A release rehearsal checks packaging, input configuration and save migration. Known issues are recorded with the scope decision that kept them out of the patch.",
  },
};
export const roleCopy: [string, string, string][] = [
  [
    "Create the first modular ruin kit for Afterlight’s observatory route. A greybox and lighting target already exist; the contribution is a bounded asset set that can replace the blockout without changing traversal.",
    "Model three snap-compatible ruin pieces, prepare one shared material and collision pass, and integrate the reviewed kit in Unreal. Keep source and texture attribution with the files.",
    "Three modular ruin meshes, one shared material, collision and an in-engine integration review.",
  ],
  [
    "Design the instrument and shared-inventory interface for Afterlight’s vertical slice. The underlying interactions already work. We need readable feedback for two players using different input devices.",
    "Map the current interaction, prototype the instrument panel and inventory handoff, define keyboard/controller states, and review the result in the existing scene.",
    "A reviewed instrument panel, inventory handoff prototype and annotated input-state specification.",
  ],
  [
    "Own a six-week design pass on Threadline’s source-to-decision flow. Source capture and annotations work; the synthesis panel needs a clearer path through incomplete and conflicting material.",
    "Review the current flow, run a five-task sample usability session, prototype the synthesis states, and hand over keyboard, empty and error behavior with acceptance notes.",
    "A tested synthesis-panel prototype, task findings and a specification for keyboard and incomplete-source states.",
  ],
  [
    "Give Threadline’s beta a focused accessibility pass. The work covers capture, source linking and the new synthesis flow, with a fixed review scope and a reproducible issue format.",
    "Test keyboard-only operation and one screen reader, document issues with steps and impact, and verify the agreed fixes in a second pass.",
    "An accessibility test plan, prioritized reproducible issues and a verification report for agreed fixes.",
  ],
  [
    "Implement inspectable retries in Relay’s local workflow runner. The graph editor and deterministic execution path exist. This role owns the state model between a failed node and a safe retry.",
    "Define typed step states, preserve input snapshots, make retry idempotent and expose failure context in the inspector. Add focused tests around interrupted runs.",
    "Typed retry states, inspector integration and regression tests for interrupted or repeated step execution.",
  ],
  [
    "Define Relay’s first useful evaluation rubric. We have a runner and review inspector; we need criteria that distinguish unsupported research from a merely awkward draft.",
    "Choose a bounded sample set, define observable failure categories, compare two reviewers’ decisions and document where human approval is required.",
    "A versioned rubric, annotated sample set and a comparison report explaining reviewer disagreements.",
  ],
  [
    "Build a reactive shoreline soundscape for Tidemark’s first habitat. Tide height and species activity are exposed in the working simulation, and the team has a fixed ambience budget.",
    "Design three ambience layers and up to six one-shot sounds, agree loudness targets, prototype transitions in FMOD and review them in the habitat scenario.",
    "Three reactive ambience layers, up to six one-shots and an FMOD integration map with source notes.",
  ],
  [
    "Exercise Orbit Salvage’s flight-planning beta before the navigation freeze. Four contracts and seeded maps are playable. The bounty covers an agreed test matrix and reproducible report rather than an open-ended bug hunt.",
    "Test fuel planning, canceled routes, controller focus and replayed seeds. Record expected versus actual results and verify fixes for the accepted blocker list.",
    "A completed flight-planning test matrix, reproducible findings and one blocker-verification pass.",
  ],
  [
    "Create the visual story details in Palinode’s first explorable block. A dialogue scene and tape-comparison mechanic are in place; the art needs to support the contradictions the player notices.",
    "Draw six environmental details in the established palette, check readability against the scene lighting and hand over layered files with placement notes.",
    "Six reviewed environmental story assets, layered source files and a placement/continuity sheet.",
  ],
  [
    "Compose two layered cues for Palinode’s archive and street sequence. The timing prototype is available. Payment is conditional on the funding trigger stated below, with no promised funding date.",
    "Agree the scene timing, supply a draft for each cue, revise after one scene review and deliver stems with transition and mix notes.",
    "Two layered cues, their stems, phrase-aligned transition notes and a scene review.",
  ],
  [
    "Help Mossbound’s maintenance release describe its input-remapping flow to assistive technology. The original team is filled; this closed sample role records the previous contribution scope.",
    "Review the remapping labels, document focus order and propose a small implementation change with a reproducible accessibility check.",
    "A remapping accessibility note and a reviewed focus/label improvement.",
  ],
  [
    "Improve the material and diagnostic pass for Rust Country’s first three repair machines. Recruitment is paused while the economy is tested. The proposed arrangement exchanges a scoped interface contribution for profiling support.",
    "Agree on the exact settings-panel scope, deliver its accessible states and review the reciprocal profiling sessions before either side expands the work.",
    "One settings-panel contribution and the two agreed four-hour profiling sessions with written review notes.",
  ],
  [
    "Make Patchwork’s component comparison usable from the keyboard. The state catalog and Markdown importer exist. The retainer covers a defined monthly allocation and a review of one component family at a time.",
    "Implement roving focus, preserve an unfinished note when selection changes, and document long-label and error states in the component notebook.",
    "A keyboard-complete comparison view, retained-note behavior and annotated state examples.",
  ],
  [
    "Design Fieldnotes’ interrupted-import and attachment-recovery flow. Offline capture and bundle export work; the next beta needs to explain what is stored, pending or recoverable.",
    "Map partial import states, prototype recovery and retry, run a task review with sample data and hand off an accessible attachment-state specification.",
    "An import-recovery prototype, sample task findings and a stored/pending/error attachment-state specification.",
  ],
  [
    "Improve screen-reader descriptions in Quiet Hours’ existing handover planner. This is a small unpaid maintenance contribution with named credit and portfolio permission.",
    "Review the overlap and no-overlap announcements, explain date-dependent offset changes, and submit a focused label change with a keyboard test note.",
    "Updated overlap announcements, a no-overlap explanation and a keyboard/screen-reader review note.",
  ],
  [
    "Coordinate the first rubric review in Waypoint. JSON import and result comparison are implemented. Recruitment is paused until the current review establishes a bounded next contribution.",
    "Prepare representative evaluation cases, record reviewer disagreement and propose failure categories that can be checked without another model making the decision.",
    "A reviewed evaluation case set, disagreement log and explicit failure categories for the comparison view.",
  ],
];
