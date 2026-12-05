# Styling

Foundry, Alloy, and Glint are one family built on plain global CSS files and CSS Modules: one skeleton, one skin per audience, one small voice per app.

- **The skeleton is the same everywhere.** The family bar (apps on the left, search in the middle, inbox and account on the right), IBM Plex Sans for reading and control text, nine type sizes (12, 14, 16, 20, 24, 32, 40, 56, 72), control heights of 36, 40 and 44, a 4px spacing step, one set of state colours, one account and one notification inbox.
- **The skin changes with the audience.** Makers (Foundry, Alloy, Glint Studio) share paper `#f5efe3`, tan `#ece2d0`, panel `#fdf9f1` and ink `#201c15`. Players (the Glint arcade) get navy `#0a1224`, panel `#111b31`, plate `#060a14` and text `#fbf5ff`. Children (Glint Kids) get ground `#f6f2e8`, teal `#0f766e` and ink `#1e293b`, and no family bar inside a child profile.
- **The voice is each app's own, and small on purpose.** See the surface table below.

The family bar is `src/components/FamilyBar.tsx`, styled in `src/styles/family.css`. It fixes the order and the three apps; each app passes its own search and account controls and colours the bar through the `--family-bar-*` custom properties in its own token sheet.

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

Under the family bar each app uses the layout its job needs:

- **Foundry** is a website while browsing (sections across the top, filters down the left,
  results on the right) and an application in the Workspace (one short rail on the left;
  settings sit behind the account menu and the rail's last link). Voice: Nunito headings,
  pills, `10px` controls, `18px` panels, ember `#bf3b12` action. Dark ground `#16130f`.
- **Alloy** is a chat workspace: the dark hub spine (`#201c15`), the tan room list, then the
  conversation. Voice: condensed titles, `14px` text, `3px` corners, flush panes on 1px
  seams, copper `#b5472e` action. Its dark theme keeps the cool `#0e141a` ground.
- **Glint** is a game portal: a left rail, then the game itself. Voice: condensed capitals,
  square corners with one cut corner on primary actions, electric lime `#c8ff2e` action.
- **Glint Studio** is the maker skin with its own emerald `#1b6b3a` and a console rail
  (Releases, Orders, Payouts, Storage); its dark theme is `#101520` slate with Glint lime.
- **Glint Kids** uses a bright `#f6f2e8` light-only shell with large touch targets
  and a parent-gated control center.

## Typography

The faces are self-hosted, declared once in `src/fonts.css` and wired through
`src/styles/tokens.css`:

- **Body / UI (`--font-sans`)**: `IBM Plex Sans` (400/500/600/700 + italics) for
  all reading text, forms, controls and tables on every app.
- **Display (`--font-display`)**: `Nunito` (variable weight) for Foundry's headings
  and buttons, and for Glint Kids.
- **Condensed (`--font-condensed`)**: `IBM Plex Sans Condensed` (600/700) for Alloy's
  pane titles, Glint's and Glint Studio's display capitals, and the Alloy and Glint names
  in the family bar.
- **Monospace (`--font-mono`)**: `IBM Plex Mono` (400/500) for code, key caps,
  SDK tokens, and copyable IDs. Not a general label style.

Text uses the nine sizes in `--type-12` to `--type-72`; controls use `--control-36`,
`--control-40` and `--control-44`.

Specialty fonts (such as `Gochi Hand` on the standalone Business Card) are loaded
only inside their own CSS Module instead of the global bundle.

Conventions that hold across all surfaces:

- Labels are sentence case in the surface's reading face. Group labels and eyebrows are small
  capitals: 12px, 700, `0.06em` tracking.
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
