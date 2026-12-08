---
title: "How to Keep AI Game Characters and Assets Consistent"
description: "Why your AI character changes between poses and frames, and a workflow that keeps the same hero, gear and style across a whole game."
publishedAt: 2026-11-27
updatedAt: 2026-12-07
tags: [ai-art, game-assets, sprites, consistency, workflow]
author: leviathanisi
---

Generate a second pose for an AI-made character and the face, armor and gear usually shift. Image models start from scratch on every generation and don't remember the last one. To keep a character consistent, you have to give the model the same image and text references every time.

## Lock the character before you make anything else

Don't start with the sprite sheet. Start with one reference image you're happy with, then build everything off it.

1. Generate until you get a version of the character you like.
2. Clean it up. Fix the hands, the gear, anything weird. This is now the source of truth.
3. Make a turnaround from it: front, side, back and three-quarter. Fix those by hand too if you need to.

That turnaround sheet is your character's model sheet, the same thing animation studios use to keep characters on model. Every future generation gets fed this reference.

## Write a character spec and never change it

Next to the reference, keep a short text spec you paste into every prompt:

```text
Kira: short silver hair, red scarf, brown leather chest armor with one shoulder pad (left),
curved short sword on right hip, dark blue pants, brown boots. 16-bit pixel art, 3/4 top-down,
limited palette, black outline.
```

Same words, same order, every time. If you describe the scarf as "crimson" once and "red" the next, you just told the model those might be different.

## Use reference-based generation, not just prompts

Prompts alone will drift. The tools that work for consistency all take an image as input:

- **Image reference or "character reference" features** in most current image tools. Feed your locked reference, change only the pose in the prompt.
- **Image-to-image / inpainting.** Keep the character and only regenerate the part that changes, like an arm position.
- **A small trained model (LoRA)** if you need dozens of poses. Train it on 15 to 30 clean images of your character from your turnaround and early poses. This is the most reliable option for big sprite sets, but it takes more setup.
- **Pose control (ControlNet, OpenPose and similar).** Give the model a stick-figure pose plus your reference, so it only has to figure out the character, not the pose too.

## Animation frames: generate fewer, fix more

Generating every frame of a walk cycle separately is where most people lose consistency. Some things that help:

- Generate the key poses (contact, passing, etc.) and fill in-betweens by hand or with a frame interpolation tool.
- Keep the camera angle, scale and lighting identical in every prompt.
- Put all frames on the same canvas size and line them up on a grid before you judge them. Jitter you can't see in a single image shows up immediately when it plays.
- Always preview animations at real game speed in your engine. Static frames hide timing and jitter problems.

## Rigging characters with odd proportions

Auto-riggers expect a normal humanoid. If your character is chibi, has huge hands or extra limbs, they'll fail. Options:

- For 2D, skip skeletal rigging and use cutout animation: split the character into parts (head, torso, arms) and animate the pieces.
- For 3D, rig a standard humanoid first, then scale bones to match your proportions instead of asking the auto-rigger to figure it out.
- Expect to fix weights by hand around the shoulders and hips. That's normal, even for non-AI models.

## Make UI and environments match the characters

If your menus and environments clash with your characters, define the visual style before generating UI assets:

- Make a one-page style sheet: palette, outline thickness, texture level, a couple of example assets.
- Generate UI with that sheet as the reference instead of a prompt like "sci-fi menu."
- Keep a fixed palette and snap everything to it afterwards. Palette mapping alone fixes a lot of mismatched AI art.

## Expect manual cleanup

You will still clean things up by hand. AI gets you 80% of the way fast, and the last 20% is you making sure every frame lines up and every asset uses the same palette. Devs shipping polished AI-assisted games still do this cleanup pass. The time AI saves is mostly in the early drafts.

For some asset types it's easier to buy a matching asset pack and build around it than to keep generated ones consistent. On the [Foundry Marketplace](/marketplace), every uploaded sprite sheet, shader, and 3D pack is scanned with [Package X-Ray](/try/package-xray) before anyone downloads it, so you can verify file contents and checksums up front.

**Putting your assets to work:** Test animated scenes right in the browser with the [Glint SDK](/help/developers/glint-sdk), collaborate on visual feedback with teammates using our [Hive-Coding workflow](/learning/hive-coding), or share your studio portfolio and contact details with Foundry's free [3D Business Card Studio](/try/business-card).
