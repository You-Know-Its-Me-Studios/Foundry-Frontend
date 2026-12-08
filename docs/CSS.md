# Styling

Foundry, Alloy, and Glint are one platform built on plain global CSS files and CSS Modules: one palette, one type family, one shape scale and one shell, with one accent colour per app.

- **One palette.** `src/styles/tokens.css` defines the neutrals (`--ground`, `--surface-1/2/3`, `--ink`, `--ink-2`, `--ink-3`, `--line`, `--line-strong`), translucent glass surfaces (`--surface-glass`, `--specular-top`), theme-aware scrollbars (`--scrollbar-thumb`), status colours, and floating/card shadows for `[data-theme="light"]` and `[data-theme="dark"]`. Light is Cool Porcelain (`#f5f7fb` ground, `#ffffff` elevated surfaces, `#0c1222` ink); dark is Obsidian Midnight (`#080b12` ground, `#0e1422` elevated surfaces, `#f3f6fc` ink). Every app, Glint and Kids included, uses these.
- **One luminous accent per app.** `[data-surface]` sets `--accent`, `--on-accent`, `--accent-text` (for links and text, readable on the ground), `--accent-tint`, `--accent-border`, `--bar-accent`, and light glow layers (`--glow`, `--glow-2`, `--glow-3`, `--shadow-glow`): Foundry electric indigo (with cyan and violet aurora sheen), Alloy luminous cyan-teal, Glint electric lime (a fill only, never text on light), Glint Studio luminous emerald, Glint Kids luminous teal.
- **One type family and shape scale.** IBM Plex throughout; radii `--radius-sm` 4px (fields, chips), `--radius-md` 6px (buttons, menus), `--radius-lg` 12px and `--radius-xl` 14px (glass-bento panels, media, dialogs); pills only for avatars, toggles and counts. Focal panels and cards use `--surface-glass` with `--specular-top` and `--shadow-card`; floating layers use `--shadow-float`.
- **App token sheets only map.** `src/foundry-theme.css`, `src/alloy/theme.css`, `src/glint/brand.css` and the Kids block in `src/glint/kids/kids.css` point each app's older variable names at the shared tokens. They hold no palette of their own.

The shell is shared: `src/components/FamilyBar.tsx` (styled in `src/styles/family.css`) is the same always-dark bar in every app, with the apps on the left, `src/components/search/PlatformSearch.tsx` in the middle, and the theme control, Amity, Messages, notifications and the shared account menu on the right. Each app's own navigation is the shared `src/components/shell/AppRail.tsx` on desktop and `PhoneNav.tsx` (bottom tabs plus a More drawer that reaches all three apps) on phones.

## Rules

1. **Import what you use.** A component imports every stylesheet that styles its
   classes. Never rely on another page or another surface having loaded it first:
   Vite builds three separate entry bundles (`src/main.tsx` for `index.html`,
   `src/alloy/entry.tsx` for `alloy.html`, and `src/glint/entry.tsx` for `glint.html`),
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
| Glint (arcade) | `glint.joinfoundry.xyz` (`glint.html` -> `src/glint/entry.tsx`) | `glint` | `src/styles/tokens.css`, `src/glint/brand.css` | `src/glint/glint.css`, under `.glint-arcade-site` |
| Glint Studio | `glint.joinfoundry.xyz/studio` (`glint.html` -> `src/glint/entry.tsx`) | `glint-studio` | `src/styles/tokens.css`, `src/glint/brand.css` | `src/glint/glint.css`, under `.glint-studio-site` |
| Glint Kids | `glint.joinfoundry.xyz/kids` (`glint.html` -> `src/glint/entry.tsx`) | `kids` | `src/styles/tokens.css`, `src/glint/brand.css` | `src/glint/kids/kids.css` |

Under the bar every app uses the same frame: the rail on the left (248px, collapsible to 64px, collapsed on tablets) and the content beside it. Document pages sit in `src/components/page-frame.css` (at most 1200px, 32px gutters, 20px on phones; prose at most 66ch). Working views such as Alloy conversations, boards and the Glint player stay fluid. Focal sections (Foundry Today, app overview cards, Alloy Dashboard modules, Glint hero/tier cards and Glint Pass banner) use elevated glass-bento panels with subtle per-app glowing borders and specular top edges; media objects keep fixed ratios (16:9 tiles, the 920:430 Glint feature cover).

Glint Kids keeps no family bar inside a child profile, 48px targets and the teal accent. Its bedtime wind-down sets the dark theme deliberately.

## Typography

The faces are self-hosted, declared once in `src/fonts.css` and wired through
`src/styles/tokens.css`:

- **Body / UI (`--font-sans`)**: `IBM Plex Sans` (400/500/600/700 + italics) for
  all reading text, forms, controls and tables on every app.
- **Display and headings (`--font-display`, `--heading`)**: `IBM Plex Sans Condensed`, 600 below 40px and 700 at 40px and above, sentence case, `-0.01em` from 32px. Glint game titles may stay uppercase as content.
- **Monospace (`--font-mono`)**: `IBM Plex Mono` (400/500) for code, key caps,
  SDK tokens, and copyable IDs. Not a general label style.

Text uses the nine sizes in `--type-12` to `--type-72`; controls use `--control-36`,
`--control-40` and `--control-44`.

Specialty fonts (such as `Gochi Hand` on the standalone Business Card) are loaded
only inside their own CSS Module instead of the global bundle.

Conventions that hold across all surfaces:

- Labels are sentence case. Group labels and eyebrows are small capitals: 12px, 600,
  `0.08em` tracking.
- No coloured top stripes or left-edge accent bars on cards, panels, banners, or rows. A current or selected item (the rail, an
  outline, a list row, a search result) uses the accent tint with ink text; an unread or
  attention row uses the accent tint; a status row uses its status tint or a coloured label.
  Quotations and reply previews keep a neutral 2px rule in the line colour.
- Numbers appear where order or quantity matters (release steps, form steps,
  ranks, prices). Sections of a page are not numbered.
- No heavy drop-textures, hard offset shadows, or unmotivated neon noise; glowing accents stay anchored to each surface's `--glow` tokens and respect `prefers-reduced-motion`.

## Appearance

One Light, Dark or System preference covers every app on every subdomain, Glint and Kids included. It is stored once, in the `foundry_theme` cookie (shared across joinfoundry.xyz) and the `foundry-theme` localStorage key, and defaults to System. `public/application-branding.js` applies it before first paint and React reads the same state through `src/app/theme.ts`. The control is the segmented Light/Dark/System menu in the family bar.
