# Mothlight: voices, transport and a small listening pass

Curated starter material for Rina Patel, a fictional sample contributor with an illustrative portrait. It describes possible sound-design work on an early prototype, not verified expertise, a real commission or a released product. Prepared with an AI coding assistant; source and listening review remain necessary.

## What the starter does

Mothlight is a text-based, eight-step sequencer using Web Audio. It generates its own sound and loads no recordings or external samples. An AudioContext is created only after Start. Stop clears the next scheduled beat, stops active sources and closes that context. Hiding the page also stops playback, so returning does not silently resume sound.

## Four restrained voices

| Voice | Source | Intended role |
| --- | --- | --- |
| Drift | Two quiet sine oscillators | Slow, overlapping foundation |
| Warmth | Low-pass filtered triangle oscillator | A rounded middle layer |
| Dust | Short generated-noise buffer with a low-pass filter | Sparse texture |
| Lantern | A short sine tone chosen from a small pitch set | A simple point of attention |

The master level and per-voice levels are editable. Step buttons change the pattern; each row’s checkbox mutes that voice. Voice envelopes ramp in and out rather than switching a full-level oscillator abruptly. These are implementation choices, not a hearing-safety certification.

## A bounded listening proposal

Begin with a low device volume. Listen to one voice at a time, then add another. Describe an issue in terms of the voice, step, tempo, level and expected change. Do not present personal preference as a measured therapeutic or productivity effect.

For a first pass, review whether Dust competes with Lantern, whether overlapping Drift notes remain restrained, and whether tempo changes are understandable. Check the actual behavior before proposing a new voice or widening the scope.

## Transport and handover

No microphone, camera, network call or automatic storage is used. Export Pattern JSON records the pattern, tempo and level choices; it does not record audio. Reset restores the reference voice pattern and levels while leaving the transport state explicit.

The scheduler uses browser timers rather than an audio-worklet clock. Timing can vary under load, and browser/device sound output differs. That limitation matters before calling the prototype a precise musical instrument. Keep any next revision small, preserve the original pattern and document what was actually heard or inspected.

No listening study, compatibility campaign, accessibility certification or user outcome is claimed by this document.
