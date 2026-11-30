# Styling

Foundry, Alloy and Foundry Play use plain global CSS files. These rules keep that manageable.

## Rules

1. **Import what you use.** A component imports every stylesheet that styles its
   classes. Never rely on another page having loaded it first: Vite loads CSS
   with the JavaScript bundle that imports it, so a page opened directly gets
   only its own imports plus the CSS loaded by `src/main.tsx`.
   `npm run lint` runs `scripts/check-css-imports.mjs`, which fails the build
   when a class is styled only in a stylesheet its bundle never loads.
2. **Scope by a root class.** Page and feature styles start with that page's
   root class (`.person-detail …`, `.alloy-app …`, `.course-page-editor …`).
   Shared styles belong in a base stylesheet such as `styles.css`,
   `styles/ui-primitives.css` or `foundry-theme.css`.
3. **New components use CSS Modules.** Name the file `Thing.module.css` and
   import it as `styles`. Classes are scoped automatically and cannot collide.
   Existing global files are migrated when a component is substantially rewritten,
   not in bulk.
4. **Win with structure, not weight.** Do not add `!important` or stack classes
   to beat another selector. If two rules fight, move or narrow the older one.
5. **Use theme tokens.** Colours, type, spacing and radii come from custom
   properties. Each surface defines its own in CSS, scoped by the `data-surface`
   attribute on `<html>` (see Surfaces below). `public/application-branding.js`
   only marks the document with the surface, theme and density before startup;
   it carries no palette.

## Allowed exceptions

`ALLOWED` in `scripts/check-css-imports.mjs` lists classes that are deliberately
styled in one context only. Add to it only with a comment saying where the
styles apply.


## Surfaces

The site is four interfaces on one account. Each has its own structure, palette
and type, and its own stylesheets. Nothing visual is shared between them except
the four cues in `src/styles/family.css`: the circular account portrait, the
Switch product list, the two-band keyboard focus ring and the account ownership
line.

| Surface | `data-surface` | Tokens | Layout and shell |
| --- | --- | --- | --- |
| Foundry | `foundry` | `src/foundry-theme.css` (`:root`) | `src/foundry-layout.css`, `src/shell.css`, `src/home.css`, `src/components/browse/browse.css` |
| Alloy | `alloy` | `src/alloy/theme.css` | `src/alloy/shell-frame.css`, `src/alloy/alloy-shell.css` |
| Foundry Play (arcade) | `play` | `src/play/brand.css` | `src/play/play.css`, under `.play-arcade-site` |
| Play Studio | `play-studio` | `src/play/brand.css` | `src/play/play.css`, under `.play-studio-site` |

- **Foundry** follows its wordmark: a cream ground, one terracotta and a dark
  outline, in heavy rounded letters. A top bar (wordmark, search, sister
  products) over a line of rounded section tabs, a 1440px sheet, catalog rows on
  single hairlines, cream rounded insets instead of ruled boxes, and corners set
  by role (`--radius-*`). Nunito for headings, buttons and section tabs, Source
  Sans 3 for reading text. Terracotta is for the action a page asks for and for
  link underlines.
- **Alloy** is a workbench: a spine (56px of icons, or 216px from 1200px wide,
  where every entry is named and the brand carries "Powered by Foundry"), a tree
  for the selected spine entry, flush panes on 1px seams. Barlow Semi Condensed and IBM Plex Sans.
- **The arcade** is dark only. Cover art is shown whole at 16:10 and nothing sits
  on it; cover art and the primary action lose their lower-right corner, panels
  do not; a page has one lime primary action. Archivo and DM Sans.
- **Play Studio** is a release log: one 1160px column, ledger entries instead of
  cards, baseline fields, capsule buttons. Archivo Narrow and Libre Franklin.

Conventions that hold on all four:

- Labels are sentence case in the surface's reading face. No stylesheet
  uppercases text.
- The monospace faces (Source Code Pro, IBM Plex Mono, Space Mono, Inconsolata)
  are for code, key caps, addresses and codes a person copies. They are not a
  label style.
- A coloured left edge means status or selection (a blocked task, an unread row,
  the current tree entry, a quotation, a reply thread, a diff). It is not
  decoration on a notice or card.
- Numbers appear where order or quantity matters (release steps, form steps,
  ranks, prices). Sections of a page are not numbered.
- No textures, hard offset shadows or coloured plates behind controls.

Fonts are self-hosted. Foundry and Alloy declare theirs in `src/fonts.css`; Play
and Play Studio declare theirs in `src/play/brand.css` from `public/play/fonts`,
which is also where the Worker preloads them from.

## Appearance

Foundry, Alloy and Play Studio each keep their own Light, Dark or System
preference, stored per surface and shared across subdomains by cookie. The
arcade has one dark theme and stores nothing. The startup script applies the
preference before first paint and React reads the same state through
`src/app/theme.ts`. Dark values are declared beside the light ones under
`[data-theme="dark"]` in each surface's token file. Use the semantic surface,
text, accent and control tokens so a component follows both themes, and reserve
`data-theme` selectors for the token files.
