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
   Unscoped rules belong in `styles.css` or `styles/ui-primitives.css` only.
3. **New components use CSS Modules.** Name the file `Thing.module.css` and
   import it as `styles`. Classes are scoped automatically and cannot collide.
   Existing global files are migrated when a component is substantially rewritten,
   not in bulk.
4. **Win with structure, not weight.** Do not add `!important` or stack classes
   to beat another selector. If two rules fight, move or narrow the older one.
5. **Use theme tokens.** Colours, spacing and radii come from the custom
   properties at the top of `styles.css` (dark values in `theme-dark.css`) and
   in `alloy/theme.css`, so dark mode works.

## Allowed exceptions

`ALLOWED` in `scripts/check-css-imports.mjs` lists classes that are deliberately
styled in one context only. Add to it only with a comment saying where the
styles apply.
