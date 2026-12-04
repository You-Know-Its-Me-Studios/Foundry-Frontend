# Styling

Foundry, Alloy, and Glint share one studio design system ("Three Rooms of One House") built on plain global CSS files and CSS Modules.

## Rules

1. **Import what you use.** A component imports every stylesheet that styles its
   classes. Never rely on another page or another surface having loaded it first:
   Vite builds three separate entry bundles (`src/main.tsx` for `index.html`,
   `src/alloy/entry.tsx` for `alloy.html`, and `src/play/entry.tsx` for `glint.html`),
   so a surface receives only its own entry stylesheets plus the CSS imported by
   its reachable modules.
   `npm run lint` runs `scripts/check-css-imports.mjs` across all three entries
   and fails the build when a class is styled only in a stylesheet its bundle never loads.
2. **Scope by a root class.** Page and feature styles start with that page's
   root class (`.person-detail …`, `.alloy-app …`, `.course-page-editor …`).
   Universal tokens, typography, spacing, and shared cross-surface primitives
   live in `src/styles/tokens.css` (imported first by all three entries) and
   `src/styles/family.css`. Foundry-only shared styles live in `src/styles.css`,
   `src/styles/ui-primitives.css`, and `src/foundry-theme.css`.
3. **New components use CSS Modules.** Name the file `Thing.module.css` and
   import it as `styles`. Classes are scoped automatically and cannot collide.
   Existing global files are migrated when a component is substantially rewritten,
   not in bulk.
4. **Win with structure, not weight.** Do not add `!important` or stack classes
   to beat another selector. If two rules fight, move or narrow the older one.
5. **Use semantic theme tokens.** Colors, typography, spacing, and radii come
   from custom properties defined in `src/styles/tokens.css` and each surface's
   token sheet, scoped by the `data-surface` and `data-theme` attributes on
   `<html>`. `public/application-branding.js` only marks the document before
   startup; it carries no palette rules.

## Allowed exceptions

`ALLOWED` in `scripts/check-css-imports.mjs` lists classes that are deliberately
styled in one context only. Add to it only with a comment saying where the
styles apply.

## Entry Points and Surfaces

The platform runs on one account across three dedicated Vite HTML entry points,
routed by host in `worker/application-hosts.ts`:

| Surface | Host / Entry | `data-surface` | Tokens | Layout and shell |
| --- | --- | --- | --- | --- |
| Foundry | `joinfoundry.xyz` (`index.html` -> `src/main.tsx`) | `foundry` | `src/styles/tokens.css`, `src/foundry-theme.css` | `src/foundry-layout.css`, `src/shell.css`, `src/home.css`, `src/components/browse/browse.css` |
| Alloy | `alloy.joinfoundry.xyz` (`alloy.html` -> `src/alloy/entry.tsx`) | `alloy` | `src/styles/tokens.css`, `src/alloy/theme.css` | `src/alloy/shell-frame.css`, `src/alloy/alloy-shell.css` |
| Glint (arcade) | `glint.joinfoundry.xyz` (`glint.html` -> `src/play/entry.tsx`) | `play` | `src/styles/tokens.css`, `src/play/brand.css` | `src/play/play.css`, under `.play-arcade-site` |
| Glint Studio | `glint.joinfoundry.xyz/studio` (`glint.html` -> `src/play/entry.tsx`) | `play-studio` | `src/styles/tokens.css`, `src/play/brand.css` | `src/play/play.css`, under `.play-studio-site` |
| Glint Kids | `glint.joinfoundry.xyz/kids` (`glint.html` -> `src/play/entry.tsx`) | `kids` | `src/styles/tokens.css`, `src/play/brand.css` | `src/play/kids/kids.css` |

- **Foundry** is the warm workshop: `#f5efe3` cream paper ground (`#16130f` dark),
  terracotta `#bf3b12` primary action, rounded corners by role (`--radius-*`),
  1440px sheet, top nameplate and section strip.
- **Alloy** is the precision workbench: `#eef1f4` cool steel ground (`#0e141a` dark),
  dark spine (`56px` / `216px`), flush panes on 1px seams, copper `#c85a32` action,
  crisp `3px` control radius.
- **Glint** is the instant-play arcade: dark night enamel `#0a1224` with electric
  lime `#c8ff2e` primary action, 16:10 artwork, and chamfered play CTAs.
- **Glint Studio** uses Foundry's warm workshop `#f5efe3` light ground with deep
  studio emerald `#1b6b3a` accents and a `#101520` slate dark ground with Glint
  lime `#c8ff2e` accents, `10px` control corners, and a focused 1160px release log.
- **Glint Kids** uses a bright `#f6f2e8` light-only shell with large touch targets
  and a parent-gated control center.

## Typography

All three rooms share one unified self-hosted 3-font studio family declared once
in `src/fonts.css` and wired through `src/styles/tokens.css`:

- **Display (`--font-display`)**: `Nunito` (variable weight) for headings, brand
  titles, and primary display moments.
- **Body / UI (`--font-sans`)**: `IBM Plex Sans` (400/500/600/700 + italics) for
  all reading text, forms, controls, tables, and dense Alloy/Studio UI.
- **Monospace (`--font-mono`)**: `IBM Plex Mono` (400/500) for code, key caps,
  SDK tokens, and copyable IDs. Not a general label style.

Specialty fonts (such as `Gochi Hand` on the standalone Business Card) are loaded
only inside their own CSS Module instead of the global bundle.

Conventions that hold across all surfaces:

- Labels are sentence case in the surface's reading face.
- A colored left edge means status or selection (a blocked task, an unread row,
  the current tree entry, a quotation, a reply thread, a diff). It is not
  decoration on a notice or card.
- Numbers appear where order or quantity matters (release steps, form steps,
  ranks, prices). Sections of a page are not numbered.
- No textures, hard offset shadows, or colored plates behind controls.

## Appearance

Foundry, Alloy, and Glint Studio each keep their own Light, Dark, or System
preference, stored per surface and shared across subdomains by cookie. Glint
Arcade is dark-only and Glint Kids is light-only. `public/application-branding.js`
applies the preference before first paint and React reads the same state through
`src/app/theme.ts`. Dark values live under `[data-theme="dark"]` in each surface's
token sheet.
