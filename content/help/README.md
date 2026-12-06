# Writing Help Center articles

The Help Center at joinfoundry.xyz/help is built from this folder by `scripts/build-help.mjs`
(it runs with `npm run build`, `npm run dev` and `npm run help:build`).

- `sections.json` orders the sections, the groups in each section's sidebar, and the articles in
  each group. It is the only place order is set.
- Each article is `<section>/<slug>.md`. Its address is `/help/<section>/<slug>`, so the file name
  is permanent once published: lowercase letters, numbers and hyphens.
- The build fails on an article missing from `sections.json`, a listed article with no file, a
  broken `/help/...` link or `#heading`, unknown frontmatter, an image without alt text, or a
  callout type it doesn't know. Files starting with `_` are ignored.

## Frontmatter

```yaml
---
title: "Two-Factor Authentication"
description: "Turn on an authenticator app for your Foundry account, use recovery codes, and what happens if you lose your phone."
keywords: [2fa, mfa, authenticator, recovery codes]
---
```

- `title` (required, up to 120 characters) is the page's h1, the browser title and the search
  result title. Use Title Case, like Foundry's other pages.
- `description` (required, one line, up to 300 characters) shows under the title, in search
  results and in link previews. Say what the reader will learn or be able to do.
- `keywords` (optional) are extra search terms people might type that aren't in the title or
  headings, like `2fa` for an article titled "Two-Factor Authentication".

## Writing

- Every fact must come from the product: the code, `Backend/docs`, or Foundry's published copy.
  Don't invent features, limits, prices, steps or timelines. If a source is unclear, leave the
  point out.
- Don't list prices. Link to [Pricing](/pricing) instead, which always shows the current numbers.
- Write for the person using Foundry: what they can do, where, and what happens. Use "you".
  Internal names (database collections, environment variables, file paths in the codebase, admin
  tools) stay out of user and creator guides. Developer articles may name API endpoints, tools,
  files and fields that developers actually use.
- Plain, direct sentences. No em dashes. No filler like "In this article we will".
- Start with one or two sentences that say what the article covers, before the first heading.
- Use `##` for sections and `###` only when a section really has parts. Headings get anchor
  links, and the "On this page" list shows `##` and `###` headings.
- Use a table for limits, comparisons and reference values.
- Only document what is available today. Something announced but not built yet is described as
  planned, or left out.

## Links

- Another Help article: `[Two-Factor Authentication](/help/foundry/two-factor-authentication)`.
- A heading in an article: `/help/foundry/security-and-trust#proofline`. A heading's id is its
  text in lowercase, with anything but letters, numbers, spaces and hyphens removed and spaces
  turned into hyphens: "Two-Factor Authentication" becomes `two-factor-authentication`.
- To give a heading a fixed id that other pages link to, add it at the end:
  `## Package X-Ray {#package-xray}`. The `{#...}` part isn't shown.
- Another Foundry page: `/pricing`, `/workspace/security`.
- Anywhere else: the full `https://` address.

## Callouts

```markdown
> [!NOTE]
> Extra context the reader should know.

> [!TIP]
> A shortcut or a better way to do something.

> [!WARNING]
> Something that can't be undone, or that will cause a problem if skipped.
```

Use them sparingly: one or two in an article at most.

## Code

Fence code with its language (`js`, `ts`, `json`, `bash`, `gdscript`, `csharp`, `toml`, `html`).
Every block gets a Copy button.

Two or more code blocks in a row that each name a tab become one tabbed block. Readers pick a tab,
and every tabbed block on the page with the same label switches with it:

````markdown
```bash tab="npm"
npm install @joinfoundry/glint-sdk
```

```bash tab="pnpm"
pnpm add @joinfoundry/glint-sdk
```
````

## Error code tables

A table row whose first cell is a code like `GL001` can be linked to (`#gl001`) and is found by
search:

```markdown
| Code | Meaning | How to fix it |
| --- | --- | --- |
| GL001 | No glint.json at the ZIP root. | Put the manifest next to index.html. |
```
