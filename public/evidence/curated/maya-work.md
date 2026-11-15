# Waymark: route information before route choice

Curated starter material for Maya Torres, a fictional sample contributor with an illustrative portrait. This is a proposed review approach, not a completed field study, client engagement or verified expertise claim. Prepared with an AI coding assistant; human review is still required.

## The question

Can someone understand why the prototype selected a route, and what it does not know, before relying on its result?

The runnable Waymark starter uses an invented neighborhood. It can filter modeled steps, paved surfaces and gradients, include named waypoints, and export the chosen constraints and path as JSON. None of its invented data establishes whether a real route is accessible or safe.

## A concrete walkthrough

1. Keep Station as the start and Garden as the destination. With Avoid Steps enabled and an 8% gradient limit, inspect the route through Library, Market Square and River Bridge.
2. Change the gradient limit to 5%. The only modeled river crossing is 6%, so the prototype must explain that no connecting route meets the chosen constraints. It must not quietly relax the limit.
3. Return to 8% and add Alder Green. Compare the result with Paved Paths Only enabled and disabled. Record the actual path shown, rather than assuming the added waypoint has a paved connection in every direction.
4. Use only a keyboard to select a waypoint, remove it and export the plan. Equivalent named buttons follow the SVG map so pointer placement is not required.

## Information that needs review

- Put uncertainty beside the route, not behind an optional help link.
- Explain steps, surface and gradient separately. They represent different concerns and do not combine into one universal accessibility score.
- Label the measured quantity as modeled length. The map scale is invented; there is no real travel-time estimate.
- When no route exists, name the disconnected leg and retain the person’s choices.
- Distinguish a generated download from a persisted cloud plan. Save JSON downloads a file only after an explicit action.

## A proposed research boundary

Before involving real participants, agree consent, compensation if applicable, a safe non-navigation task, accessible study materials and what information will be collected. Do not request medical histories or live location by default. Do not ask anyone to physically follow this fictional route.

This document supplies questions for a future study. It contains no invented participant quotes, usability scores, accessibility certification or claimed findings.

## Suggested handover

Capture one concrete unclear state, state the expected explanation and propose the smallest copy or interaction change. Keep the original source alongside the revision. Explain whether the change was inspected in source, tried in a browser or evaluated with a person; those are different kinds of evidence.
