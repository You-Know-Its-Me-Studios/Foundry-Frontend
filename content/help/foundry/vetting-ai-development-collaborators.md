---
title: "How to Vet Collaborators for AI-Assisted Application Development"
description: "Evaluate AI-assisted developers using Proofline, Contribution Receipts, Scoped Trials, security checks, and Workbench review trails on Foundry."
keywords: [vetting, ai development, collaborators, proofline, contribution receipts, scoped trial, code review, provenance]
---

This guide covers evaluating developers who build with AI coding tools so your team gets maintainable, secure code rather than unverified output.

## Inspect Platform History and Provenance

Start with verifiable records on [Creators](/people) and inside your project's **Hiring & Team** tab:

- **Proofline and Shipped Work**: Check whether the candidate has verified their identity, shipped inspected packages or courses, and maintained recent Alloy activity. See [Profiles and Proofline](/help/foundry/profiles-and-proofline).
- **Contribution Receipts**: Review project-confirmed Contribution Receipts on their profile to see real deliverables accepted by previous teams.
- **AI Working Preferences**: Read the AI tools and disclosure preferences listed on their profile to confirm compatibility with your project's AI & Review Rule.

## Walk Through One Real System Flow

Ask the candidate to trace a single existing feature end to end: UI state, API validation, authorization checks, database persistence, and failure recovery.

- Look for concrete explanations of what AI drafted, what the developer changed or rejected, and which edge cases were tested manually.
- Treat automated checks as inputs rather than final sign-off; a strong collaborator can explain why a change is safe and debug it when an agent generates broken logic.

## Verify Access and Data-Handling Habits

Before granting repository or environment access, align on security boundaries:

- Confirm how secrets, tokens, and customer data are kept out of prompts, code, logs, and screenshots.
- Clarify which AI tools or MCP servers may read the repository and what data policies apply.
- Provide sandboxed credentials and scrubbed sample data during evaluation rather than production access.

## Run a Bounded Scoped Trial

Use a **Scoped Trial** on your Foundry role to evaluate real code and review habits on a small, self-contained task:

1. Define exact acceptance criteria, existing architecture constraints, permitted AI tools, and fixed trial compensation or credit.
2. Have the contributor submit their work to the trial's Alloy **Workbench** alongside a concise note summarizing changes, new dependencies, verification steps, and known gaps.
3. Inspect the diff closely to confirm tests and validation were not weakened or swapped for silent mocks to make a demo appear working.

See [Openings, Applications and Offers](/help/foundry/openings-applications-and-offers) for Scoped Trial setup.

## Track License Clearance and Handoffs

Record third-party dependencies, assets, and license obligations in your project's **Terms & Clearance** tab (including Provenance / Built With checks available with Alloy Suite). Keep review comments attached to exact **Workbench** versions and pin major architecture decisions so any teammate can maintain the code without digging through private AI chat logs.

## Related Links and Sources

- [Browse Creators](/people)
- [Openings, Applications and Offers](/help/foundry/openings-applications-and-offers)
- [Studio and Workspace Tools](/help/foundry/studio-and-workspace-tools)
- [Workbench and Shared Builds](/help/alloy/workbench-and-shared-builds)
- [Organizing Remote Development Feedback and Reviews](/help/foundry/remote-development-feedback)
- [GitHub: Responsible Use of Copilot Agents](https://docs.github.com/en/copilot/responsible-use/agents)
