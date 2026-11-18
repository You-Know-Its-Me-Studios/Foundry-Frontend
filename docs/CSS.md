# Styling

Foundry and Alloy use plain global CSS files. These rules keep that manageable.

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
5. **Use theme tokens.** Colours, spacing and radii come from the custom
   properties at the top of `styles.css` and in `alloy/theme.css`.
   `public/application-branding.js` sets the active color palette before startup.

## Allowed exceptions

`ALLOWED` in `scripts/check-css-imports.mjs` lists classes that are deliberately
styled in one context only. Add to it only with a comment saying where the
styles apply.


## Workshop ink surfaces

Add `.ink` for a sticker surface or `.ink-sm` for a small control. Shared
components such as panels, buttons and gallery cards already opt in.
The host holds the content and focus ring. Its `::before` draws the fill,
outline, uneven corners and hard shadow. Only that background layer receives
the SVG filter, so text, icons and media stay crisp.

Set the following properties on the host in its owning stylesheet.

| Property | Purpose |
| --- | --- |
| `--ink-fill` | Surface color or gradient. Defaults to `--panel`. |
| `--ink-radius` | Shape of the outline. Defaults to `--radius-card` or `--radius-button`. |
| `--ink-shadow` | Offset shadow. Use `none` on compact controls or when a surrounding scrollport needs a flat edge. |
| `--ink-width`, `--ink-line` | Outline weight and color. Defaults to `2.5px` and `--outline`. |
| `--ink-filter` | `url(#boil)` for cards and `url(#boil-sm)` for compact shapes. |

Keep background, border, and shadow off the host itself. Apply image clipping
to an inner media frame so the offset shadow remains visible. Use a regular
outline on scrollable dialogs and a dashed pencil border for empty states.

`index.html` supplies both SVG filters. `src/app/lineBoil.ts` cycles three
drawings six times per second. It pauses in a hidden tab and uses the first
drawing for reduced motion. The appearance palette supplies paper-colored
outlines and dark fills as the theme darkens.

## Appearance

`ThemeToggle` sits directly in the Foundry and Alloy navigation bars. The startup
script supplies the same theme state that React subscribes to through
`src/app/theme.ts`. Use semantic
surface, text, accent, and control tokens so components follow the full palette
range. Reserve `data-theme` for the browser color scheme and other binary states.

The Theme by Time switch is on by default. The thumb shows the local time, with
equally spaced markers for midnight, 8 AM, 4 PM, and 11:59 PM. The palette follows
a smooth daylight schedule using the viewer's profile timezone or browser clock.
Picking a time manually holds its palette. The parent-domain preference
cookie shares the selection across Foundry and Alloy. A timezone hint from the
signed-in profile is cached on its own origin for first paint and cleared when
that origin confirms sign-out.

The Line Boil switch in both navigation bars saves whether workshop outlines
redraw. Turning it off holds the first drawing in place, including on loader
artwork. Browser reduced-motion preferences take precedence over this switch.

Surfaces pass through a common relative luminance where dark and light
foregrounds can each meet the text-contrast target. Text and control tokens
adjust against those surfaces. At the midpoint, the foreground changes polarity
while the surfaces continue through the same luminance.
