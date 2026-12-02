# Asset provenance

This inventory records the provenance of Foundry's assets, including fictional project examples. The photographs below serve as environment/mood references for sample games; they are not screenshots of shipped games or evidence of work by the fictional contributors. The initial phase used existing media only. Six software mockups were generated in the subsequent user-requested preview replacement pass.

## Supplied design reference

The user's original file remains unchanged at `C:/Users/Josh/Downloads/Foundry_ Build what comes next.png`. A byte-for-byte working reference is preserved at `references/Foundry-reference.png` (1484 × 1060).

The following WebP assets were extracted from that user-supplied reference with Pillow and saved at quality 95. Crops exclude navigation, labels, and other interface text. Their underlying rights were not independently established; this provenance record does not establish permission for wider publication.

| Local asset                    | Dimensions | Source crop (left, top, right, bottom) | Use                                     |
| ------------------------------ | ---------- | -------------------------------------- | --------------------------------------- |
| `public/media/afterlight.webp` | 846 × 400  | 638, 85, 1484, 485                     | Featured Afterlight environment artwork |
| `public/media/avery.webp`      | 117 × 107  | 1101, 729, 1218, 836                   | Fictional Avery Chen preview portrait   |
| `public/media/morgan.webp`     | 117 × 108  | 1101, 849, 1218, 957                   | Fictional Morgan Vale preview portrait  |

The names paired with these supplied portrait images identify fictional sample identities only. They make no claim about the pictured subjects' real names, occupations, or endorsement.

## Existing photographs

The five photographs were retrieved from Unsplash's original image CDN and converted to local WebP files at quality 90. Images were proportionally resized so neither dimension exceeds 1400 px. The site does not rely on remote image hotlinks.

License basis: [Unsplash License](https://unsplash.com/license), inspected during implementation. It permits downloading, copying, modifying, and using ordinary Unsplash images for commercial or noncommercial purposes. These are image references, not items offered for resale or an image collection competing with Unsplash. No Unsplash+ assets were selected.

| Local asset                   | Dimensions  | Original image URL                                           | Source/context                                                                                                                                                                                                                |
| ----------------------------- | ----------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `public/media/coastline.webp` | 1400 × 933  | https://images.unsplash.com/photo-1518837695005-2083093ee35b | Ocean waves; environmental mood reference for coastal ecology game                                                                                                                                                            |
| `public/media/orbit.webp`     | 1400 × 932  | https://images.unsplash.com/photo-1446776811953-b23d57bd21aa | Earth from orbit; setting reference for orbital salvage game                                                                                                                                                                  |
| `public/media/rain-city.webp` | 1138 × 1400 | https://images.unsplash.com/photo-1694947022267-37bf6a255f25 | Alex varela, “a city street at night in the rain,” published September 17, 2023; [original photo page](https://unsplash.com/photos/a-city-street-at-night-in-the-rain-_feTI3bCcp8) explicitly identifies the Unsplash License |
| `public/media/woodland.webp`  | 1400 × 933  | https://images.unsplash.com/photo-1448375240586-882707db888b | Woodland landscape; environment reference for woodland game                                                                                                                                                                   |
| `public/media/desert.webp`    | 1400 × 927  | https://images.unsplash.com/photo-1509316785289-025f5b846b35 | Desert mesas; terrain reference for tactical robot game                                                                                                                                                                       |

The image CDN retrieval parameters were `auto=format&fit=crop&w=1400&q=90`; the rain photo was additionally resized proportionally to a maximum height of 1400 px. All eight final WebP files were successfully decoded with Pillow and inspected together in `references/asset-inspection.jpg`.

Software projects now use individually generated interface mockups, documented below. Foundry itself remains real HTML, CSS and interactive React components. Other contributor avatars use initials.

## Foundry wordmark and F

The owner supplied both images; they are used unedited.

| File | Size | Use |
| --- | --- | --- |
| `public/media/foundry-wordmark.png` | 431 × 144 | Coral and cream wordmark in the site header, footer, Foundry sign-in, onboarding and identity verification. It is sized by height so it keeps its aspect ratio. |
| `public/media/foundry-f.png` | 139 × 144 | Stylized F for the browser tab icon, the Stripe setup tab and the structured-data logo. |
| `public/favicon.ico` | 16, 32 and 48 px | Converted from a copy of `foundry-f.png`, centered on a transparent square so it is not stretched. |

Alloy uses its interlocking copper-and-steel hexagonal bond mark (`public/media/alloy-mark.svg` for favicons and `src/alloy/AlloyBrand.tsx` for inline vector emblem and `ALLOY` wordmark lockups). The previous Foundry mark files (`foundry-mark.svg`, `foundry-mark.webp`, `foundry-favicon.png` and the old `favicon.ico`) were removed.

IBM Plex Sans and IBM Plex Mono are bundled locally from Fontsource under SIL Open Font License 1.1. Their license is included at `public/fonts/OFL.txt`. Inter (regular and bold) remains solely for the Convert Profile to Resume PDF, with its license at `public/licenses/inter-ofl.txt`. Gochi Hand 5.3.0 is self-hosted from Fontsource for handwritten workshop notes under SIL Open Font License 1.1. Its license is included at `public/licenses/gochi-hand-ofl.txt`. No remote font service is used. Existing news imagery retains its approved source and attribution.

## UI icons

Foundry and Alloy draw their interface icons from `src/assets/icons/ui`, one SVG per icon named by
its identifier (153 in all). They were sliced from the owner's Foundry UI icon sheets: 24px line
drawings at a 1.8 stroke with round caps and joins, drawn in `currentColor` so they follow the text
colour in both themes. `src/components/icons.tsx` renders them as components (`<Check size={16} />`):
`thin`, `light` and `bold` change the line weight, and `fill` gives the icons that have an active
state (liked, bookmarked, rated, pinned, verified, playing) a solid shape with any check or mark cut
through it. `ChatsCircle` keeps its two bubbles as separate paths so only the front one fills.
The SVG files are the source: `npm run icons` collects them into `src/assets/icons/ui.json`, which
`icons.tsx` imports so the Worker, bundled by wrangler without Vite, renders the same icons. Run it
after adding or changing an icon and commit both.

## Sign-in provider marks

`src/components/ProviderLogos.tsx` shows Google's and GitHub's own marks on Foundry's sign-in
buttons and in Connected Accounts.

| File | Source | Rules |
| --- | --- | --- |
| `src/assets/brand/google-g.svg` | The standard "G" from Google's Sign in with Google assets (`https://developers.google.com/static/identity/images/signin-assets.zip`, Light, no text, square). Only the button outline was removed and the view cropped to the G. | Never recoloured or monochrome. The sign-in buttons use Google's button colours: white with a `#747775` outline and `#1F1F1F` text, or `#131314` with `#8E918F` and `#E3E3E3` in dark mode. |
| `src/assets/brand/github-invertocat-black.svg`, `github-invertocat-white.svg` | GitHub's Invertocat from `https://brand.github.com/GitHub_Logos.zip`, unchanged. | Black on light pages, white on dark ones; never recoloured or altered. |

## Amity AI mark

`public/media/amity-ai.png` is Amity's square icon, supplied by the owner: the wordmark's "A" with "mity" written down its right stroke, resized to a transparent 256 × 256 PNG. The artwork fills about three quarters of the square, so it sits inside a round avatar. Alloy uses it where the full wordmark can't fit: Amity's avatars, Room command controls and the Room list's Amity badge. The backend's Amity profile points at the same path.

`public/media/amity-wordmark.png` is the owner's supplied Amity wordmark (the word "Amity" with "Philo"), trimmed to its visible artwork and exported as a transparent 483 × 144 PNG. Alloy shows it where Amity's name stands as a brand: 20px tall as the sidebar entry, and twice the title size as the heading of Amity's page (`AmityWordmark` in `src/alloy/ui.tsx`).

## Generated Software Previews

Created with the built-in image_gen tool as separate `ui-mockup` requests. Full prompts, tool output source paths and consuming asset paths are in `references/generated/software-preview-prompts.json`. Original PNGs are preserved in `references/generated/`; optimized WebP outputs are local at `public/media/products/` (1600 px wide, quality 91). These are fictional product concepts, not evidence that software was shipped, independently audited or deployed. They are not interactive controls.

| Project | File | Depicted Product |
| --- | --- | --- |
| patchwork | `public/media/products/patchwork-component-inspector.webp` | Component browser, state matrix and accessibility inspector |
| fieldnotes | `public/media/products/fieldnotes-observation-notebook.webp` | Observation notebook, relevant attachments, location and offline capture |
| quiet-hours | `public/media/products/quiet-hours-handover-timeline.webp` | Working-hour timeline, handovers, availability and decisions |
| waypoint | `public/media/products/waypoint-model-evaluation.webp` | Local evaluation comparisons, latency charts, test table and human review |
| threadline | `public/media/products/threadline-research-synthesis.webp` | Research sources, synthesis cards and linked decision |
| relay | `public/media/products/relay-workflow-inspector.webp` | Workflow graph, evaluation failure, run inspector and retry |

Every product uses its assigned asset in cards, detail pages and draft previews. Software images use a full 16:9 contain frame. Version 2 to 3 migration replaces only the six recognized old sample-cover assignments; custom covers and unrelated records are preserved. The repeated HTML workspace, unrelated photo triptych and component-state headline have been removed.


## Interface Image Quality Corrections

After reviewing the generated outputs at full resolution, five interfaces were rebuilt as deterministic SVG and exported with the locally installed Inter font. Fieldnotes retains its generated notebook artwork with the incorrect All Notes count corrected from 3 to 4. All six final WebP assets were reopened after conversion (1600 × 900, quality 94). `scripts/build-product-previews.mjs` generates the precise SVG/PNG sources in `references/precise/`. The original generations remain under `references/generated/` for provenance.

Threadline has exactly four explicit relationships, attached at visible ports: Interview 04 to Recovery, Usability Notes to Trust, then Recovery and Trust to their matching Linked Evidence records. Quotes and references match verbatim. Accessibility is an unconnected researcher observation. Quiet Hours' UTC bars, current time and five-hour overlap agree. Relay's failed evaluation leaves human review waiting and output blocked; executed durations total 1,471 ms. Patchwork's primary contrast is calculated from its displayed color, and its preview dimensions match the drawn component. Waypoint uses 16/20 and 18/20 pass counts, matching 80% and 90% bars, with a selected review matching the result table. Category badges retain their original image-overlay placement for all projects.

The complete image audit is recorded in `qa/project-image-audit.md`.

## Marketplace Showcase Previews

`public/media/products/release-notes-template.svg` and `workflow-handover-template.svg` are original, code-authored interface diagrams created for explicitly labeled fictional sample downloads. They illustrate the Markdown documents actually delivered by those sample listings. No generated imagery or external photographs were added. The Component Review Kit reuses the existing licensed/project-owned Patchwork component-inspector preview; it does not imply that the kit delivers the Patchwork application.


## 2026 Reference Redesign

The six owner-supplied design references are in `references/redesign/`. These are design input only, excluded from Vite's public output. Their illustrated people, news, products and logos were not copied into production records or runtime assets. The existing Foundry mark is retained. The application uses the approved IBM Plex family and the existing Foundry and Alloy vector geometry in copper. Historical reference mockups do not define runtime fonts or colors.

## Content rating badges

The owner supplied five badge images (Everyone, Teen, Mature, Adult and Not Rated), 2172 × 724 RGBA PNGs with transparent space around each badge. Byte-for-byte copies are kept unedited in `references/ratings/` as `rating-<rating>-original.png`.

The web versions in `public/media/ratings/` are made from them without redrawing, recoloring or restyling; the bars that encode the level are untouched. Each badge was kept as its one connected opaque shape (alpha above 200, flood-filled from the badge) plus a 2 px band for its anti-aliased edge, everything else was made fully transparent (this removed stray specks and, on Not Rated, a ragged fringe), and the result was cropped to the badge (about 2156 × 446). They were resized with premultiplied alpha and Lanczos to the two display sizes, `small` (20 px tall, cards and tiles) and `regular` (28 px tall, product and game pages), each at 1x and 2x, saved as lossless WebP with PNG fallbacks: `rating-<rating>-<size>[@2x].webp|png`, where `<rating>` is `everyone`, `teen`, `mature`, `adult` or `not-rated`. A contact sheet on Foundry's light and dark backgrounds and Play's showed no light corners or fringe. Only `src/components/RatingBadge.tsx` refers to these files; the Admin console keeps copies of the small set in `Admin/public/media/ratings/`.
